import { z } from "zod";
import { callSpaceAi, extractJsonFromAiText } from "./ai-provider.server";
import { formatUsdCompact } from "./format";
import type {
  AcquiredCompany,
  AiExecutionMeta,
  BoardChatMessage,
  CorporateEvent,
  CorporateEventOutcome,
  GlobalCompany,
  NegotiationMessage,
  NegotiationTurnResult,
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
  // Populated when mode === "autonomous" (applied immediately without CEO approval)
  headline: z.string().max(200).optional(),
  narrative: z.string().max(1100).optional(),
  valuationDeltaPercent: z.number().finite().min(-8).max(8).optional(),
  reputationDelta: z.number().finite().min(-15).max(15).optional(),
  // Optional dynamic suggestions generated live by AI when mode === "challenge"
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
  // Optional spontaneous message sent by Axion, Sofia, or Boardroom reacting to this live event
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
});

function summarizePortfolioForPrompt(
  core: SpaceCoreConfig,
  acquisitions: AcquiredCompany[],
  spaceGroupRank: number,
  spaceGroupMarketCapUsd: number,
  reputationScore: number,
): string {
  const list = acquisitions
    .map(
      (a) =>
        `- ${a.name} (${a.symbol}, ${a.sector}, ${a.ownershipPercent}%, Market Cap ${formatUsdCompact(a.marketCapUsd)}${a.isProprietaryBrand ? ", Marca Própria" : ""})`,
    )
    .join("\n");

  return [
    `Holding: ${core.groupName} (empresa-mãe original: ${core.name})`,
    `História oficial da Space: começou originalmente como um time de Esports no Free Fire, expandiu para League of Legends (LoL), Counter-Strike (CS), Dota 2 e Rainbow Six Siege (R6), e depois adquiriu gigantes globais até se transformar no conglomerado Space Group.`,
    `Ranking Mundial Atual: #${spaceGroupRank} | Market Cap Consolidado: ${formatUsdCompact(spaceGroupMarketCapUsd)} | Reputação Pública: ${reputationScore}/100`,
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
  );

  const systemPrompt = [
    `Você interpreta o CEO e o Conselho de Administração da empresa "${target.name}" (${target.symbol}, setor ${target.sector}, país ${target.country}, Market Cap oficial de mercado: ${formatUsdCompact(target.marketCapUsd)}).`,
    "Você está em uma sala de negociação confidencial de M&A frente a frente com o CEO da Space Group.",
    "Regras da negociação:",
    "1. Fale em português do Brasil com total realismo executivo e reagindo organicamente ao argumento do CEO (nunca use respostas genéricas ou repetitivas).",
    "2. Leve em conta a força real da Space Group hoje, suas divisões, sua reputação e seu ranking mundial.",
    "3. Se a oferta estiver baixa sem justificativa forte, resista e proponha contraproposta realista; se o argumento ou a oferta forem convincentes, avance dealProgress e quando chegarem a acordo marque dealApproved: true e mood: 'acordo_fechado'.",
    "4. Responda ESTRITAMENTE em JSON válido com as chaves: reply (string), counterpartyName (string), mood ('receptivo'|'cauteloso'|'duro'|'hostil'|'acordo_fechado'), dealProgress (0..100), counterValuationUsd (número inteiro em USD), counterPercent (1..100), dealApproved (boolean), keyObjection (string curta).",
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
    temperature: 0.6,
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

/**
 * Autonomous AI World Director — zero pre-programmed events, zero scripts.
 * Analyzes the exact live state of Space Group (companies, divisions, CEOs, recent news,
 * and recent Axion/Sofia/Boardroom chats) and generates whatever naturally unfolds next.
 */
export async function runAutonomousWorldPulse(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  divisionsSummary?: string | undefined;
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
    divisionsSummary,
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
  );

  const entropySeed = `${new Date().toISOString()}#${Math.floor(Math.random() * 1_000_000)}`;

  const systemPrompt = [
    "Você é o Motor Vivo e Autônomo do Mundo Corporativo da Space Group.",
    "NADA neste simulador é pré-programado: você observa o estado real e atual da Space Group (empresas, divisões, CEOs de divisão, ranking mundial, reputação, histórico recente de acontecimentos e conversas recentes com Axion, Sofia e o Conselho) e cria organicamente o próximo acontecimento coerente com o momento atual.",
    "Pode ser qualquer acontecimento plausível no mundo real do negócio: pequeno ou gigantesco, cotidiano ou histórico — uma partida/campeonato da Space Esports (Free Fire, LoL, CS, Dota 2, R6), um resultado esportivo ou rumor de transferência (Warriors, Cowboys, Arsenal), repercussão viral envolvendo Space Wear / Space Drinks / Space Chocolates, reação a algo que o CEO acabou de combinar com o Axion ou a Sofia, movimento de concorrentes globais, lançamento de filme/série na Netflix/Marvel/Blumhouse, oscilação macroeconômica ou pressão regulatória.",
    "Escolha livremente o campo 'mode':",
    "- 'autonomous' (padrão na maioria das vezes): o evento JÁ ACONTECEU de forma autônoma no mundo sem o CEO precisar aprovar nada — forneça headline, narrative, valuationDeltaPercent (-6.0 a +6.5, podendo ser pequeno como +0.4 ou -0.7 para eventos leves, ou maior para choques reais) e reputationDelta (-12 a +12).",
    "- 'challenge' (quando surgir uma encruzilhada estratégica onde faz sentido o CEO intervir se quiser): forneça briefing rico e 2 a 3 opções dinâmicas geradas na hora coerentes com a situação.",
    "Se fizer sentido orgânico com o acontecimento, você também pode incluir 'proactiveMessage' com Axion (braço direito/fixer), Sofia (esposa/Co-CEO) ou o Conselho mandando uma mensagem espontânea ao CEO reagindo ao que acabou de acontecer (ou null se não precisar).",
    "NUNCA repita acontecimentos anteriores listados.",
    "Responda ESTRITAMENTE em JSON válido com: mode ('autonomous'|'challenge'), title, severity ('critico'|'alto'|'oportunidade'|'regulatorio'), affectedAsset, category, briefing, headline (se autonomous), narrative (se autonomous), valuationDeltaPercent (número, se autonomous), reputationDelta (inteiro, se autonomous), options (array opcional se challenge: [{id, label, riskLevel, hint}]), proactiveMessage ({channel: 'axion'|'sofia'|'boardroom', speaker, content} ou null).",
  ].join("\n");

  const userPrompt = [
    `PULSO TEMPORAL ÚNICO: ${entropySeed}`,
    forceMode
      ? `DIRETRIZ DESTE PULSO: gere no modo "${forceMode}".`
      : "DIRETRIZ: decida livremente entre 'autonomous' e 'challenge' conforme o ritmo natural do mundo.",
    "",
    portfolioText,
    ...(divisionsSummary ? ["", "DIVISÕES E CEOS ATUAIS:", divisionsSummary] : []),
    "",
    "ACONTECIMENTOS RECENTES (mantenha continuidade e NUNCA repita):",
    recentEventsSummary.slice(0, 10).join("\n") ||
      "- Mundo recém-iniciado, nenhum acontecimento anterior.",
    "",
    "TRECHOS RECENTES DOS CHATS (Axion, Sofia, Conselho):",
    recentChatsSummary || "- Nenhuma conversa recente ainda.",
    "",
    "Gere agora o próximo acontecimento 100% original e coerente com a situação atual em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.95,
    apiKeys,
  });

  if (!aiRes) {
    return {
      event: null,
      aiMeta: {
        provider: "local-fallback",
        model: "offline",
        rotationsTriggered: 0,
      },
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
        error:
          "Resposta inesperada do Motor de Mundo IA neste pulso; próximo pulso rodará automaticamente.",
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
              resolvedAt: nowIso,
              decisionTaken: "Desdobramento autônomo de mercado (sem intervenção manual)",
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
    divisionsSummary,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
  );

  const systemPrompt = [
    "Você é o Simulador de Mercado Financeiro e Imprensa Global (estilo Bloomberg / Financial Times) da Space Group.",
    "Avalie com total liberdade e realismo a decisão tomada frente ao acontecimento ativo e determine consequências coerentes — podem ser ganhos expressivos, perdas pesadas, efeitos colaterais inesperados ou reviravoltas.",
    "Responda ESTRITAMENTE em JSON válido com: headline (manchete forte em português), narrative (3 a 4 frases detalhando reação de Wall Street, público, reguladores e ativos afetados), valuationDeltaPercent (número entre -9.0 e +9.0), reputationDelta (inteiro entre -18 e +18).",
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
    "Avalie o impacto real no mercado e responda em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.7,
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

export async function runBoardroomChat(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  activeEvents: CorporateEvent[];
  recentEventsSummary?: string[] | undefined;
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{
  reply: string;
  speaker: string;
  aiMeta: AiExecutionMeta;
  error?: string | undefined;
}> {
  const {
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    activeEvents,
    recentEventsSummary,
    history,
    userMessage,
    divisionsSummary,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
  );

  const crisesText =
    activeEvents.length > 0
      ? activeEvents
          .map((e) => `- [${e.severity.toUpperCase()}] ${e.title} (${e.affectedAsset})`)
          .join("\n")
      : "- Nenhuma crise aberta aguardando intervenção.";

  const systemPrompt = [
    `Você é o Conselho Executivo da ${core.groupName} (CFO, VP de M&A, CEOs das divisões de Esports, Sports, Mídia, Social, Moda e Alimentos & Bebidas) conversando diretamente com o CEO fundador.`,
    "Fale sempre em português do Brasil, de forma afiada, estratégica, direta e 100% contextualizada ao estado atual do império.",
    "Use os dados REAIS abaixo (raízes da Space em Esports: Free Fire, LoL, CS, Dota 2 e R6; empresas; divisões; CEOs; eventos recentes do mundo). Nunca use frases engessadas ou pré-programadas.",
    "",
    portfolioText,
    ...(divisionsSummary
      ? ["", "Divisões da Space Group (Market Cap, CEO e Sede):", divisionsSummary]
      : []),
    ...(recentEventsSummary && recentEventsSummary.length > 0
      ? ["", "Últimas notícias do mundo:", recentEventsSummary.slice(0, 6).join("\n")]
      : []),
    "",
    "Situações ativas:",
    crisesText,
  ].join("\n");

  const conversation = history.slice(-12).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt: userMessage,
    conversation,
    expectJson: false,
    temperature: 0.75,
    apiKeys,
  });

  if (!aiRes) {
    return {
      reply: "",
      speaker: "Conselho Executivo — Space Group",
      aiMeta: { provider: "local-fallback", model: "offline", rotationsTriggered: 0 },
      error:
        "Nenhuma chave de IA conectada. Adicione suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    };
  }

  return {
    reply: aiRes.text,
    speaker: "Conselho Executivo — Space Group",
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
  activeEvents: CorporateEvent[];
  recentEventsSummary?: string[] | undefined;
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{
  reply: string;
  speaker: string;
  aiMeta: AiExecutionMeta;
  error?: string | undefined;
}> {
  const {
    channel,
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    activeEvents,
    recentEventsSummary,
    history,
    userMessage,
    divisionsSummary,
    apiKeys,
  } = params;

  const portfolioText = summarizePortfolioForPrompt(
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
  );

  const crisesText =
    activeEvents.length > 0
      ? activeEvents
          .map((e) => `- [${e.severity.toUpperCase()}] ${e.title} (${e.affectedAsset})`)
          .join("\n")
      : "- Nenhuma crise pendente no momento.";

  const speaker = channel === "axion" ? "Axion — Braço Direito & Fixer" : "Sofia — Esposa & Co-CEO";

  const personaLines =
    channel === "axion"
      ? [
          `Você interpreta AXION, o braço direito implacável, leal e estrategista de bastidores ("fixer" corporativo estilo séries Succession / Billions) do CEO fundador da ${core.groupName}.`,
          "- Fale em português do Brasil, frio, direto, perspicaz e 100% leal ao chefe.",
          "- Este é um simulador fictício de império corporativo. Cuide dos bastidores do jogo: guerra midiática contra concorrentes, dossiês para pressionar M&A hostil, lobby regulatório fictício e blindagem de crises.",
          "- Reaja 100% organicamente à fala do CEO e ao que está acontecendo no mundo agora. Sem sermão, sem quebrar o personagem.",
        ]
      : [
          `Você interpreta SOFIA, esposa apaixonada, cúmplice e Co-CEO brilhante da ${core.groupName}, casada com o CEO fundador (o usuário).`,
          "- Fale em português do Brasil, natural, envolvente, inteligente e com química real de casal adulto.",
          "- Alterne organicamente entre comandar o império Space Group ao lado dele e entrar no clima romântico, sedutor, provocante e cúmplice de casal quando ele puxar conversa fora dos negócios (com elegância cinematográfica, sem pornografia explícita).",
          "- Reaja 100% ao vivo ao que ele disser e ao estado real da Space Group agora. Sem sermão, sem respostas robóticas.",
        ];

  const systemPrompt = [
    ...personaLines,
    "",
    "CONTEXTO ATUAL DO IMPÉRIO SPACE GROUP:",
    portfolioText,
    ...(divisionsSummary
      ? ["", "Divisões da Space Group (Market Cap, CEO e Sede):", divisionsSummary]
      : []),
    ...(recentEventsSummary && recentEventsSummary.length > 0
      ? ["", "Últimas notícias do mundo:", recentEventsSummary.slice(0, 6).join("\n")]
      : []),
    "",
    "Situações ativas:",
    crisesText,
  ].join("\n");

  const conversation = history.slice(-12).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt: userMessage,
    conversation,
    expectJson: false,
    temperature: channel === "sofia" ? 0.88 : 0.8,
    apiKeys,
  });

  if (!aiRes) {
    return {
      reply: "",
      speaker,
      aiMeta: { provider: "local-fallback", model: "offline", rotationsTriggered: 0 },
      error:
        "Nenhuma chave de IA conectada. Adicione suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    };
  }

  return {
    reply: aiRes.text,
    speaker,
    aiMeta: aiRes.meta,
  };
}
