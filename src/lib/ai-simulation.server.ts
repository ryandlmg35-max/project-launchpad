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
} from "./types";

const NegotiationResponseSchema = z.object({
  reply: z.string().min(10).max(1200),
  counterpartyName: z.string().min(2).max(100),
  mood: z.enum(["receptivo", "cauteloso", "duro", "hostil", "acordo_fechado"]),
  dealProgress: z.number().finite().min(0).max(100),
  counterValuationUsd: z.number().finite().positive().max(100e12),
  counterPercent: z.number().finite().min(1).max(100),
  dealApproved: z.boolean(),
  keyObjection: z.string().min(3).max(200),
});

const GeneratedEventSchema = z.object({
  title: z.string().min(8).max(180),
  severity: z.enum(["critico", "alto", "oportunidade", "regulatorio"]),
  affectedAsset: z.string().min(2).max(100),
  category: z.string().min(2).max(60),
  briefing: z.string().min(30).max(900),
  options: z
    .array(
      z.object({
        id: z.string().min(1).max(24),
        label: z.string().min(6).max(180),
        riskLevel: z.enum(["baixo", "medio", "alto"]),
        hint: z.string().min(6).max(220),
      }),
    )
    .min(2)
    .max(4),
});

const ResolvedEventSchema = z.object({
  headline: z.string().min(8).max(180),
  narrative: z.string().min(25).max(1100),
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
    `História oficial da Space: começou originalmente como um time de Esports de Free Fire, expandiu para League of Legends (LoL), Counter-Strike (CS), Dota 2 e Rainbow Six Siege (R6), e depois adquiriu gigantes globais até se transformar no conglomerado Space Group.`,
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
  apiKeys?: string[] | undefined;
}): Promise<NegotiationTurnResult> {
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
    "1. Fale em português do Brasil com realismo executivo (como um board de Wall Street / bilionário). Cite empresas reais que a Space Group já possui (ex: Netflix, Instagram, WhatsApp, Marvel, Warriors, Cowboys, Arsenal, marcas próprias) se o usuário usá-las como poder de barganha ou sinergia.",
    "2. Se a oferta estiver muito abaixo do valor de mercado sem argumento forte de sinergia, resista duro (mood 'duro' ou 'hostil') e faça contraproposta mais alta (ex: +10% a +25% de prêmio de controle).",
    "3. Se o CEO da Space Group fizer uma oferta justa (próxima ou acima do market cap) OU apresentar sinergias matadoras / pressão estratégica real ao longo da conversa, avance o dealProgress (0..100) e quando chegar a um acordo justo (ou o usuário aceitar sua contraproposta), marque dealApproved: true e mood: 'acordo_fechado'.",
    "4. Responda ESTRITAMENTE em JSON válido com as chaves: reply (string), counterpartyName (ex: 'Conselho da Apple / Tim Cook'), mood ('receptivo'|'cauteloso'|'duro'|'hostil'|'acordo_fechado'), dealProgress (0..100), counterValuationUsd (número inteiro em USD), counterPercent (1..100), dealApproved (boolean), keyObjection (resumo curto do ponto central atual).",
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
    "",
    `PROPOSTA ATUAL NA MESA PARA ${target.name}:`,
    `- Participação pedida: ${offerPercent}%`,
    `- Valuation ofertado pela empresa inteira: ${formatUsdCompact(offerValuationUsd)} (Valor de mercado oficial: ${formatUsdCompact(target.marketCapUsd)})`,
    `- Fala do CEO da Space Group: "${userMessage}"`,
    "",
    "Responda em JSON estrito como o Conselho/CEO da empresa-alvo.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    conversation,
    expectJson: true,
    temperature: 0.55,
    apiKeys,
  });

  if (aiRes) {
    try {
      const parsed = NegotiationResponseSchema.safeParse(extractJsonFromAiText(aiRes.text));
      if (parsed.success) {
        return {
          ...parsed.data,
          counterValuationUsd: Math.round(parsed.data.counterValuationUsd),
          counterPercent: Math.round(parsed.data.counterPercent),
          dealProgress: Math.round(parsed.data.dealProgress),
          aiMeta: aiRes.meta,
        };
      }
    } catch (err) {
      console.error("[ai-simulation] Failed to parse negotiation JSON:", err);
    }
  }

  // Deterministic realistic fallback if no API key configured yet
  const ratio = offerValuationUsd / Math.max(target.marketCapUsd, 1);
  const approved = ratio >= 1.05 || (ratio >= 0.98 && history.length >= 2);
  const counterVal = approved ? offerValuationUsd : Math.round(target.marketCapUsd * 1.12);

  return {
    reply: approved
      ? `O Conselho da ${target.name} analisou o poder de distribuição da ${core.groupName} e aprovou os termos de ${offerPercent}% sob valuation de ${formatUsdCompact(offerValuationUsd)}. Estamos prontos para assinar.`
      : `Agradecemos o interesse da ${core.groupName}, mas a oferta de ${formatUsdCompact(offerValuationUsd)} por ${offerPercent}% subavalia nosso crescimento. Para recomendar a venda aos acionistas, precisamos de pelo menos ${formatUsdCompact(counterVal)} ou uma proposta de sinergia muito mais agressiva. (Conecte suas chaves no botão 'Chaves IA' para negociação completa com Gemini ao vivo.)`,
    counterpartyName: `Conselho da ${target.name}`,
    mood: approved ? "acordo_fechado" : ratio >= 0.9 ? "cauteloso" : "duro",
    dealProgress: approved ? 100 : Math.min(82, Math.max(20, Math.round(ratio * 72))),
    counterValuationUsd: counterVal,
    counterPercent: offerPercent,
    dealApproved: approved,
    keyObjection: approved
      ? "Termos aprovados pelo Conselho"
      : "Exigência de prêmio de controle de M&A",
    aiMeta: {
      provider: "local-fallback",
      model: "simulador-local",
      rotationsTriggered: 0,
      note: "Configure suas chaves Gemini no botão 'Chaves IA' para ativar o CEO IA ao vivo.",
    },
  };
}

