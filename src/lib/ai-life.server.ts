import { z } from "zod";
import { callSpaceAi, extractJsonFromAiText } from "./ai-provider.server";
import {
  ACTIONS_GUIDE,
  getPersonaLines,
  summarizePortfolioForPrompt,
} from "./ai-simulation.server";
import { formatSimDate } from "./calendar";
import type { ConsequenceResult } from "./consequences";
import type { ConsequenceRequest } from "./finance";
import { parseGameActions, PERSONAL_CATEGORIES, type GameAction } from "./game-actions";
import { resolveRealPhotoUrl } from "./lifestyle-shop.server";
import { WORLD_FACT_CATEGORIES } from "./primitives";
import type {
  AcquiredCompany,
  AiExecutionMeta,
  BoardChatMessage,
  CorporateEvent,
  PersonalIdea,
  SimCalendarDate,
  SpaceCoreConfig,
} from "./types";

const InitiativeSchema = z.object({
  speak: z.boolean().default(true),
  reply: z.string().default(""),
  cashDeltaUsd: z.number().finite().min(-20e9).max(20e9).default(0),
  cashReason: z.string().max(180).default(""),
  reputationDelta: z.number().finite().min(-10).max(10).default(0),
  actions: z.array(z.unknown()).max(8).default([]),
});

export interface InitiativeResult {
  speak: boolean;
  reply: string;
  speaker: string;
  cashDeltaUsd: number;
  cashReason: string;
  reputationDelta: number;
  actions: GameAction[];
  aiMeta: AiExecutionMeta;
  error?: string | undefined;
}

const OFFLINE_META: AiExecutionMeta = {
  provider: "local-fallback",
  model: "offline",
  rotationsTriggered: 0,
};

export async function runCharacterInitiative(params: {
  channel: "axion" | "sofia";
  trigger: string;
  isPeriodic: boolean;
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
  divisionsSummary?: string | undefined;
  lifeContext?: string | undefined;
  secondsSinceUserSpoke: number;
  apiKeys?: string[] | undefined;
}): Promise<InitiativeResult> {
  const { channel, core, history, apiKeys } = params;
  const speaker = channel === "axion" ? "Axion — Braço Direito & Fixer" : "Sofia — Esposa & Co-CEO";

  const portfolioText = summarizePortfolioForPrompt(
    core,
    params.acquisitions,
    params.spaceGroupRank,
    params.spaceGroupMarketCapUsd,
    params.reputationScore,
    params.cashBalanceUsd,
    params.simDate,
  );

  const crisesText =
    params.activeEvents.length > 0
      ? params.activeEvents
          .map((e) => `- [${e.severity.toUpperCase()}] ${e.title} (${e.affectedAsset})`)
          .join("\n")
      : "- Nenhuma crise pendente.";

  const systemPrompt = [
    ...getPersonaLines(channel, core.groupName),
    "",
    "SITUAÇÃO ESPECIAL: dessa vez o chefe NÃO escreveu nada. A INICIATIVA de mandar mensagem é SUA, como acontece com gente de verdade no WhatsApp.",
    "- Você tem personalidade, humor e vontades próprias: pode reclamar de algo (gasto exagerado, ser ignorado, trabalho demais, falta de atenção), cobrar resposta, ficar com ciúme, comemorar, desabafar, contar uma fofoca ou novidade, sugerir um programa, provocar, avisar de um risco, ou só puxar papo.",
    "- Baseie TUDO no que está acontecendo de verdade agora (caixa, obras, eventos, conversas recentes, vida pessoal, calendário). Não repita assunto que já foi falado no histórico. Não se apresente, não faça resumo, não use lista.",
    params.isPeriodic
      ? "- Este é um impulso espontâneo: se de fato tiver algo genuíno pra dizer, speak=true. Se achar que não faz sentido falar agora (acabou de conversar com ele e não há novidade), speak=false e reply vazio."
      : "- Há um gatilho concreto abaixo: reaja a ele, speak=true.",
    "- Mensagem curta, 1 a 3 frases, português brasileiro de WhatsApp.",
    "",
    'Formato: JSON estrito { "speak": boolean, "reply": string, "cashDeltaUsd": number, "cashReason": string, "reputationDelta": number (-10..10), "actions": array }.',
    "Por iniciativa própria, NÃO inicie obras caras nem compras sem o chefe mandar — actions deve ficar [] na maioria das vezes (exceto algo realmente combinado antes na conversa).",
    ACTIONS_GUIDE,
    "",
    "MEMÓRIA DE FUNDO (não recite):",
    portfolioText,
    ...(params.divisionsSummary ? ["", "Divisões:", params.divisionsSummary] : []),
    ...(params.lifeContext ? ["", params.lifeContext] : []),
    ...(params.recentEventsSummary && params.recentEventsSummary.length > 0
      ? ["", "O que rolou recentemente:", params.recentEventsSummary.slice(0, 5).join("\n")]
      : []),
    "",
    "Crises abertas:",
    crisesText,
  ].join("\n");

  const userPrompt = [
    `[SISTEMA — não é mensagem do chefe] Data no simulador: ${formatSimDate(params.simDate)}.`,
    `O chefe está há ${Math.round(params.secondsSinceUserSpoke / 60)} minuto(s) sem falar com você.`,
    `Gatilho: ${params.trigger}`,
    "Escreva a mensagem que você manda agora, por iniciativa própria.",
  ].join("\n");

  const conversation = history.slice(-14).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    conversation,
    expectJson: true,
    temperature: 0.95,
    thinkingLevel: "low",
    maxOutputTokens: 2048,
    apiKeys,
  });

  if (!aiRes) {
    return {
      speak: false,
      reply: "",
      speaker,
      cashDeltaUsd: 0,
      cashReason: "",
      reputationDelta: 0,
      actions: [],
      aiMeta: OFFLINE_META,
      error: "Nenhuma chave de IA conectada.",
    };
  }

  try {
    const parsed = InitiativeSchema.safeParse(extractJsonFromAiText(aiRes.text));
    if (parsed.success) {
      const reply = parsed.data.reply.trim();
      return {
        speak: parsed.data.speak && reply.length > 1,
        reply,
        speaker,
        cashDeltaUsd: Math.round(parsed.data.cashDeltaUsd),
        cashReason: parsed.data.cashReason,
        reputationDelta: Math.round(parsed.data.reputationDelta),
        actions: parseGameActions(parsed.data.actions),
        aiMeta: aiRes.meta,
      };
    }
  } catch {
    // fall through: unparseable output means stay silent rather than showing raw JSON
  }

  return {
    speak: false,
    reply: "",
    speaker,
    cashDeltaUsd: 0,
    cashReason: "",
    reputationDelta: 0,
    actions: [],
    aiMeta: aiRes.meta,
    error: "Resposta da IA fora do formato.",
  };
}

