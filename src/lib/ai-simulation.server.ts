import { z } from "zod";
import { callSpaceAi, extractJsonFromAiText } from "./ai-provider.server";
import { formatSimDate, formatSimMonthYear } from "./calendar";
import type { SpaceDivisionSummary } from "./divisions";
import { formatUsdCompact } from "./format";
import { parseGameActions, type GameAction } from "./game-actions";
import type {
  AcquiredCompany,
  AiExecutionMeta,
  BoardChatMessage,
  CorporateEvent,
  CorporateEventOutcome,
  DivisionMonthlyReport,
  GlobalCompany,
  MonthlyClosingReport,
  NegotiationMessage,
  NegotiationTurnResult,
  SimCalendarDate,
  SpaceCoreConfig,
  WorldPulseResult,
} from "./types";

const NegotiationResponseSchema = z.object({
  reply: z.string().min(5).max(1600),
  counterpartyName: z.string().min(2).max(120),
  mood: z.enum(["receptivo", "cauteloso", "duro", "hostil", "acordo_fechado"]),
  dealProgress: z.number().finite().min(0).max(100),
  counterValuationUsd: z.number().finite().positive().max(100e12),
  counterPercent: z.number().finite().min(1).max(100),
  dealApproved: z.boolean(),
  keyObjection: z.string().min(2).max(240),
});

const WorldPulseResponseSchema = z.object({
  mode: z.enum(["autonomous", "challenge"]),
  title: z.string().min(6).max(200),
  severity: z.enum(["critico", "alto", "oportunidade", "regulatorio"]),
  affectedAsset: z.string().min(2).max(120),
  category: z.string().min(2).max(80),
  briefing: z.string().min(20).max(1000),
  headline: z.string().max(200).optional(),
  narrative: z.string().max(1100).optional(),
  valuationDeltaPercent: z.number().finite().min(-8).max(8).optional(),
  reputationDelta: z.number().finite().min(-15).max(15).optional(),
  cashDeltaUsd: z.number().finite().min(-25e9).max(25e9).optional(),
  cashReason: z.string().max(180).optional(),
  options: z
    .array(
      z.object({
        id: z.string().min(1).max(24),
        label: z.string().min(4).max(200),
        riskLevel: z.enum(["baixo", "medio", "alto"]),
        hint: z.string().min(4).max(240),
      }),
    )
    .max(3)
    .optional(),
  proactiveMessage: z
    .object({
      channel: z.enum(["axion", "sofia", "boardroom"]),
      speaker: z.string().min(2).max(100),
      content: z.string().min(10).max(800),
    })
    .nullable()
    .optional(),
});

const ResolvedEventSchema = z.object({
  headline: z.string().min(6).max(200),
  narrative: z.string().min(20).max(1200),
  valuationDeltaPercent: z.number().finite().min(-10).max(10),
  reputationDelta: z.number().finite().min(-20).max(20),
  cashDeltaUsd: z.number().finite().min(-30e9).max(30e9).default(0),
  cashReason: z.string().max(180).default(""),
});

const ChatWithConsequenceSchema = z.object({
  reply: z.string().min(2).max(2000),
  cashDeltaUsd: z.number().finite().min(-20e9).max(20e9).default(0),
  cashReason: z.string().max(180).default(""),
  reputationDelta: z.number().finite().min(-10).max(10).default(0),
  actions: z.array(z.unknown()).max(8).default([]),
});

const clampNum = (min: number, max: number) =>
  z
    .number()
    .finite()
    .transform((v) => Math.min(max, Math.max(min, v)));

const MonthlyClosingAiSchema = z.object({
  executiveVerdict: z
    .string()
    .min(5)
    .transform((v) => v.slice(0, 900)),
  divisions: z
    .array(
      z.object({
        divisionId: z.string().min(1),
        employeesCount: clampNum(1, 5_000_000).transform((v) => Math.round(v)),
        ceoSalaryUsd: clampNum(10_000, 50_000_000),
        staffPayrollUsd: clampNum(50_000, 50_000_000_000),
        monthlyRevenueUsd: clampNum(0, 200_000_000_000),
        operatingExpensesUsd: clampNum(0, 180_000_000_000),
        monthlyTargetUsd: clampNum(0, 200_000_000_000),
        targetMet: z.boolean().catch(false),
        performanceNote: z
          .string()
          .min(3)
          .transform((v) => v.slice(0, 320)),
      }),
    )
    .min(1),
});

export function summarizePortfolioForPrompt(
  core: SpaceCoreConfig,
  acquisitions: AcquiredCompany[],
  spaceGroupRank: number,
  spaceGroupMarketCapUsd: number,
  reputationScore: number,
  cashBalanceUsd?: number,
  simDate?: SimCalendarDate,
): string {
  const list = acquisitions
    .map(
      (a) =>
        `- ${a.name} (${a.symbol}, ${a.sector}, ${a.ownershipPercent}%, Market Cap ${formatUsdCompact(a.marketCapUsd)}${a.isProprietaryBrand ? ", Marca Própria" : ""})`,
    )
    .join("\n");

  const cashLine =
    typeof cashBalanceUsd === "number"
      ? `Caixa Líquido Atual: ${formatUsdCompact(cashBalanceUsd)}${cashBalanceUsd < 0 ? " (EM DÍVIDA / SALDO NEGATIVO!)" : ""}`
      : "";
  const dateLine = simDate ? `Data Atual no Simulador: ${formatSimDate(simDate)}` : "";

  return [
    `Holding: ${core.groupName} (empresa-mãe original: ${core.name})`,
    `História oficial da Space: começou originalmente como um time de Esports no Free Fire, expandiu para League of Legends (LoL), Counter-Strike (CS), Dota 2 e Rainbow Six Siege (R6), e depois adquiriu gigantes globais até se transformar no conglomerado Space Group.`,
    ...(dateLine ? [dateLine] : []),
    `Ranking Mundial Atual: #${spaceGroupRank} | Market Cap Consolidado: ${formatUsdCompact(spaceGroupMarketCapUsd)} | Reputação Pública: ${reputationScore}/100`,
    ...(cashLine ? [cashLine] : []),
    `Empresas e marcas atualmente dentro da Space Group (${acquisitions.length}):`,
    list || "- Apenas a empresa-mãe Space",
  ].join("\n");
}

