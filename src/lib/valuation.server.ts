import { z } from "zod";
import { callSpaceAi, extractJsonFromAiText } from "./ai-provider.server";
import { computeQuantitativeValuation } from "./valuation-math";
import type { AIValuationReport, AcquiredCompany, SpaceCoreConfig } from "./types";

const AIValuationResponseSchema = z.object({
  synergyPremiumPercent: z.number().finite().min(-10).max(45),
  monopolyIndex: z.number().finite().min(1).max(100),
  creditRating: z.enum(["AAA+", "AAA", "AA+", "AA", "A+", "A", "BBB+", "BBB"]),
  executiveSummary: z.string().min(20).max(950),
  synergyDrivers: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        impactPercent: z.number().finite().min(0).max(25),
        companies: z.array(z.string().min(1).max(80)).min(1).max(6),
        explanation: z.string().min(10).max(340),
      }),
    )
    .max(6),
  riskFactors: z.array(z.string().min(8).max(280)).min(1).max(5),
  recommendedTargets: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        symbol: z.string().min(1).max(20),
        rationale: z.string().min(10).max(280),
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
  eventImpactPercent?: number | undefined;
  apiKeys?: string[] | undefined;
}): Promise<AIValuationReport> {
  const { core, acquisitions, totalTop100MarketCapUsd, eventImpactPercent = 0, apiKeys } = params;
  const baseline = computeQuantitativeValuation(
    core,
    acquisitions,
    totalTop100MarketCapUsd,
    eventImpactPercent,
  );

  const portfolioSummary = acquisitions.map((a) => ({
    name: a.name,
    symbol: a.symbol,
    sector: a.sector,
    country: a.country,
    marketCapUsd: Math.round(a.marketCapUsd),
    ownershipPercent: a.ownershipPercent,
    stakeValueUsd: Math.round(a.marketCapUsd * (a.ownershipPercent / 100)),
    ownBrand: Boolean(a.isProprietaryBrand),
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
    eventMarketSentimentPercent: eventImpactPercent,
    quantitativeMetrics: {
      sumOfPartsUsd: Math.round(baseline.sumOfPartsUsd),
      controlPremiumUsd: Math.round(baseline.controlPremiumUsd),
      baselineSynergyPercent: baseline.synergyPremiumPercent,
      baselineAiMarketCapUsd: baseline.aiMarketCapUsd,
      top100GlobalPoolUsd: Math.round(totalTop100MarketCapUsd),
    },
  };

  const aiResult = await callSpaceAi({
    apiKeys,
    expectJson: true,
    temperature: 0.35,
    thinkingLevel: "low",
    systemPrompt:
      "Você é o Comitê de Valuation de M&A da Space Group (nível Goldman Sachs / Berkshire Hathaway). A Space original nasceu como um time de Esports no Free Fire, expandiu para LoL, CS, Dota 2 e Rainbow Six Siege, e depois comprou gigantes globais virando a Space Group. Com base na empresa-mãe Space (Esports) e em TODAS as empresas e marcas próprias do portfólio, estabeleça o prêmio/desconto de sinergia de conglomerado (synergyPremiumPercent entre -10 e +45), o índice de monopólio global (1 a 100), o rating de crédito, a tese executiva em português do Brasil, sinergias concretas cruzando a origem gamer/esports e as empresas específicas que o usuário já possui, fatores de risco antitruste/operacionais e 3 alvos estratégicos de aquisição (empresas reais listadas em bolsa que o usuário AINDA NÃO possui, com ticker oficial). Responda ESTRITAMENTE em JSON válido com as chaves: synergyPremiumPercent, monopolyIndex, creditRating, executiveSummary, synergyDrivers ([{title, impactPercent, companies, explanation}]), riskFactors (string[]), recommendedTargets ([{name, symbol, rationale, expectedSynergy}]).",
    userPrompt: JSON.stringify(promptPayload),
  });

  if (!aiResult) {
    return {
      ...baseline,
      fallbackReason:
        "Configure suas chaves Gemini no botão 'Chaves IA' (topo) ou nos Secrets do Lovable para ativar o Comitê de IA ao vivo.",
    };
  }

  try {
    const parsed = AIValuationResponseSchema.safeParse(extractJsonFromAiText(aiResult.text));
    if (!parsed.success) {
      console.error("[valuation.server] Invalid AI valuation JSON:", parsed.error.flatten());
      return {
        ...baseline,
        fallbackReason: "Formato inesperado da IA; usando Motor Quantitativo M&A.",
      };
    }

    const ai = parsed.data;
    const synergyPremiumUsd = baseline.sumOfPartsUsd * (ai.synergyPremiumPercent / 100);
    const preEvent = baseline.sumOfPartsUsd + baseline.controlPremiumUsd + synergyPremiumUsd;
    const clampedEvent = Math.min(35, Math.max(-35, eventImpactPercent));
    const aiMarketCapUsd = Math.max(
      Math.round(baseline.sumOfPartsUsd * 0.65),
      Math.round(preEvent * (1 + clampedEvent / 100)),
    );
    const benchmarkPool = Math.max(totalTop100MarketCapUsd, 45_000_000_000_000);
    const globalDominanceSharePercent = Number(
      Math.min(100, (aiMarketCapUsd / benchmarkPool) * 100).toFixed(2),
    );

    return {
      engine: aiResult.meta.provider === "gemini-pool" ? "gemini-ai" : "lovable-ai",
      modelLabel:
        aiResult.meta.provider === "gemini-pool"
          ? `Gemini (${aiResult.meta.model})`
          : `Lovable AI (${aiResult.meta.model})`,
      keySlotUsed: aiResult.meta.keySlotUsed,
      generatedAt: new Date().toISOString(),
      spaceCoreValueUsd: baseline.spaceCoreValueUsd,
      acquiredStakesValueUsd: baseline.acquiredStakesValueUsd,
      sumOfPartsUsd: baseline.sumOfPartsUsd,
      controlPremiumUsd: baseline.controlPremiumUsd,
      synergyPremiumPercent: Number(ai.synergyPremiumPercent.toFixed(1)),
      synergyPremiumUsd,
      eventImpactPercent: Number(clampedEvent.toFixed(1)),
      aiMarketCapUsd,
      monopolyIndex: Math.round(ai.monopolyIndex),
      creditRating: ai.creditRating,
      globalDominanceSharePercent,
      executiveSummary: ai.executiveSummary,
      synergyDrivers: ai.synergyDrivers.length > 0 ? ai.synergyDrivers : baseline.synergyDrivers,
      riskFactors: ai.riskFactors,
      recommendedTargets: ai.recommendedTargets,
      fallbackReason: aiResult.meta.note,
    };
  } catch (err) {
    console.error("[valuation.server] Failed to parse AI valuation:", err);
    return {
      ...baseline,
      fallbackReason:
        "Não foi possível interpretar o retorno JSON da IA; usando Motor Quantitativo.",
    };
  }
}