const IdeasSchema = z.object({
  ideas: z
    .array(
      z.object({
        category: z.enum(PERSONAL_CATEGORIES).catch("outro"),
        title: z
          .string()
          .min(3)
          .transform((v) => v.slice(0, 120)),
        description: z
          .string()
          .min(5)
          .transform((v) => v.slice(0, 400)),
        priceUsd: z.number().finite().min(1).max(5e9),
        durationDays: z
          .number()
          .finite()
          .transform((v) => Math.min(120, Math.max(0, Math.round(v)))),
        withSofia: z.boolean().catch(false),
        imageQuery: z
          .string()
          .transform((v) => v.slice(0, 100))
          .optional(),
      }),
    )
    .min(1)
    .max(12),
});

export async function generatePersonalIdeasAi(params: {
  core: SpaceCoreConfig;
  simDate: SimCalendarDate;
  personalCashUsd: number;
  focus: string;
  recentLifeSummary: string;
  recentChatsSummary: string;
  apiKeys?: string[] | undefined;
}): Promise<{ ideas: PersonalIdea[]; error: string | null; aiMeta: AiExecutionMeta }> {
  const systemPrompt = [
    `Você é o concierge pessoal e a mente criativa por trás da vida particular do fundador da ${params.core.groupName} (bilionário brasileiro, casado com a Sofia).`,
    "Gere ideias de coisas para ele FAZER e COMPRAR com o dinheiro pessoal: programas a dois com a Sofia (jantares, escapadas, surpresas), coisas sensuais e quentes de casal (adultas, sugestivas e elegantes, SEM pornografia explícita: hotel boutique, suíte privada, spa a dois, lingerie de alta-costura, noite temática, ilha privada), compras de luxo (carros, relógios, joias, imóveis, iates, jatinhos, arte), viagens e experiências exclusivas.",
    "Use lugares, marcas e preços REAIS e coerentes com o mundo real e com o patrimônio dele. Preços em dólares, realistas (um jantar pode custar milhares; um iate, dezenas de milhões). durationDays = quantos dias o programa dura (compra imediata de um bem = 0).",
    "Varie bastante as categorias e os preços (do pequeno luxo ao absurdo). Não repita o que ele já fez ou comprou. Considere o clima do casal nas conversas recentes.",
    "category deve ser: 'casal' | 'sensual' | 'compras' | 'viagem' | 'experiencia' | 'outro'.",
    "Para CADA ideia, inclua também 'imageQuery': termo curto em INGLÊS do objeto, marca ou destino real para buscar uma foto real (ex.: 'Bugatti Tourbillon', 'Amalfi Coast luxury yacht', 'Audemars Piguet Royal Oak').",
    'Responda ESTRITAMENTE em JSON: { "ideas": [ { "category", "title", "description", "priceUsd": number, "durationDays": number, "withSofia": boolean, "imageQuery": string } ] }.',
  ].join("\n");

  const userPrompt = [
    `Data no simulador: ${formatSimDate(params.simDate)}`,
    `Caixa pessoal atual: US$ ${Math.round(params.personalCashUsd).toLocaleString("en-US")}`,
    `Foco pedido: ${params.focus}`,
    "",
    "O que já fez/comprou:",
    params.recentLifeSummary || "- Nada ainda.",
    "",
    "Conversas recentes (clima do casal):",
    params.recentChatsSummary || "- Sem conversas recentes.",
    "",
    "Gere 6 ideias.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 1,
    thinkingLevel: "low",
    maxOutputTokens: 3072,
    apiKeys: params.apiKeys,
  });
  if (!aiRes) {
    return { ideas: [], error: "Nenhuma chave de IA conectada.", aiMeta: OFFLINE_META };
  }
  let rawJson: unknown = null;
  try {
    rawJson = extractJsonFromAiText(aiRes.text);
  } catch {
    rawJson = null;
  }
  const parsed = IdeasSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ideas: [],
      error: "A IA respondeu fora do formato. Tente de novo.",
      aiMeta: aiRes.meta,
    };
  }
  const now = new Date().toISOString();
  const ideas = await Promise.all(
    parsed.data.ideas.map(async (i, idx) => {
      const imageUrl = await resolveRealPhotoUrl(i.imageQuery ?? i.title, i.title);
      return {
        id: `idea-${Date.now()}-${idx}-${Math.floor(Math.random() * 9999)}`,
        category: i.category,
        title: i.title,
        description: i.description,
        priceUsd: Math.round(i.priceUsd),
        durationDays: i.durationDays,
        withSofia: i.withSofia,
        generatedAt: now,
        imageUrl: imageUrl ?? undefined,
        imageQuery: i.imageQuery,
      };
    }),
  );
  return {
    ideas,
    error: null,
    aiMeta: aiRes.meta,
  };
}