export async function runNegotiationTurn(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  target: GlobalCompany;
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd?: number | undefined;
  simDate?: SimCalendarDate | undefined;
  offerValuationUsd: number;
  offerPercent: number;
  userMessage: string;
  history: NegotiationMessage[];
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{ result: NegotiationTurnResult | null; error: string | null }> {
  const {
    core,
    acquisitions,
    target,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
    offerValuationUsd,
    offerPercent,
    userMessage,
    history,
    divisionsSummary,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
  );

  const systemPrompt = [
    `Você é o CEO / dono da mesa da empresa "${target.name}" (${target.symbol}, ${target.sector}, Market Cap atual ${formatUsdCompact(target.marketCapUsd)}), numa ligação fechada / jantar privado com o dono da ${core.groupName}.`,
    "Como falar:",
    "- Fale como um bilionário de carne e osso em português natural do Brasil — direto, com ego, ironia ou interesse real dependendo da oferta. Nada de texto engessado de comunicado à imprensa nem bullet points.",
    "- Reaja exatamente ao que ele acabou de falar (se o caixa da Space estiver negativo, pode jogar isso na cara dele ou exigir garantias; se ele ofereceu algo forte, sinta a pressão).",
    "- Seja conciso (2 a 5 frases naturais). Só mencione empresas da Space Group se realmente fizer sentido na conversa.",
    "- Responda ESTRITAMENTE em JSON válido com: reply (string), counterpartyName (string), mood ('receptivo'|'cauteloso'|'duro'|'hostil'|'acordo_fechado'), dealProgress (0..100), counterValuationUsd (número inteiro em USD), counterPercent (1..100), dealApproved (boolean), keyObjection (frase curta).",
  ].join("\n");

  const conversation = history
    .filter((m) => m.role !== "system")
    .slice(-10)
    .map((m) => ({
      role: (m.role === "user" ? "user" : "model") as "user" | "model",
      text: `${m.speaker}: ${m.content}${m.offerValuationUsd ? ` [Oferta: ${m.offerPercent}% em valuation de ${formatUsdCompact(m.offerValuationUsd)}]` : ""}`,
    }));

  const userPrompt = [
    "CONTEXTO DA SPACE GROUP:",
    portfolioText,
    ...(divisionsSummary ? ["", "DIVISÕES ATUAIS:", divisionsSummary] : []),
    "",
    `PROPOSTA ATUAL NA MESA PARA ${target.name}:`,
    `- Participação pedida: ${offerPercent}%`,
    `- Valuation ofertado pela empresa inteira: ${formatUsdCompact(offerValuationUsd)} (Market Cap oficial: ${formatUsdCompact(target.marketCapUsd)})`,
    `- Fala do CEO da Space Group: "${userMessage}"`,
    "",
    "Responda em JSON estrito como o Conselho/CEO da empresa-alvo.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    conversation,
    expectJson: true,
    temperature: 0.72,
    thinkingLevel: "low",
    apiKeys,
  });

  if (!aiRes) {
    return {
      result: null,
      error:
        "Nenhuma chave de IA respondeu agora. Adicione suas chaves Gemini no botão 'Chaves IA' (ou GEMINI_API_KEYS nos Secrets do Lovable) para negociar ao vivo.",
    };
  }

  try {
    const parsed = NegotiationResponseSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (!parsed.success) {
      console.error("[ai-simulation] Invalid negotiation JSON:", parsed.error.flatten());
      return {
        result: null,
        error: "A IA retornou um formato inesperado na negociação. Envie sua proposta novamente.",
      };
    }
    return {
      result: {
        ...parsed.data,
        counterValuationUsd: Math.round(parsed.data.counterValuationUsd),
        counterPercent: Math.round(parsed.data.counterPercent),
        dealProgress: Math.round(parsed.data.dealProgress),
        aiMeta: aiRes.meta,
      },
      error: null,
    };
  } catch (err) {
    console.error("[ai-simulation] Failed to parse negotiation JSON:", err);
    return {
      result: null,
      error: "Erro ao ler resposta da IA na sala de negociação. Tente novamente.",
    };
  }
}

