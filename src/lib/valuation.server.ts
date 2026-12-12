import { z } from "zod";
import { computeQuantitativeValuation } from "./valuation-math";
import type { AIValuationReport, AcquiredCompany, SpaceCoreConfig } from "./types";

const LOVABLE_AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const AI_MODEL = "google/gemini-2.5-flash";

const AIValuationResponseSchema = z.object({
  synergyPremiumPercent: z.number().finite().min(-10).max(45),
  monopolyIndex: z.number().finite().min(1).max(100),
  creditRating: z.enum(["AAA+", "AAA", "AA+", "AA", "A+", "A", "BBB+", "BBB"]),
  executiveSummary: z.string().min(20).max(900),
  synergyDrivers: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        impactPercent: z.number().finite().min(0).max(25),
        companies: z.array(z.string().min(1).max(80)).min(1).max(6),
        explanation: z.string().min(10).max(320),
      }),
    )
    .max(6),
  riskFactors: z.array(z.string().min(8).max(260)).min(1).max(5),
  recommendedTargets: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        symbol: z.string().min(1).max(20),
        rationale: z.string().min(10).max(260),
        expectedSynergy: z.string().min(3).max(80),
      }),
    )
    .min(1)
    .max(4),
});

export async function runAiGroupValuation(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  totalTop100MarketCapUsd: number;
}): Promise<AIValuationReport> {
  const { core, acquisitions, totalTop100MarketCapUsd } = params;
  const baseline = computeQuantitativeValuation(core, acquisitions, totalTop100MarketCapUsd);
  const lovableKey = process.env["LOVABLE_API_KEY"];

  if (!lovableKey) {
    return {
      ...baseline,
      fallbackReason:
        "LOVABLE_API_KEY não configurada neste ambiente; usando Motor Quantitativo M&A local.",
    };
  }

  try {
    const portfolioSummary = acquisitions.map((a) => ({
      name: a.name,
      symbol: a.symbol,
      sector: a.sector,
      country: a.country,
      marketCapUsd: Math.round(a.marketCapUsd),
      ownershipPercent: a.ownershipPercent,
      stakeValueUsd: Math.round(a.marketCapUsd * (a.ownershipPercent / 100)),
    }));

    const promptPayload = {
      holdingName: core.groupName,
      foundingCompany: {
        name: core.name,
        sector: core.sector,
        tagline: core.tagline,
        baseValuationUsd: Math.round(core.baseValuationUsd),
        annualRevenueUsd: Math.round(core.annualRevenueUsd),
      },
      acquiredCompaniesCount: acquisitions.length,
      acquiredCompanies: portfolioSummary,
      quantitativeMetrics: {
        sumOfPartsUsd: Math.round(baseline.sumOfPartsUsd),
        controlPremiumUsd: Math.round(baseline.controlPremiumUsd),
        baselineSynergyPercent: baseline.synergyPremiumPercent,
        baselineAiMarketCapUsd: baseline.aiMarketCapUsd,
        top100GlobalPoolUsd: Math.round(totalTop100MarketCapUsd),
      },
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18_000);

    const res = await fetch(LOVABLE_AI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Você é o Comitê de Valuation de M&A da Space Group (nível Goldman Sachs / Berkshire Hathaway). Com base na empresa-mãe Space e em TODAS as empresas reais adquiridas no portfólio, estabeleça o prêmio/desconto de sinergia de conglomerado (synergyPremiumPercent entre -10 e +45), o índice de monopólio global (1 a 100), o rating de crédito, a tese executiva em português do Brasil, sinergias concretas cruzando as empresas específicas que o usuário comprou, fatores de risco antitruste/operacionais e 3 alvos estratégicos de aquisição (empresas reais que o usuário AINDA NÃO comprou, com ticker oficial). Responda estritamente em JSON válido seguindo o schema: { synergyPremiumPercent, monopolyIndex, creditRating, executiveSummary, synergyDrivers: [{ title, impactPercent, companies, explanation }], riskFactors: string[], recommendedTargets: [{ name, symbol, rationale, expectedSynergy }] }.",
          },
          {
            role: "user",
            content: JSON.stringify(promptPayload),
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(
        `[valuation.server] Lovable AI Gateway HTTP ${res.status}: ${body.slice(0, 300)}`,
      );
      return {
        ...baseline,
        fallbackReason: `Lovable AI Gateway retornou HTTP ${res.status}; usando Motor Quantitativo M&A.`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = json.choices?.[0]?.message?.content;
    if (!rawContent) {
      return {
        ...baseline,
        fallbackReason: "Resposta vazia da IA; usando Motor Quantitativo M&A.",
      };
    }

    const parsed = AIValuationResponseSchema.safeParse(JSON.parse(rawContent));
    if (!parsed.success) {
      console.error("[valuation.server] Invalid AI valuation JSON:", parsed.error.flatten());
      return {
        ...baseline,
        fallbackReason: "Formato inesperado da IA; usando Motor Quantitativo M&A.",
      };
    }

    const ai = parsed.data;
    const synergyPremiumUsd = baseline.sumOfPartsUsd * (ai.synergyPremiumPercent / 100);
    const aiMarketCapUsd = Math.max(
      Math.round(baseline.sumOfPartsUsd * 0.85),
      Math.round(baseline.sumOfPartsUsd + baseline.controlPremiumUsd + synergyPremiumUsd),
    );
    const benchmarkPool = Math.max(totalTop100MarketCapUsd, 45_000_000_000_000);
    const globalDominanceSharePercent = Number(
      Math.min(100, (aiMarketCapUsd / benchmarkPool) * 100).toFixed(2),
    );

    return {
      engine: "lovable-ai",
      modelLabel: `Lovable AI (${AI_MODEL})`,
      generatedAt: new Date().toISOString(),
      spaceCoreValueUsd: baseline.spaceCoreValueUsd,
      acquiredStakesValueUsd: baseline.acquiredStakesValueUsd,
      sumOfPartsUsd: baseline.sumOfPartsUsd,
      controlPremiumUsd: baseline.controlPremiumUsd,
      synergyPremiumPercent: Number(ai.synergyPremiumPercent.toFixed(1)),
      synergyPremiumUsd,
      aiMarketCapUsd,
      monopolyIndex: Math.round(ai.monopolyIndex),
      creditRating: ai.creditRating,
      globalDominanceSharePercent,
      executiveSummary: ai.executiveSummary,
      synergyDrivers: ai.synergyDrivers.length > 0 ? ai.synergyDrivers : baseline.synergyDrivers,
      riskFactors: ai.riskFactors,
      recommendedTargets: ai.recommendedTargets,
    };
  } catch (err) {
    console.error("[valuation.server] AI valuation error:", err);
    return {
      ...baseline,
      fallbackReason: "Falha de conexão com a IA; valuation calculado pelo Motor Quantitativo M&A.",
    };
  }
}