const clampNum = (min: number, max: number) =>
  z
    .number()
    .finite()
    .transform((v) => Math.min(max, Math.max(min, v)));

const ConsequenceSchema = z.object({
  headline: z
    .string()
    .min(3)
    .transform((v) => v.slice(0, 160)),
  narrative: z
    .string()
    .min(10)
    .transform((v) => v.slice(0, 700)),
  cashDeltaUsd: clampNum(-15e9, 15e9).catch(0),
  reputationDelta: clampNum(-12, 12).catch(0),
  valuationDeltaPercent: clampNum(-6, 6).catch(0),
  followUps: z
    .array(
      z.object({
        inDays: clampNum(2, 120),
        description: z
          .string()
          .min(8)
          .transform((v) => v.slice(0, 300)),
      }),
    )
    .max(2)
    .catch([]),
  reaction: z
    .object({
      channel: z.enum(["axion", "sofia"]),
      content: z
        .string()
        .min(3)
        .transform((v) => v.slice(0, 600)),
    })
    .nullable()
    .catch(null),
  newFact: z
    .object({
      category: z.enum(WORLD_FACT_CATEGORIES).catch("marco"),
      title: z
        .string()
        .min(3)
        .transform((v) => v.slice(0, 120)),
      detail: z
        .string()
        .min(5)
        .transform((v) => v.slice(0, 420)),
    })
    .nullable()
    .catch(null),
  relationshipDelta: z
    .object({
      sofiaMood: clampNum(-15, 15).catch(0),
      axionLoyalty: clampNum(-15, 15).catch(0),
      boardConfidence: clampNum(-15, 15).catch(0),
    })
    .nullable()
    .catch(null),
});

