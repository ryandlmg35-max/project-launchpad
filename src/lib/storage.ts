import { z } from "zod";
import type { AcquiredCompany, CorporateEvent, EmpireState, SpaceCoreConfig } from "./types";

const STORAGE_KEY = "space-group-empire-state-v4";

export const DEFAULT_SPACE_CORE: SpaceCoreConfig = {
  name: "Space",
  groupName: "Space Group",
  tagline:
    "Organização de Esports nascida no Free Fire que expandiu para LoL, CS, Dota 2 e Rainbow Six Siege até virar o conglomerado global Space Group.",
  sector: "Esports & Gaming",
  headquarters: "Brazil",
  baseValuationUsd: 10_000_000_000,
  annualRevenueUsd: 2_100_000_000,
};

/**
 * Portfólio inicial oficial da Space Group conforme definido pelo fundador:
 * - Netflix (CompaniesMarketCap live 2026-12-12: $254.14B, atualizável ao vivo via API)
 * - Dallas Cowboys ($17.0B), Golden State Warriors ($13.5B), Arsenal FC ($5.4B) — Forbes 2026
 * - Marvel Studios ($54B), Instagram ($250B), WhatsApp ($85B), Blumhouse ($300M) — estimativas standalone editáveis
 * - Canal Space, SBT Games, Space Wear, Space Drinks, Space Chocolates — divisões/marcas próprias editáveis
 */
export function createInitialAcquisitions(nowIso: string): AcquiredCompany[] {
  return [
    {
      id: "nflx",
      name: "Netflix",
      symbol: "NFLX",
      country: "United States",
      sector: "Entretenimento & Cinema",
      marketCapUsd: 254_140_514_304,
      priceUsd: 61.89,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 254_140_514_304,
      category: "public",
      notes: "Plataforma global de streaming — cotação atualizável ao vivo via API.",
      source: "companiesmarketcap-live",
      originalGlobalRank: 59,
    },
    {
      id: "instagram-div",
      name: "Instagram",
      symbol: "INSTA",
      country: "United States",
      sector: "Redes Sociais & Tecnologia",
      marketCapUsd: 250_000_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 250_000_000_000,
      isPrivate: true,
      category: "division",
      notes: "Estimativa standalone de divisão privada (editável).",
      source: "manual",
      originalGlobalRank: null,
    },
    {
      id: "whatsapp-div",
      name: "WhatsApp",
      symbol: "WAPP",
      country: "United States",
      sector: "Redes Sociais & Tecnologia",
      marketCapUsd: 85_000_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 85_000_000_000,
      isPrivate: true,
      category: "division",
      notes: "Estimativa standalone de divisão privada (editável).",
      source: "manual",
      originalGlobalRank: null,
    },
    {
      id: "marvel-studios",
      name: "Marvel Studios",
      symbol: "MARVEL",
      country: "United States",
      sector: "Entretenimento & Cinema",
      marketCapUsd: 54_000_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 54_000_000_000,
      isPrivate: true,
      category: "division",
      notes: "Estúdio e catálogo MCU — estimativa standalone (editável).",
      source: "manual",
      originalGlobalRank: null,
    },
    {
      id: "dallas-cowboys",
      name: "Dallas Cowboys (NFL)",
      symbol: "DAL-NFL",
      country: "United States",
      sector: "Esportes & Entretenimento",
      marketCapUsd: 17_000_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 17_000_000_000,
      isPrivate: true,
      category: "sports",
      notes: "Franquia esportiva #1 mais valiosa do mundo (Forbes 2026: US$ 17B).",
      source: "forbes-verified",
      originalGlobalRank: null,
    },
    {
      id: "golden-state-warriors",
      name: "Golden State Warriors (NBA)",
      symbol: "GSW-NBA",
      country: "United States",
      sector: "Esportes & Entretenimento",
      marketCapUsd: 13_500_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 13_500_000_000,
      isPrivate: true,
      category: "sports",
      notes: "Franquia #1 mais valiosa da NBA (Forbes 2026: US$ 13,5B).",
      source: "forbes-verified",
      originalGlobalRank: null,
    },
    {
      id: "arsenal-fc",
      name: "Arsenal FC (Futebol)",
      symbol: "ARS-FC",
      country: "United Kingdom",
      sector: "Esportes & Entretenimento",
      marketCapUsd: 5_400_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 5_400_000_000,
      isPrivate: true,
      category: "sports",
      notes: "Clube da Premier League avaliado pela Forbes (Maio 2026: US$ 5,4B).",
      source: "forbes-verified",
      originalGlobalRank: null,
    },
    {
      id: "space-drinks",
      name: "Space Drinks (Bebidas Próprias)",
      symbol: "SPDRK",
      country: "Brazil",
      sector: "Alimentos & Bebidas",
      marketCapUsd: 1_200_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 1_200_000_000,
      isPrivate: true,
      isProprietaryBrand: true,
      category: "own-brand",
      notes: "Linha proprietária de bebidas energéticas e premium da Space Group.",
      source: "proprietary-brand",
      originalGlobalRank: null,
    },
    {
      id: "space-wear",
      name: "Space Wear (Marca de Roupas)",
      symbol: "SPWEAR",
      country: "Brazil",
      sector: "Moda & Vestuário",
      marketCapUsd: 850_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 850_000_000,
      isPrivate: true,
      isProprietaryBrand: true,
      category: "own-brand",
      notes: "Marca própria de streetwear e uniformes lifestyle ligada aos times da Space Group.",
      source: "proprietary-brand",
      originalGlobalRank: null,
    },
    {
      id: "space-chocolates",
      name: "Space Chocolates (Marca Própria)",
      symbol: "SPCHOC",
      country: "Brazil",
      sector: "Alimentos & Bebidas",
      marketCapUsd: 650_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 650_000_000,
      isPrivate: true,
      isProprietaryBrand: true,
      category: "own-brand",
      notes: "Marca própria de chocolates e confeitaria global da Space Group.",
      source: "proprietary-brand",
      originalGlobalRank: null,
    },
    {
      id: "canal-space",
      name: "Canal Space",
      symbol: "SPACE-TV",
      country: "Brazil",
      sector: "Entretenimento & Cinema",
      marketCapUsd: 450_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 450_000_000,
      isPrivate: true,
      category: "media",
      notes: "Canal de televisão, esportes ao vivo e transmissão própria.",
      source: "proprietary-brand",
      originalGlobalRank: null,
    },
    {
      id: "blumhouse",
      name: "Blumhouse Productions",
      symbol: "BLUM",
      country: "United States",
      sector: "Entretenimento & Cinema",
      marketCapUsd: 300_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 300_000_000,
      isPrivate: true,
      category: "division",
      notes: "Estúdio líder em cinema de terror/suspense de alto ROI (bilheteria > US$ 9B).",
      source: "manual",
      originalGlobalRank: null,
    },
    {
      id: "sbt-games",
      name: "SBT Games",
      symbol: "SBTG",
      country: "Brazil",
      sector: "Esports & Gaming",
      marketCapUsd: 120_000_000,
      priceUsd: null,
      ownershipPercent: 100,
      acquiredAt: nowIso,
      paidValuationUsd: 120_000_000,
      isPrivate: true,
      category: "media",
      notes: "Hub brasileiro de games, esports e criadores integrado ao ecossistema Space.",
      source: "proprietary-brand",
      originalGlobalRank: null,
    },
  ];
}