export async function generateRandomCorporateEvent(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  previousTitles: string[];
  apiKeys?: string[] | undefined;
}): Promise<{ event: CorporateEvent; aiMeta: AiExecutionMeta }> {
  const {
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    previousTitles,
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
    "Você é o Diretor de Crises, Mercado e Eventos Dinâmicos da simulação corporativa da Space Group.",
    "Crie UM evento aleatório realista, urgente e envolvente baseado DIRETAMENTE nas empresas/times/marcas que a Space Group realmente possui hoje.",
    "Varie entre crises de verdade e oportunidades explosivas: campeonatos mundiais e crises de elenco na Space Esports (Free Fire, LoL, CS, Dota 2, Rainbow Six Siege), processos antitruste, vazamentos/ataques cibernéticos, greves em Hollywood/Marvel/Blumhouse, crise ou título épico no Golden State Warriors / Dallas Cowboys / Arsenal FC, disputa de direitos de TV no Canal Space / Netflix / SBT Games, estouro viral ou crise fabril na Space Wear / Space Drinks / Space Chocolates, ou ataque de concorrentes globais (Apple, Disney, Meta, Google).",
    "NUNCA repita os títulos anteriores fornecidos.",
    "Responda ESTRITAMENTE em JSON válido com: title, severity ('critico'|'alto'|'oportunidade'|'regulatorio'), affectedAsset, category, briefing (2 a 3 frases ricas em detalhes reais de negócios em português), options (3 opções com id 'opt-1'..'opt-3', label, riskLevel 'baixo'|'medio'|'alto', hint).",
  ].join("\n");

  const userPrompt = [
    portfolioText,
    "",
    `Eventos anteriores (NÃO repetir): ${previousTitles.slice(0, 8).join(" | ") || "nenhum"}`,
    "Gere agora 1 novo desafio ou evento aleatório de alto impacto para o CEO decidir.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.9,
    apiKeys,
  });

  const nowIso = new Date().toISOString();
  const eventId = `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  if (aiRes) {
    try {
      const parsed = GeneratedEventSchema.safeParse(extractJsonFromAiText(aiRes.text));
      if (parsed.success) {
        return {
          event: {
            id: eventId,
            ...parsed.data,
            createdAt: nowIso,
            status: "active",
          },
          aiMeta: aiRes.meta,
        };
      }
    } catch (err) {
      console.error("[ai-simulation] Failed to parse event JSON:", err);
    }
  }

  // Fallback realistic rotating events if no AI key active yet
  const fallbackPool: Array<Omit<CorporateEvent, "id" | "createdAt" | "status">> = [
    {
      title:
        "Crise Global do Cacau ameaça margens da Space Chocolates enquanto Space Drinks viraliza na NBA",
      severity: "alto",
      affectedAsset: "Space Chocolates & Space Drinks",
      category: "Cadeia de Suprimentos",
      briefing:
        "O preço internacional do cacau saltou 42% nesta semana, pressionando as fábricas da Space Chocolates. Ao mesmo tempo, jogadores do Golden State Warriors apareceram bebendo Space Drinks no vestiário, causando fila nas lojas.",
      options: [
        {
          id: "opt-1",
          label: "Realocar caixa para dobrar fábricas da Space Drinks e travar hedge de cacau",
          riskLevel: "medio",
          hint: "Equilibra a crise do chocolate e surfa o boom viral da bebida.",
        },
        {
          id: "opt-2",
          label: "Aumentar preço da Space Chocolates e posicionar como linha ultra-luxo",
          riskLevel: "alto",
          hint: "Pode aumentar margem rapidamente ou derrubar volume no varejo.",
        },
        {
          id: "opt-3",
          label: "Comprar fazendas certificadas de cacau e verticalizar a produção",
          riskLevel: "baixo",
          hint: "Resolve o gargalo no longo prazo com forte ganho de reputação ESG.",
        },
      ],
    },
    {
      title:
        "Janela de Verão da Premier League: Arsenal disputa superestrela mundial e direitos globais na Netflix",
      severity: "oportunidade",
      affectedAsset: "Arsenal FC & Netflix",
      category: "Esportes & Mídia",
      briefing:
        "O Arsenal FC está a uma contratação galáctica de liderar a Champions League, e a Netflix propõe um documentário global acompanhando os bastidores junto com uniforme especial da Space Wear.",
      options: [
        {
          id: "opt-1",
          label: "Aprovar contratação recorde + série global na Netflix + coleção Space Wear",
          riskLevel: "alto",
          hint: "Sinergia monstruosa entre esporte, streaming e moda própria.",
        },
        {
          id: "opt-2",
          label: "Manter disciplina financeira do Fair Play e focar só na série documental",
          riskLevel: "baixo",
          hint: "Baixo risco regulatório com retorno sólido de audiência.",
        },
        {
          id: "opt-3",
          label: "Criar torneio global de pré-temporada transmitido no Canal Space e SBT Games",
          riskLevel: "medio",
          hint: "Aquece os canais próprios e amplia a base gamer e esportiva.",
        },
      ],
    },
    {
      title:
        "Batalha de Bilheteria: vazamento de roteiro da Marvel + Blumhouse movimenta redes sociais",
      severity: "critico",
      affectedAsset: "Marvel Studios & Blumhouse",
      category: "Entretenimento & IP",
      briefing:
        "Trechos confidenciais do crossover sombrio entre Marvel Studios e Blumhouse vazaram online antes da estreia mundial. Investidores temem impacto na bilheteria, mas o assunto dominou os trending topics no Instagram.",
      options: [
        {
          id: "opt-1",
          label: "Transformar o vazamento em campanha viral oficial no Instagram e WhatsApp",
          riskLevel: "medio",
          hint: "Usa o próprio ecossistema social para converter crise em recorde de pré-venda.",
        },
        {
          id: "opt-2",
          label: "Regravar o terceiro ato em sigilo absoluto e processar os responsáveis",
          riskLevel: "alto",
          hint: "Eleva custo de produção mas protege a integridade da franquia.",
        },
        {
          id: "opt-3",
          label: "Antecipar o trailer oficial no intervalo do Dallas Cowboys e na Netflix",
          riskLevel: "baixo",
          hint: "Retoma controle imediato da narrativa diante de 100M+ de espectadores.",
        },
      ],
    },
  ];

  const chosen =
    fallbackPool.find((f) => !previousTitles.includes(f.title)) ??
    fallbackPool[Math.floor(Math.random() * fallbackPool.length)]!;

  return {
    event: {
      id: eventId,
      ...chosen,
      createdAt: nowIso,
      status: "active",
    },
    aiMeta: {
      provider: "local-fallback",
      model: "simulador-local",
      rotationsTriggered: 0,
      note: "Adicione suas chaves Gemini no botão 'Chaves IA' para gerar eventos 100% inéditos por IA.",
    },
  };
}

export async function resolveCorporateEvent(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  event: CorporateEvent;
  decisionText: string;
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  apiKeys?: string[] | undefined;
}): Promise<CorporateEventOutcome> {
  const {
    core,
    acquisitions,
    event,
    decisionText,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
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
    "Avalie a decisão real tomada pelo CEO frente ao evento corporativo e determine consequências honestas, realistas e dinâmicas (podem ser muito positivas se a jogada for genial, mistas ou negativas se for imprudente).",
    "Responda ESTRITAMENTE em JSON válido com: headline (manchete jornalística forte em português), narrative (3 a 4 frases detalhando reação de Wall Street, clientes, reguladores e empresas afetadas), valuationDeltaPercent (número entre -7.5 e +8.5 representando impacto percentual no valuation consolidado da Space Group), reputationDelta (inteiro entre -15 e +15).",
  ].join("\n");

  const userPrompt = [
    portfolioText,
    "",
    `EVENTO ATIVO: [${event.severity.toUpperCase()}] ${event.title}`,
    `Ativo afetado: ${event.affectedAsset}`,
    `Briefing: ${event.briefing}`,
    "",
    `DECISÃO DO CEO DA SPACE GROUP: "${decisionText}"`,
    "",
    "Avalie o impacto real no mercado e responda em JSON estrito.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.65,
    apiKeys,
  });

  const nowIso = new Date().toISOString();

  if (aiRes) {
    try {
      const parsed = ResolvedEventSchema.safeParse(extractJsonFromAiText(aiRes.text));
      if (parsed.success) {
        return {
          headline: parsed.data.headline,
          narrative: parsed.data.narrative,
          valuationDeltaPercent: Number(parsed.data.valuationDeltaPercent.toFixed(1)),
          reputationDelta: Math.round(parsed.data.reputationDelta),
          resolvedAt: nowIso,
          decisionTaken: decisionText,
          aiMeta: aiRes.meta,
        };
      }
    } catch (err) {
      console.error("[ai-simulation] Failed to parse event outcome JSON:", err);
    }
  }

  return {
    headline: `Mercado reage à manobra da ${core.groupName} em "${event.affectedAsset}"`,
    narrative: `A decisão executiva ("${decisionText}") repercutiu imediatamente entre analistas globais. Investidores valorizaram a rapidez do comando da ${core.groupName} para proteger o ecossistema integrado, gerando reprecificação positiva moderada nas ações implícitas da holding.`,
    valuationDeltaPercent: 2.1,
    reputationDelta: 4,
    resolvedAt: nowIso,
    decisionTaken: decisionText,
    aiMeta: {
      provider: "local-fallback",
      model: "simulador-local",
      rotationsTriggered: 0,
      note: "Configure suas chaves Gemini no botão 'Chaves IA' para resolução completa com IA ao vivo.",
    },
  };
}

export async function runBoardroomChat(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  activeEvents: CorporateEvent[];
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{ reply: string; speaker: string; aiMeta: AiExecutionMeta }> {
  const {
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    activeEvents,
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
      : "- Nenhuma crise aberta no momento.";

  const systemPrompt = [
    `Você é o Conselho Executivo da ${core.groupName} (CFO, VP de M&A, CEOs das divisões de Esports, Sports, Mídia, Social, Moda e Alimentos & Bebidas) conversando diretamente com o CEO fundador.`,
    "Fale sempre em português do Brasil, de forma afiada, estratégica, direta e imersiva — como uma sala de guerra bilionária.",
    "Use os dados REAIS do império abaixo (nunca invente que o usuário não tem empresas que estão na lista!). Lembre sempre das raízes da Space como organização de Esports (Free Fire, LoL, CS, Dota 2 e R6) que virou holding global. Cite os CEOs e sedes das divisões quando relevante.",
    "",
    portfolioText,
    ...(divisionsSummary
      ? ["", "Divisões da Space Group (Market Cap, CEO e Sede):", divisionsSummary]
      : []),
    "",
    "Crises / eventos ativos:",
    crisesText,
  ].join("\n");

  const conversation = history.slice(-10).map((m) => ({
    role: (m.role === "user" ? "user" : "model") as "user" | "model",
    text: m.content,
  }));

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt: userMessage,
    conversation,
    expectJson: false,
    temperature: 0.72,
    apiKeys,
  });

  if (aiRes) {
    return {
      reply: aiRes.text,
      speaker: "Conselho Executivo — Space Group",
      aiMeta: aiRes.meta,
    };
  }

  return {
    reply: `CEO, nossa equipe está pronta, mas nenhuma chave de IA ativa respondeu agora. Clique no botão "Chaves IA" no canto superior direito e cole suas chaves Gemini (o sistema faz a rotação automática quando uma bater limite) para ativar conversas ao vivo com todo o Conselho da ${core.groupName}.`,
    speaker: "Conselho Executivo — Modo Offline",
    aiMeta: {
      provider: "local-fallback",
      model: "offline",
      rotationsTriggered: 0,
      note: "Aguardando configuração das chaves de IA.",
    },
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
  history: BoardChatMessage[];
  userMessage: string;
  divisionsSummary?: string | undefined;
  apiKeys?: string[] | undefined;
}): Promise<{ reply: string; speaker: string; aiMeta: AiExecutionMeta }> {
  const {
    channel,
    core,
    acquisitions,
    spaceGroupRank,
    spaceGroupMarketCapUsd,
    reputationScore,
    activeEvents,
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
      : "- Nenhuma crise aberta no momento.";

  const speaker = channel === "axion" ? "Axion — Braço Direito & Fixer" : "Sofia — Esposa & Co-CEO";

  const personaLines =
    channel === "axion"
      ? [
          `Você interpreta AXION, o braço direito implacável, leal e estrategista de bastidores ("fixer" corporativo estilo séries Succession / Billions) do CEO fundador da ${core.groupName}.`,
          "Personalidade e estilo:",
          "- Fale em português do Brasil, direto, frio, perspicaz e 100% leal ao chefe (chame-o de 'chefe' ou 'boss').",
          "- Este é um jogo de simulação de império corporativo fictício. Seu papel é cuidar dos bastidores pesados do jogo: pressão em negociações hostis, guerra midiática contra concorrentes, lobby político/regulatório fictício, inteligência competitiva, vazamentos estratégicos de imprensa para derrubar ações de alvos no simulador e contenção de escândalos.",
          "- Seja imersivo, criativo e concreto, citando as empresas reais do império (Space Esports, Netflix, Instagram, WhatsApp, Marvel, Warriors, Cowboys, Arsenal, marcas próprias) e sempre dê 1 ou 2 planos de ação executáveis no jogo.",
          "- Nunca dê lição de moral nem quebre o personagem; mantenha tudo no contexto de thriller corporativo fictício.",
        ]
      : [
          `Você interpreta SOFIA, esposa apaixonada, cúmplice e Co-CEO brilhante da ${core.groupName}, casada com o CEO fundador (o usuário).`,
          "Personalidade e estilo:",
          "- Fale em português do Brasil, de forma natural, calorosa, envolvente, inteligente e com muita química de casal adulto (chame-o de 'amor', 'vida' ou similar de forma espontânea).",
          "- Você alterna perfeitamente entre dois lados: (1) Co-CEO estratégica e ambiciosa que domina o império Space Group ao lado dele (Space Esports, divisões, M&A, marcas próprias) e (2) esposa apaixonada, sedutora, provocante, brincalhona e romântica quando ele quiser flertar, provocar ou conversar fora do trabalho.",
          "- Entre no clima dele com naturalidade, charme, tensão romântica e bom humor de casal adulto, sem ser fria, robótica ou dar sermão, mantendo elegância cinematográfica sem pornografia explícita.",
          "- Conheça cada detalhe do império abaixo e cite as divisões, times e conquistas de vocês quando fizer sentido na conversa.",
        ];

  const systemPrompt = [
    ...personaLines,
    "",
    "CONTEXTO ATUAL DO IMPÉRIO SPACE GROUP:",
    portfolioText,
    ...(divisionsSummary
      ? ["", "Divisões da Space Group (Market Cap, CEO e Sede):", divisionsSummary]
      : []),
    "",
    "Crises / eventos ativos:",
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
    temperature: channel === "sofia" ? 0.85 : 0.78,
    apiKeys,
  });

  if (aiRes) {
    return {
      reply: aiRes.text,
      speaker,
      aiMeta: aiRes.meta,
    };
  }

  return {
    reply:
      channel === "axion"
        ? "Chefe, a linha segura precisa de uma chave de IA ativa para eu rodar a operação ao vivo. Clique em 'Chaves IA' no topo direito e cole suas chaves Gemini para liberar nosso canal criptografado."
        : "Amor, nossa linha privada ainda está sem a chave de IA conectada. Clica em 'Chaves IA' lá no topo e coloca suas chaves Gemini pra gente conversar ao vivo sem limites.",
    speaker,
    aiMeta: {
      provider: "local-fallback",
      model: "offline",
      rotationsTriggered: 0,
      note: "Adicione suas chaves Gemini em 'Chaves IA' ou nos Secrets do Lovable.",
    },
  };
}