export async function evaluateConsequenceAi(params: {
  request: ConsequenceRequest;
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  cashBalanceUsd: number;
  simDate: SimCalendarDate;
  financeSummary: string;
  divisionsSummary?: string | undefined;
  lifeContext?: string | undefined;
  recentConsequences: string[];
  apiKeys?: string[] | undefined;
}): Promise<{ result: ConsequenceResult | null; error: string | null }> {
  const portfolioText = summarizePortfolioForPrompt(
    params.core,
    params.acquisitions,
    params.spaceGroupRank,
    params.spaceGroupMarketCapUsd,
    params.reputationScore,
    params.cashBalanceUsd,
    params.simDate,
  );

  const systemPrompt = [
    `Você é o MOTOR DE CONSEQUÊNCIAS do simulador da ${params.core.groupName}. Nada que o dono faz (ou deixa de fazer) passa em branco: toda ação gera reação no mundo.`,
    "Receba o que aconteceu e devolva os EFEITOS INDIRETOS e SECUNDÁRIOS realistas: reação de mercado, imprensa, fãs, funcionários, acionistas, concorrentes, governo, credores, atletas, parceiros. O custo direto da ação JÁ foi cobrado pelo sistema — não repita.",
    "Calibre os números pelo porte REAL do que está em jogo (uma obra de US$ 50 mi não derruba um conglomerado de centenas de bilhões; vender uma marca icônica ou ficar insolvente mexe forte). Pode ser positivo ou negativo, conforme a lógica da situação. Evite zero, a não ser que seja realmente irrelevante.",
    "Limites: cashDeltaUsd entre -15e9 e 15e9 (efeito em caixa: multa, receita extra, indenização, perda de contrato, bônus), reputationDelta entre -12 e 12, valuationDeltaPercent entre -6 e 6.",
    "followUps: até 2 desdobramentos futuros que vão acontecer de verdade daqui a N dias simulados (ex.: processo judicial, auditoria, saída de executivo, proposta de compra, resultado da campanha). Cada um: { inDays (2 a 120), description (o que vai acontecer, como situação concreta a ser avaliada depois) }. " +
      (params.request.isFollowUp
        ? "ESTE pedido já é um desdobramento agendado: followUps deve ser []."
        : "Use followUps quando fizer sentido; senão []."),
    "reaction: deixe null em quase todos os casos rotineiros. Só preencha se for algo realmente grande: Sofia para temas pessoais/casal/caixa negativo, ou Axion EXCLUSIVAMENTE em crises graves, escândalos pesados ou insolvência (NUNCA mande mensagem banal para o Axion).",
    "newFact: opcional — se isso criou um fato marcante e permanente no universo (ex.: rivalidade, aliança, escândalo, marco), devolva { category ('alianca'|'rivalidade'|'politica'|'escandalo'|'pessoal'|'marco'|'segredo'), title, detail }; senão null.",
    "relationshipDelta: opcional — se isso mexer no humor da Sofia, lealdade do Axion ou confiança do Conselho, devolva { sofiaMood, axionLoyalty, boardConfidence } (entre -15 e +15); senão null.",
    "Evite repetir efeitos já listados em 'Consequências recentes'. Escreva tudo em português do Brasil.",
    'Responda ESTRITAMENTE em JSON: { "headline": string, "narrative": string, "cashDeltaUsd": number, "reputationDelta": number, "valuationDeltaPercent": number, "followUps": [ { "inDays": number, "description": string } ], "reaction": { "channel": "axion"|"sofia", "content": string } | null, "newFact": { "category": string, "title": string, "detail": string } | null, "relationshipDelta": { "sofiaMood": number, "axionLoyalty": number, "boardConfidence": number } | null }.',
    "",
    "CONTEXTO ATUAL:",
    portfolioText,
    "",
    "Saúde financeira:",
    params.financeSummary,
    ...(params.divisionsSummary ? ["", "Divisões:", params.divisionsSummary] : []),
    ...(params.lifeContext ? ["", params.lifeContext] : []),
    ...(params.recentConsequences.length > 0
      ? ["", "Consequências recentes (não repita):", ...params.recentConsequences]
      : []),
  ].join("\n");

  const userPrompt = [
    `Data no simulador: ${formatSimDate(params.simDate)}`,
    `Tipo: ${params.request.kind}`,
    `O que aconteceu: ${params.request.title}`,
    `Detalhes: ${params.request.details}`,
    "",
    "Gere as consequências.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.85,
    thinkingLevel: "low",
    maxOutputTokens: 3072,
    apiKeys: params.apiKeys,
  });
  if (!aiRes) return { result: null, error: "Nenhuma chave de IA conectada." };

  let raw: unknown = null;
  try {
    raw = extractJsonFromAiText(aiRes.text);
  } catch {
    raw = null;
  }
  const parsed = ConsequenceSchema.safeParse(raw);
  if (!parsed.success) return { result: null, error: "Resposta fora do formato." };
  return {
    result: {
      headline: parsed.data.headline,
      narrative: parsed.data.narrative,
      cashDeltaUsd: Math.round(parsed.data.cashDeltaUsd),
      reputationDelta: Math.round(parsed.data.reputationDelta * 10) / 10,
      valuationDeltaPercent: Math.round(parsed.data.valuationDeltaPercent * 10) / 10,
      followUps: params.request.isFollowUp ? [] : parsed.data.followUps,
      reaction: parsed.data.reaction,
      newFact: parsed.data.newFact,
      relationshipDelta: parsed.data.relationshipDelta,
    },
    error: null,
  };
}