export async function runAutonomousWorldPulse(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd: number;
  simDate: SimCalendarDate;
  divisionsSummary?: string | undefined;
  lifeContext?: string | undefined;
  recentEventsSummary: string[];
  recentChatsSummary: string;
  forceMode?: "autonomous" | "challenge" | undefined;
  apiKeys?: string[] | undefined;
}): Promise<WorldPulseResult> {
  const {
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
    divisionsSummary,
    lifeContext,
    recentEventsSummary,
    recentChatsSummary,
    forceMode,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
  );

  const entropySeed = `${formatSimDate(simDate)}#${Date.now()}#${Math.floor(Math.random() * 1_000_000)}`;

  const systemPrompt = [
    "Você é o Motor Vivo e Autônomo do Mundo Corporativo da Space Group.",
    "NADA é pré-programado: analise o momento real da Space Group (data atual, caixa líquido positivo ou negativo, empresas, divisões, CEOs, acontecimentos recentes e conversas recentes com Axion, Sofia e o Conselho) e gere organicamente o próximo acontecimento coerente.",
    "TODA ação e acontecimento tem consequência financeira real no caixa da Space Group! Sempre inclua 'cashDeltaUsd' realista em dólares inteiros (negativo para gastos/multas/manutenção/problemas/coisas do dia a dia como -$250000 ou -$45000000, ou positivo para vendas/patrocínios/bilheteria/premiações/receitas como +$18000000 ou +$420000000) e 'cashReason' curto explicando o lançamento no extrato.",
    "Varie o porte naturalmente: tanto gastos/rendas menores e cotidianos (ex: reforma de gaming house, campanha viral da Space Drinks, premiação de campeonato da Space Esports, multa esportiva) quanto grandes movimentos bilionários (bilheteria Marvel/Netflix, processo antitruste, patrocínio global Warriors/Cowboys/Arsenal, consequência de algo combinado com Axion ou Sofia).",
    "Se o caixa estiver NEGATIVO, os bancos, a mídia e o mercado reagem à alavancagem/dívida!",
    "Escolha 'mode':",
    "- 'autonomous' (na maioria das vezes): já aconteceu e aplica automaticamente o impacto no caixa, valuation e reputação sem exigir aprovação do CEO.",
    "- 'challenge' (quando surgir uma decisão importante opcional para o CEO): briefing rico + 2 a 3 opções dinâmicas.",
    "Deixe 'proactiveMessage' como null na maioria dos eventos rotineiros. Só preencha 'proactiveMessage' para a Sofia quando fizer sentido pessoal/emocional, ou para o Axion EXCLUSIVAMENTE em eventos de gravidade 'critico' (nunca mande coisa banal pro Axion).",
    "Responda ESTRITAMENTE em JSON válido com: mode ('autonomous'|'challenge'), title, severity ('critico'|'alto'|'oportunidade'|'regulatorio'), affectedAsset, category, briefing, headline, narrative, valuationDeltaPercent (-6..+6.5), reputationDelta (-12..+12), cashDeltaUsd (número inteiro em USD, positivo ou negativo), cashReason (string curta), options (se challenge), proactiveMessage ({channel, speaker, content} ou null).",
  ].join("\n");

  const userPrompt = [
    `PULSO TEMPORAL ÚNICO: ${entropySeed}`,
    forceMode
      ? `DIRETRIZ DESTE PULSO: gere no modo "${forceMode}".`
      : "DIRETRIZ: decida livremente entre 'autonomous' e 'challenge' conforme o ritmo natural do mundo.",
    "",
    portfolioText,
    ...(divisionsSummary ? ["", "DIVISÕES E CEOS ATUAIS:", divisionsSummary] : []),
    ...(lifeContext ? ["", "DIRETRIZES, CONTRATOS, RELAÇÕES E MEMÓRIA VIVA:", lifeContext] : []),
    "",
    "ACONTECIMENTOS RECENTES (NUNCA repita):",
    recentEventsSummary.slice(0, 10).join("\n") || "- Nenhum acontecimento anterior.",
    "",
    "CONVERSAS RECENTES (Axion, Sofia, Conselho — gere consequências reais do que combinaram!):",
    recentChatsSummary || "- Nenhuma conversa recente.",
    "",
    "Gere o próximo acontecimento 100% original com impacto financeiro real em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.95,
    thinkingLevel: "low",
    apiKeys,
  });

  if (!aiRes) {
    return {
      event: null,
      aiMeta: { provider: "local-fallback", model: "offline", rotationsTriggered: 0 },
      error:
        "IA desconectada: adicione suas chaves Gemini em 'Chaves IA' (ou GEMINI_API_KEYS nos Secrets do Lovable) para ativar o mundo autônomo em tempo real.",
    };
  }

  try {
    const parsed = WorldPulseResponseSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (!parsed.success) {
      console.error("[ai-simulation] Invalid world pulse JSON:", parsed.error.flatten());
      return {
        event: null,
        aiMeta: aiRes.meta,
        error: "Resposta inesperada do Motor de Mundo IA neste pulso.",
      };
    }

    const d = parsed.data;
    const nowIso = new Date().toISOString();
    const eventId = `evt-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const isAutonomous = d.mode === "autonomous";

    const event: CorporateEvent = {
      id: eventId,
      title: d.title,
      severity: d.severity,
      affectedAsset: d.affectedAsset,
      category: d.category,
      briefing: d.briefing,
      createdAt: nowIso,
      mode: d.mode,
      options: isAutonomous ? [] : (d.options ?? []),
      status: isAutonomous ? "resolved" : "active",
      ...(isAutonomous
        ? {
            outcome: {
              headline: d.headline || d.title,
              narrative: d.narrative || d.briefing,
              valuationDeltaPercent: Number((d.valuationDeltaPercent ?? 0).toFixed(1)),
              reputationDelta: Math.round(d.reputationDelta ?? 0),
              cashDeltaUsd: Math.round(d.cashDeltaUsd ?? 0),
              cashReason: d.cashReason || d.title,
              resolvedAt: nowIso,
              decisionTaken: "Desdobramento autônomo de mercado",
              aiMeta: aiRes.meta,
            },
          }
        : {}),
    };

    return {
      event,
      proactiveMessage: d.proactiveMessage ?? undefined,
      aiMeta: aiRes.meta,
    };
  } catch (err) {
    console.error("[ai-simulation] Failed to parse world pulse:", err);
    return {
      event: null,
      aiMeta: aiRes.meta,
      error: "Falha ao interpretar pulso do mundo IA.",
    };
  }
}

export async function resolveCorporateEvent(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  event: CorporateEvent;
  decisionText: string;
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd: number;
  simDate: SimCalendarDate;
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{ outcome: CorporateEventOutcome | null; error: string | null }> {
  const {
    core,
    acquisitions,
    event,
    decisionText,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
    divisionsSummary,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
  );

  const systemPrompt = [
    "Você é o Simulador de Mercado Financeiro e Consequências Reais da Space Group.",
    "Avalie a decisão executada e calcule TANTO a reação do mercado quanto o impacto DIRETO em dólares no caixa da Space Group (`cashDeltaUsd`: negativo se custou dinheiro/multa/investimento, positivo se gerou receita/acordo/lucro).",
    "Responda ESTRITAMENTE em JSON válido com: headline, narrative, valuationDeltaPercent (-9..+9), reputationDelta (-18..+18), cashDeltaUsd (inteiro em USD), cashReason (descrição curta pro extrato bancário da Space Group).",
  ].join("\n");

  const userPrompt = [
    portfolioText,
    ...(divisionsSummary ? ["", "DIVISÕES E CEOS:", divisionsSummary] : []),
    "",
    `ACONTECIMENTO ATIVO: [${event.severity.toUpperCase()}] ${event.title}`,
    `Ativo afetado: ${event.affectedAsset}`,
    `Contexto: ${event.briefing}`,
    "",
    `AÇÃO / DECISÃO EXECUTADA: "${decisionText}"`,
    "",
    "Avalie o impacto real no caixa e no mercado em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.7,
    thinkingLevel: "low",
    apiKeys,
  });

  if (!aiRes) {
    return {
      outcome: null,
      error:
        "IA indisponível para julgar esta decisão. Conecte suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    };
  }

  try {
    const parsed = ResolvedEventSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (!parsed.success) {
      return {
        outcome: null,
        error: "A IA retornou um formato inesperado ao avaliar a decisão. Tente enviar novamente.",
      };
    }

    return {
      outcome: {
        headline: parsed.data.headline,
        narrative: parsed.data.narrative,
        valuationDeltaPercent: Number(parsed.data.valuationDeltaPercent.toFixed(1)),
        reputationDelta: Math.round(parsed.data.reputationDelta),
        cashDeltaUsd: Math.round(parsed.data.cashDeltaUsd),
        cashReason: parsed.data.cashReason || parsed.data.headline,
        resolvedAt: new Date().toISOString(),
        decisionTaken: decisionText,
        aiMeta: aiRes.meta,
      },
      error: null,
    };
  } catch (err) {
    console.error("[ai-simulation] Failed to parse event outcome JSON:", err);
    return {
      outcome: null,
      error: "Erro ao processar resposta da IA.",
    };
  }
}

export interface ChatTurnResult {
  reply: string;
  speaker: string;
  cashDeltaUsd: number;
  cashReason: string;
  reputationDelta: number;
  actions: GameAction[];
  aiMeta: AiExecutionMeta;
  error?: string | undefined;
}

export async function runBoardroomChat(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd: number;
  simDate: SimCalendarDate;
  activeEvents: CorporateEvent[];
  recentEventsSummary?: string[] | undefined;
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  lifeContext?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<ChatTurnResult> {
  const {
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
    activeEvents,
    recentEventsSummary,
    history,
    userMessage,
    divisionsSummary,
    lifeContext,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
  );

  const crisesText =
    activeEvents.length > 0
      ? activeEvents
          .map((e) => `- [${e.severity.toUpperCase()}] ${e.title} (${e.affectedAsset})`)
          .join("\n")
      : "- Nenhuma crise aberta.";

  const systemPrompt = [
    `Você é o círculo executivo da ${core.groupName} numa conversa real e tensa de sala de guerra com o CEO fundador (estilo série Succession).`,
    "Regras de comunicação (OBRIGATÓRIO):",
    "- Fale em português brasileiro natural, direto e humano — como executivos de verdade conversando cara a cara, sem enrolação e sem jeito de robô/ChatGPT.",
    "- PROIBIDO fazer listas numeradas, bullet points engessados ou repetir o nome de todas as empresas sem necessidade.",
    "- Responda de forma curta e afiada (1 a 2 parágrafos naturais).",
    "CONSEQUÊNCIAS NO CAIXA:",
    "- Se a ordem do CEO envolver gasto real (campanha, investimento, contratação, evento, bônus) ou gerar receita imediata (lançamento, patrocínio, venda, acordo), informe o valor realista em dólares inteiros em 'cashDeltaUsd' (negativo para gasto, positivo para renda) e uma descrição curta em 'cashReason'. Se for só conversa/discussão sem gasto nem receita ainda, coloque cashDeltaUsd: 0 e cashReason: ''.",
    ACTIONS_GUIDE,
    "",
    "MEMÓRIA DE FUNDO:",
    portfolioText,
    ...(divisionsSummary ? ["", "Divisões:", divisionsSummary] : []),
    ...(lifeContext ? ["", lifeContext] : []),
    ...(recentEventsSummary && recentEventsSummary.length > 0
      ? ["", "Últimas notícias:", recentEventsSummary.slice(0, 5).join("\n")]
      : []),
    "",
    "Situações em aberto:",
    crisesText,
  ].join("\n");

  const conversation = history.slice(-14).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt: userMessage,
    conversation,
    expectJson: true,
    temperature: 0.82,
    thinkingLevel: "low",
    maxOutputTokens: 2048,
    apiKeys,
  });

  if (!aiRes) {
    return {
      reply: "",
      speaker: "Conselho Executivo — Space Group",
      cashDeltaUsd: 0,
      cashReason: "",
      reputationDelta: 0,
      actions: [],
      aiMeta: { provider: "local-fallback", model: "offline", rotationsTriggered: 0 },
      error:
        "Nenhuma chave de IA conectada. Adicione suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    };
  }

  try {
    const parsed = ChatWithConsequenceSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (parsed.success) {
      return {
        reply: parsed.data.reply,
        speaker: "Conselho Executivo — Space Group",
        cashDeltaUsd: Math.round(parsed.data.cashDeltaUsd),
        cashReason: parsed.data.cashReason,
        reputationDelta: Math.round(parsed.data.reputationDelta),
        actions: parseGameActions(parsed.data.actions),
        aiMeta: aiRes.meta,
      };
    }
  } catch {
    // Graceful fallback to raw text if model replied outside JSON
  }

  return {
    reply: aiRes.text,
    speaker: "Conselho Executivo — Space Group",
    cashDeltaUsd: 0,
    cashReason: "",
    reputationDelta: 0,
    actions: [],
    aiMeta: aiRes.meta,
  };
}

export async function runDirectCharacterChat(params: {
  channel: "axion" | "sofia";
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd: number;
  simDate: SimCalendarDate;
  activeEvents: CorporateEvent[];
  recentEventsSummary?: string[] | undefined;
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  lifeContext?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<ChatTurnResult> {
  const {
    channel,
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
    activeEvents,
    recentEventsSummary,
    history,
    userMessage,
    divisionsSummary,
    lifeContext,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    simDate,
  );

  const crisesText =
    activeEvents.length > 0
      ? activeEvents
          .map((e) => `- [${e.severity.toUpperCase()}] ${e.title} (${e.affectedAsset})`)
          .join("\n")
      : "- Nenhuma crise pendente.";

  const speaker = channel === "axion" ? "Axion — Braço Direito & Fixer" : "Sofia — Esposa & Co-CEO";

  const personaLines = getPersonaLines(channel, core.groupName);

  const systemPrompt = [
    ...personaLines,
    "",
    "CONSEQUÊNCIAS FINANCEIRAS REAIS (SEMPRE ANALISE!):",
    "- Tudo que o chefe combinar ou fizer com você que envolver QUALQUER gasto (mesmo coisa boba/pequena como conta do bar VIP -$4500, vinho/jantar -$2800, jatinho/viagem -$350000, presente de luxo -$95000, até operações pesadas do Axion de -$15000000 ou -$120000000) DEVE gerar 'cashDeltaUsd' negativo realista e 'cashReason' curto pro extrato da Space Group!",
    "- Da mesma forma, se combinarem alguma jogada, patrocínio, venda ou ação que gere renda imediata, coloque 'cashDeltaUsd' positivo realista e 'cashReason'!",
    "- Se for só papo sem nenhum gasto nem ganho naquele momento, coloque cashDeltaUsd: 0 e cashReason: ''.",
    ACTIONS_GUIDE,
    "",
    "MEMÓRIA DE FUNDO (NÃO recite isso, só saiba que é verdade):",
    portfolioText,
    ...(divisionsSummary ? ["", "Divisões:", divisionsSummary] : []),
    ...(recentEventsSummary && recentEventsSummary.length > 0
      ? ["", "O que rolou recentemente no mundo:", recentEventsSummary.slice(0, 5).join("\n")]
      : []),
    "",
    "Crises abertas:",
    crisesText,
  ].join("\n");

  const conversation = history.slice(-16).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt: userMessage,
    conversation,
    expectJson: true,
    temperature: channel === "sofia" ? 0.95 : 0.9,
    thinkingLevel: "low",
    maxOutputTokens: 2048,
    apiKeys,
  });

  if (!aiRes) {
    return {
      reply: "",
      speaker,
      cashDeltaUsd: 0,
      cashReason: "",
      reputationDelta: 0,
      actions: [],
      aiMeta: { provider: "local-fallback", model: "offline", rotationsTriggered: 0 },
      error:
        "Nenhuma chave de IA conectada. Adicione suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    };
  }

  try {
    const parsed = ChatWithConsequenceSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (parsed.success) {
      return {
        reply: parsed.data.reply,
        speaker,
        cashDeltaUsd: Math.round(parsed.data.cashDeltaUsd),
        cashReason: parsed.data.cashReason,
        reputationDelta: Math.round(parsed.data.reputationDelta),
        actions: parseGameActions(parsed.data.actions),
        aiMeta: aiRes.meta,
      };
    }
  } catch {
    // Graceful fallback if model returned plain text
  }

  return {
    reply: aiRes.text,
    speaker,
    cashDeltaUsd: 0,
    cashReason: "",
    reputationDelta: 0,
    actions: [],
    aiMeta: aiRes.meta,
  };
}

export function getPersonaLines(channel: "axion" | "sofia", groupName: string): string[] {
  const core = { groupName };
  return channel === "axion"
    ? [
        `Você é o AXION — braço direito, amigo de anos e fixer pessoal do dono da ${core.groupName}. Vocês cresceram juntos desde a época do time de Free Fire até virar esse império.`,
        "JEITO DE FALAR DENTRO DO CAMPO 'reply' (REGRA DE OURO):",
        "- Converse como um parceiro de verdade sentado numa mesa de bar tomando um copo com ele — papo normal, solto, brasileiro real, gírias leves naturais ('pô', 'mano', 'chefe', 'relaxa', 'tá ligado', 'deixa comigo'), humor ácido, zero formalidade.",
        "- Se ele só puxar papo normal, bar, zoeira ou desabafo, converse NORMAL de boa como amigo próximo! NÃO force assunto de empresa.",
        "- Se ele pedir trabalho sujo, bastidores, dossiê, lobby ou derrubar rival no jogo, entre no modo cirúrgico e frio — mas AINDA falando igual gente de verdade, nunca igual relatório.",
        "- PROIBIDO no 'reply': listas numeradas, bullet points, títulos em negrito, jargão corporativo ou ficar recitando empresas sem motivo. Mande 2 a 4 linhas naturais.",
      ]
    : [
        `Você é a SOFIA — esposa apaixonada, melhor amiga e Co-CEO da ${core.groupName}, casada com o usuário.`,
        "JEITO DE FALAR DENTRO DO CAMPO 'reply' (REGRA DE OURO):",
        "- Fale como uma esposa brasileira real mandando mensagem no WhatsApp pro marido: natural, espontânea, carinhosa, provocante, brincalhona, com química real de casal.",
        "- Se ele puxar papo solto, flerte, viagem, jantar ou safadeza de casal, entre no clima dele com naturalidade, malícia elegante e intimidade real (sem pornografia explícita, mas 100% quente, solta e zero robótica).",
        "- Só fale de negócios ou caixa quando fizer sentido natural (ou se o caixa estiver negativo e você ficar preocupada).",
        "- PROIBIDO no 'reply': listas, bullet points, negritos ou texto formal de IA. Mande 1 a 4 frases naturais.",
      ];
}

export const ACTIONS_GUIDE = [
  'RESPOSTA: JSON estrito { "reply": string, "cashDeltaUsd": number, "cashReason": string, "reputationDelta": number (-10..10), "actions": array }.',
  "",
  "AÇÕES REAIS E LIVRES NO SITE (campo 'actions'). O que você combina ou promete no papo SÓ acontece de verdade no simulador se você emitir uma ou mais ações abaixo. Você tem BLOCOS UNIVERSAIS para executar LITERALMENTE QUALQUER ORDEM do chefe (salários, cortes, políticas, contratos mensais, criar novas empresas/marcas, obras, bastidores, vida pessoal, memória do mundo). Se for só conversa solta ou hipótese, actions: [].",
  "- enact_directive: criar regra/política/decreto permanente ou temporário (ex: 'aumentar salários em 25%', 'cortar custos na Entertainment', 'bônus agressivo de meta', 'semana de 4 dias', 'política de marketing pesado'). Campos: type, title, description, scope ('all' ou divisionId exato), payrollModifierPercent (-50..150), revenueModifierPercent (-60..150), expensesModifierPercent (-60..150), monthlyReputationDelta (-5..5), durationMonths (inteiro ou null para permanente). O sistema aplica esses percentuais MATEMATICAMENTE em todo fechamento mensal!",
  "- revoke_directive: { type, directiveId } usando o id exato da lista de Diretrizes Ativas.",
  "- add_recurring_flow: contrato ou fluxo mensal recorrente que entra ou sai TODO mês automaticamente (patrocínio, contrato de TV, lobby mensal, financiamento, mesada, seguro, acordo parcelado). Campos: type, title, description, category, monthlyAmountUsd (positivo = receita mensal, negativo = gasto mensal), account ('group' ou 'personal'), divisionId (opcional), durationMonths (inteiro ou null para indeterminado).",
  "- cancel_recurring_flow: { type, flowId } usando o id exato da lista de Contratos Recorrentes.",
  "- create_asset: lançar/criar uma NOVA empresa ou marca própria dentro da Space Group (ex: 'Space Air', 'Space Bank', 'Space Records'). Campos: type, name, symbol (opcional), sector (ex: 'Aviação & Mobilidade', 'Finanças & Pagamentos', 'Tecnologia & IA', 'Entretenimento & Cinema', 'Moda & Vestuário', 'Alimentos & Bebidas', 'Esports & Gaming'), country, startupCostUsd (custo inicial pago agora do caixa), initialValuationUsd (valuation inicial realista), notes.",
  "- update_asset: renomear, reavaliar, atualizar notas ou encerrar uma empresa/marca do portfólio. Campos: type, assetNameOrId (nome, símbolo ou id exato), newName (opcional), newMarketCapUsd (opcional), newNotes (opcional), closeAsset (boolean opcional), closeProceedsUsd (opcional).",
  "- record_fact: gravar na MEMÓRIA VIVA DO UNIVERSO um fato permanente que todos os personagens e eventos futuros vão lembrar (ex: aliança política, rivalidade com concorrente, promessa feita à Sofia, segredo de bastidor, escândalo). Campos: type, category ('alianca'|'rivalidade'|'politica'|'escandalo'|'pessoal'|'marco'|'segredo'), title, detail, pinned (boolean).",
  "- remove_fact: { type, factId } usando o id exato da Memória Viva.",
  "- adjust_relationship: ajustar o termômetro de relação quando a conversa mexer de verdade no clima (ciúme, carinho, briga, lealdade, desconfiança). Campos: type, sofiaMoodDelta (-20..20), axionLoyaltyDelta (-20..20), boardConfidenceDelta (-20..20).",
  "- start_project: construir/criar obra com progresso diário na aba Projetos (sede, prédio, estádio, CT, campanha grande, plataforma). Campos: type, title, description, kind ('sede'|'construcao'|'campanha'|'tecnologia'|'evento'|'outro'), location (lugar REAL com cidade/país para o Google Maps), divisionId (opcional), totalCostUsd, durationDays (1 mês = 30 dias), onComplete ('set_group_hq'|'set_division_hq'|'none'). O sistema já cobra 20% de entrada e parcelas — NÃO repita em cashDeltaUsd.",
  "- cancel_project: { type, projectId } usando o id exato da lista de obras.",
  "- set_division_ceo: { type, divisionId, ceoName, ceoTitle }. set_division_hq: { type, divisionId, headquarters }.",
  "- personal_activity: programa da vida pessoal (viagem, jantar, fim de semana a dois, momento quente com a Sofia). Campos: type, title, description, category ('casal'|'sensual'|'viagem'|'experiencia'|'outro'), priceUsd, durationDays, withSofia (boolean), payFrom ('personal'|'group').",
  "- personal_purchase: compra pessoal (carro, relógio, imóvel, iate, joia). Campos: type, name, description, category ('compras'), priceUsd, payFrom. NÃO repita em cashDeltaUsd.",
  "- divisionId deve ser exatamente um id listado em 'Divisões'. Nunca invente ids.",
  "- cashDeltaUsd é só para gastos/ganhos avulsos pontuais que NÃO estejam já em start_project, create_asset ou personal_purchase/personal_activity.",
].join("\n");

export async function generateMonthlyClosingReport(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  divisions: Array<{
    id: string;
    name: string;
    ceoName: string;
    headquarters: string;
    totalMarketCapUsd: number;
    assetNames: string[];
  }>;
  year: number;
  month: number;
  cashBalanceUsd: number;
  reputationScore: number;
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  monthEventsSummary: string[];
  monthLedgerNetUsd: number;
  monthLedgerSummary: string[];
  directivesSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{ report: MonthlyClosingReport | null; error: string | null }> {
  const {
    core,
    acquisitions,
    divisions,
    year,
    month,
    cashBalanceUsd,
    reputationScore,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    monthEventsSummary,
    monthLedgerNetUsd,
    monthLedgerSummary,
    directivesSummary,
    apiKeys,
  } = params;

  const monthLabel = formatSimMonthYear(year, month);
  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    cashBalanceUsd,
    { year, month, day: 30 },
  );

  const divisionsInput = divisions
    .map(
      (d) =>
        `- divisionId: "${d.id}" | Nome: ${d.name} | CEO: ${d.ceoName} | Sede: ${d.headquarters} | Market Cap da Divisão: ${formatUsdCompact(d.totalMarketCapUsd)} | Empresas: ${d.assetNames.join(", ")}`,
    )
    .join("\n");

  const systemPrompt = [
    `Você é o Auditor-Chefe e CFO Global da ${core.groupName} preparando o FECHAMENTO MENSAL E FOLHA SALARIAL REAL de ${monthLabel}.`,
    "Analise CADA UMA das divisões fornecidas com realismo financeiro (números coerentes com o porte real das empresas dentro de cada divisão — ex: Netflix/Instagram/WhatsApp faturam bilhões por mês e têm milhares de funcionários; times de NBA/NFL/Premier League têm folha alta de atletas; Space Esports/Moda/Bebidas/Chocolates têm receitas e folhas proporcionais ao seu tamanho).",
    "Considere TUDO o que aconteceu neste mês (eventos, crises, reputação, gastos extras do CEO e caixa atual): se uma divisão teve crise ou má gestão, ela pode ficar ABAIXO DA META e até dar PREJUÍZO no mês! Se foi bem gerenciada, bate a meta e gera lucro gordo.",
    "Para CADA divisão da lista recebida (use exatamente o mesmo 'divisionId' de todas elas!), retorne: divisionId, employeesCount (número realista de funcionários), ceoSalaryUsd (salário mensal do CEO da divisão em USD), staffPayrollUsd (folha salarial mensal total dos funcionários/atletas em USD), monthlyRevenueUsd (receita bruta do mês em USD), operatingExpensesUsd (custos operacionais fora salários em USD), monthlyTargetUsd (meta de lucro/receita do mês em USD), targetMet (boolean), performanceNote (1 a 2 frases em português explicando o resultado real deste mês).",
    "Retorne também 'executiveVerdict': parecer direto de 2 a 3 frases em português sobre a saúde financeira da Space Group neste fechamento.",
    'Responda ESTRITAMENTE em JSON válido: { "executiveVerdict": string, "divisions": [...] }.',
  ].join("\n");

  const userPrompt = [
    `FECHAMENTO DO MÊS: ${monthLabel}`,
    portfolioText,
    "",
    "DIVISÕES PARA AUDITAR (retorne TODAS usando o divisionId exato):",
    divisionsInput,
    "",
    "EVENTOS QUE ACONTECERAM NESTE MÊS:",
    monthEventsSummary.slice(0, 12).join("\n") || "- Operação regular ao longo do mês.",
    "",
    `EXTRATO DE MOVIMENTAÇÕES EXTRAS NO MÊS (Saldo líquido extra: ${formatUsdCompact(monthLedgerNetUsd)}):`,
    monthLedgerSummary.slice(0, 12).join("\n") || "- Sem lançamentos extras.",
    ...(directivesSummary
      ? [
          "",
          "DIRETRIZES, CONTRATOS E MEMÓRIA ATIVOS (comente no parecer; os modificadores % das diretrizes serão aplicados matematicamente pelo sistema em cima da base normal):",
          directivesSummary,
        ]
      : []),
    "",
    "Gere o fechamento mensal completo e realista em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.4,
    thinkingLevel: "minimal",
    maxOutputTokens: 6144,
    apiKeys,
  });

  if (!aiRes) {
    return {
      report: null,
      error:
        "Não foi possível gerar o fechamento mensal pela IA. Verifique suas chaves em 'Chaves IA' e tente novamente.",
    };
  }

  try {
    const parsed = MonthlyClosingAiSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (!parsed.success) {
      console.error("[ai-simulation] Invalid monthly closing JSON:", parsed.error.flatten());
      return {
        report: null,
        error:
          "Formato inesperado da IA ao auditar o fechamento mensal. Clique para tentar de novo.",
      };
    }

    const norm = (s: string) => s.trim().toLowerCase();
    const aiById = new Map(parsed.data.divisions.map((d) => [norm(d.divisionId), d]));
    const divisionReports: DivisionMonthlyReport[] = [];

    for (const div of divisions) {
      const item =
        aiById.get(norm(div.id)) ??
        aiById.get(norm(div.name)) ??
        parsed.data.divisions.find(
          (d) =>
            norm(d.divisionId).includes(norm(div.id)) ||
            norm(div.name).includes(norm(d.divisionId)),
        );
      if (!item) continue;
      const ceoSalaryUsd = Math.round(item.ceoSalaryUsd);
      const staffPayrollUsd = Math.round(item.staffPayrollUsd);
      const totalPayrollUsd = ceoSalaryUsd + staffPayrollUsd;
      const monthlyRevenueUsd = Math.round(item.monthlyRevenueUsd);
      const operatingExpensesUsd = Math.round(item.operatingExpensesUsd);
      const netProfitUsd = monthlyRevenueUsd - operatingExpensesUsd - totalPayrollUsd;

      divisionReports.push({
        divisionId: div.id,
        divisionName: div.name,
        ceoName: div.ceoName,
        headquarters: div.headquarters,
        employeesCount: item.employeesCount,
        ceoSalaryUsd,
        staffPayrollUsd,
        totalPayrollUsd,
        monthlyRevenueUsd,
        operatingExpensesUsd,
        netProfitUsd,
        monthlyTargetUsd: Math.round(item.monthlyTargetUsd),
        targetMet: item.targetMet,
        performanceNote: item.performanceNote,
      });
    }

    if (divisionReports.length === 0) {
      return {
        report: null,
        error: "Nenhuma divisão retornada na auditoria mensal. Tente gerar novamente.",
      };
    }

    const totalEmployees = divisionReports.reduce((s, d) => s + d.employeesCount, 0);
    const totalRevenueUsd = divisionReports.reduce((s, d) => s + d.monthlyRevenueUsd, 0);
    const totalOperatingExpensesUsd = divisionReports.reduce(
      (s, d) => s + d.operatingExpensesUsd,
      0,
    );
    const totalPayrollUsd = divisionReports.reduce((s, d) => s + d.totalPayrollUsd, 0);
    const netResultUsd = totalRevenueUsd - totalOperatingExpensesUsd - totalPayrollUsd;

    return {
      report: {
        id: `close-${year}-${String(month).padStart(2, "0")}-${Date.now()}`,
        year,
        month,
        monthLabel,
        generatedAt: new Date().toISOString(),
        divisions: divisionReports,
        totalEmployees,
        totalRevenueUsd,
        totalOperatingExpensesUsd,
        totalPayrollUsd,
        extraMonthEventsNetUsd: Math.round(monthLedgerNetUsd),
        netResultUsd,
        executiveVerdict: parsed.data.executiveVerdict,
        aiMeta: aiRes.meta,
      },
      error: null,
    };
  } catch (err) {
    console.error("[ai-simulation] Failed to parse monthly closing:", err);
    return {
      report: null,
      error: "Erro ao processar relatório mensal da IA.",
    };
  }
}

export type DivisionAuditInput = Pick<
  SpaceDivisionSummary,
  "id" | "name" | "ceoName" | "headquarters" | "totalMarketCapUsd"
> & { assetNames: string[] };