function createInitialEvent(nowIso: string): CorporateEvent {
  return {
    id: "evt-antitrust-launch",
    title:
      "Ofensiva Antitruste: FTC e União Europeia investigam integração Netflix + Instagram + WhatsApp",
    severity: "regulatorio",
    affectedAsset: "Instagram & WhatsApp",
    category: "Antitruste Global",
    briefing:
      "Reguladores em Washington e Bruxelas abriram inquérito formal após a Space Group anunciar distribuição nativa de estreias da Marvel, Netflix e jogos do Arsenal, Warriors e Cowboys direto no WhatsApp e Instagram, além de exclusividade comercial da Space Drinks nos estádios. O mercado aguarda sua resposta como CEO hoje.",
    createdAt: nowIso,
    status: "active",
    options: [
      {
        id: "opt-1",
        label: "Dobrar a aposta: lançar o 'Space Prime Pass' global com lobby pesado",
        riskLevel: "alto",
        hint: "Alto risco regulatório, mas pode disparar o valuation se o mercado precificar domínio absoluto.",
      },
      {
        id: "opt-2",
        label: "Acordo estratégico: abrir 15% do inventário de mídia para concorrentes",
        riskLevel: "baixo",
        hint: "Reduz risco de multa bilionária e estabiliza a reputação institucional.",
      },
      {
        id: "opt-3",
        label: "Usar influência esportiva e cultural para virar a opinião pública a favor",
        riskLevel: "medio",
        hint: "Campanha coordenada com Warriors, Cowboys, Arsenal, SBT Games e Canal Space.",
      },
    ],
  };
}

function createInitialAxionMessages(now: string) {
  return [
    {
      id: "axion-welcome",
      role: "assistant" as const,
      speaker: "Axion — Braço Direito & Fixer",
      content:
        "Linha criptografada ativa, chefe. Já mapeei os pontos fracos dos concorrentes da Space Group e tenho dossiês prontos sobre os reguladores e rivais de mídia, esportes e tech. Se quiser derrubar o preço de algum alvo antes da compra, vazar notícia estratégica ou limpar alguma crise sem sujar seu nome, é só dar a ordem.",
      timestamp: now,
    },
  ];
}

function createInitialSofiaMessages(now: string) {
  return [
    {
      id: "sofia-welcome",
      role: "assistant" as const,
      speaker: "Sofia — Esposa & Co-CEO",
      content:
        "Oi, amor. Acabei de revisar os números das nossas divisões e já estamos botando pressão no topo do ranking mundial — quem diria que aquele time de Free Fire ia virar esse império todo com a gente no comando. Me conta: agora você quer falar de negócios comigo como Co-CEO ou fechar a porta da sala pra gente conversar a sós?",
      timestamp: now,
    },
  ];
}

export function createInitialEmpireState(): EmpireState {
  const now = new Date().toISOString();
  const initialAcqs = createInitialAcquisitions(now);
  const sumParts =
    DEFAULT_SPACE_CORE.baseValuationUsd +
    initialAcqs.reduce((acc, item) => acc + item.marketCapUsd * (item.ownershipPercent / 100), 0);

  return {
    version: 2,
    core: { ...DEFAULT_SPACE_CORE },
    acquisitions: initialAcqs,
    lastValuation: null,
    reputationScore: 84,
    eventImpactPercent: 0,
    events: [createInitialEvent(now)],
    divisionOverrides: {},
    boardMessages: [
      {
        id: "msg-welcome",
        role: "assistant",
        speaker: "Conselho Executivo — Space Group",
        content:
          "Bem-vindo à sala de comando da Space Group, CEO. A Space — que começou como time de Free Fire e dominou LoL, CS, Dota 2 e R6 — hoje lidera um conglomerado com 13 empresas e marcas próprias (Netflix, Instagram, WhatsApp, Marvel, Blumhouse, Canal Space, SBT Games, Golden State Warriors, Dallas Cowboys, Arsenal FC, Space Wear, Space Drinks e Space Chocolates). Temos um desafio antitruste ativo em Crises & Eventos e o mercado global aberto para negociações. Qual é sua próxima jogada?",
        timestamp: now,
      },
    ],
    axionMessages: createInitialAxionMessages(now),
    sofiaMessages: createInitialSofiaMessages(now),
    history: [
      {
        timestamp: now,
        label: "Space Esports (FF/LoL/CS)",
        marketCapUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        sumOfPartsUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        companyCount: 1,
      },
      {
        timestamp: now,
        label: "Space Group (13 ativos)",
        marketCapUsd: Math.round(sumParts * 1.24),
        sumOfPartsUsd: Math.round(sumParts),
        companyCount: initialAcqs.length + 1,
      },
    ],
  };
}

const EmpireStateSchema = z.object({
  version: z.number().int().default(2),
  core: z.object({
    name: z.string().min(1).max(80),
    groupName: z.string().min(1).max(80),
    tagline: z.string().max(320),
    sector: z.string().min(1).max(80),
    headquarters: z.string().min(1).max(80),
    baseValuationUsd: z.number().finite().min(0),
    annualRevenueUsd: z.number().finite().min(0),
  }),
  acquisitions: z.array(z.any()),
  lastValuation: z.any().nullable().default(null),
  history: z.array(z.any()).default([]),
  reputationScore: z.number().finite().min(0).max(100).default(84),
  eventImpactPercent: z.number().finite().min(-35).max(35).default(0),
  events: z.array(z.any()).default([]),
  boardMessages: z.array(z.any()).default([]),
  axionMessages: z.array(z.any()).optional(),
  sofiaMessages: z.array(z.any()).optional(),
  divisionOverrides: z
    .record(
      z.string(),
      z.object({
        ceoName: z.string(),
        ceoTitle: z.string(),
        headquarters: z.string(),
        description: z.string().optional(),
      }),
    )
    .default({}),
});

export function loadEmpireState(): EmpireState {
  if (typeof window === "undefined") {
    return createInitialEmpireState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialEmpireState();
    const parsed = EmpireStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return createInitialEmpireState();
    }
    const now = new Date().toISOString();
    const data = parsed.data as EmpireState;
    return {
      ...data,
      axionMessages:
        Array.isArray(data.axionMessages) && data.axionMessages.length > 0
          ? data.axionMessages
          : createInitialAxionMessages(now),
      sofiaMessages:
        Array.isArray(data.sofiaMessages) && data.sofiaMessages.length > 0
          ? data.sofiaMessages
          : createInitialSofiaMessages(now),
    };
  } catch {
    return createInitialEmpireState();
  }
}

export function saveEmpireState(state: EmpireState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("[storage] Failed to persist Space Group state:", err);
  }
}

export function parseImportedEmpireJson(rawJson: string): {
  state: EmpireState | null;
  error: string | null;
} {
  try {
    const parsed = EmpireStateSchema.safeParse(JSON.parse(rawJson));
    if (!parsed.success) {
      return { state: null, error: "Arquivo JSON inválido para o formato Space Group." };
    }
    return { state: parsed.data as EmpireState, error: null };
  } catch {
    return { state: null, error: "Não foi possível ler o JSON selecionado." };
  }
}
