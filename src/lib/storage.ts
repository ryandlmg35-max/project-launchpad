import { z } from "zod";
import { createInitialFinance } from "./finance";
import { createInitialPersonalLife } from "./game-actions";
import { createInitialRelationships } from "./primitives";
import type {
  AcquiredCompany,
  EmpireState,
  FinanceHealth,
  PersonalLife,
  RelationshipMeters,
  SpaceCoreConfig,
} from "./types";

const STORAGE_KEY = "space-group-empire-state-v6";
export const INITIAL_TREASURY_CASH_USD = 18_500_000_000;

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

export function createInitialEmpireState(): EmpireState {
  const now = new Date().toISOString();
  const initialAcqs = createInitialAcquisitions(now);
  const sumParts =
    DEFAULT_SPACE_CORE.baseValuationUsd +
    initialAcqs.reduce((acc, item) => acc + item.marketCapUsd * (item.ownershipPercent / 100), 0);

  return {
    version: 7,
    core: { ...DEFAULT_SPACE_CORE },
    acquisitions: initialAcqs,
    lastValuation: null,
    reputationScore: 84,
    eventImpactPercent: 0,
    events: [],
    divisionOverrides: {},
    boardMessages: [],
    axionMessages: [],
    sofiaMessages: [],
    calendar: { year: 2027, month: 1, day: 1 },
    cashBalanceUsd: INITIAL_TREASURY_CASH_USD,
    ledger: [],
    pendingMonthlyClosing: null,
    closedMonths: [],
    projects: [],
    personal: createInitialPersonalLife(),
    finance: createInitialFinance(),
    consequenceLog: [],
    pendingConsequences: [],
    directives: [],
    recurringFlows: [],
    worldFacts: [],
    relationships: createInitialRelationships(),
    gameOver: null,
    history: [
      {
        timestamp: now,
        label: "Space Esports",
        marketCapUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        sumOfPartsUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        companyCount: 1,
      },
      {
        timestamp: now,
        label: "Portfólio Base",
        marketCapUsd: Math.round(sumParts),
        sumOfPartsUsd: Math.round(sumParts),
        companyCount: initialAcqs.length + 1,
      },
    ],
  };
}

const EmpireStateSchema = z.object({
  version: z.number().int().default(2),
  core: z.object({
    name: z.string().min(1).max(160),
    groupName: z.string().min(1).max(160),
    tagline: z.string().max(500),
    sector: z.string().min(1).max(160),
    headquarters: z.string().min(1).max(300),
    baseValuationUsd: z.number().finite().min(0),
    annualRevenueUsd: z.number().finite().min(0),
  }),
  acquisitions: z.array(z.any()),
  lastValuation: z.any().nullable().default(null),
  history: z.array(z.any()).default([]),
  reputationScore: z.number().finite().min(0).max(100).default(84),
  eventImpactPercent: z.number().finite().min(-45).max(45).default(0),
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
  calendar: z
    .object({
      year: z.number().int().min(2020).max(2200),
      month: z.number().int().min(1).max(12),
      day: z.number().int().min(1).max(30),
    })
    .default({ year: 2027, month: 1, day: 1 }),
  cashBalanceUsd: z.number().finite().default(INITIAL_TREASURY_CASH_USD),
  ledger: z.array(z.any()).default([]),
  pendingMonthlyClosing: z.any().nullable().default(null),
  closedMonths: z.array(z.any()).default([]),
  projects: z.array(z.any()).default([]),
  personal: z.any().nullable().optional(),
  finance: z.any().nullable().optional(),
  consequenceLog: z.array(z.any()).default([]),
  pendingConsequences: z.array(z.any()).default([]),
  directives: z.array(z.any()).default([]),
  recurringFlows: z.array(z.any()).default([]),
  worldFacts: z.array(z.any()).default([]),
  relationships: z.any().nullable().optional(),
  gameOver: z.any().nullable().optional(),
});

function normalizeFinance(value: unknown): FinanceHealth {
  const base = createInitialFinance();
  if (!value || typeof value !== "object") return base;
  const v = value as Partial<FinanceHealth>;
  const num = (x: unknown, fallback: number) =>
    typeof x === "number" && Number.isFinite(x) ? x : fallback;
  return {
    creditLimitUsd: num(v.creditLimitUsd, base.creditLimitUsd),
    rating: typeof v.rating === "string" ? (v.rating as FinanceHealth["rating"]) : base.rating,
    daysInDebt: num(v.daysInDebt, 0),
    insolventDays: num(v.insolventDays, 0),
    interestAccruedUsd: num(v.interestAccruedUsd, 0),
    totalInterestPaidUsd: num(v.totalInterestPaidUsd, 0),
    forcedSales: num(v.forcedSales, 0),
  };
}

function normalizePersonal(value: unknown): PersonalLife {
  const base = createInitialPersonalLife();
  if (!value || typeof value !== "object") return base;
  const v = value as Partial<PersonalLife>;
  return {
    cashUsd: typeof v.cashUsd === "number" && Number.isFinite(v.cashUsd) ? v.cashUsd : base.cashUsd,
    assets: Array.isArray(v.assets) ? v.assets : [],
    activities: Array.isArray(v.activities) ? v.activities : [],
    ledger: Array.isArray(v.ledger) ? v.ledger : [],
    ideas: Array.isArray(v.ideas) ? v.ideas : [],
  };
}

function normalizeRelationships(value: unknown): RelationshipMeters {
  const base = createInitialRelationships();
  if (!value || typeof value !== "object") return base;
  const v = value as Partial<RelationshipMeters>;
  const clampNum = (x: unknown, fallback: number) =>
    typeof x === "number" && Number.isFinite(x)
      ? Math.min(100, Math.max(0, Math.round(x)))
      : fallback;
  return {
    sofiaMood: clampNum(v.sofiaMood, base.sofiaMood),
    axionLoyalty: clampNum(v.axionLoyalty, base.axionLoyalty),
    boardConfidence: clampNum(v.boardConfidence, base.boardConfidence),
  };
}

function finalizeParsedState(data: z.infer<typeof EmpireStateSchema>): EmpireState {
  const base = data as unknown as EmpireState;
  return {
    ...base,
    boardMessages: Array.isArray(base.boardMessages) ? base.boardMessages : [],
    axionMessages: Array.isArray(base.axionMessages) ? base.axionMessages : [],
    sofiaMessages: Array.isArray(base.sofiaMessages) ? base.sofiaMessages : [],
    projects: Array.isArray(base.projects) ? base.projects : [],
    personal: normalizePersonal(data.personal),
    finance: normalizeFinance(data.finance),
    consequenceLog: Array.isArray(base.consequenceLog) ? base.consequenceLog : [],
    pendingConsequences: Array.isArray(base.pendingConsequences) ? base.pendingConsequences : [],
    directives: Array.isArray(base.directives) ? base.directives : [],
    recurringFlows: Array.isArray(base.recurringFlows) ? base.recurringFlows : [],
    worldFacts: Array.isArray(base.worldFacts) ? base.worldFacts : [],
    relationships: normalizeRelationships(data.relationships),
    gameOver: data.gameOver && typeof data.gameOver === "object" ? data.gameOver : null,
  };
}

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
    return finalizeParsedState(parsed.data);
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

export function parseEmpireStateObject(value: unknown): EmpireState | null {
  const parsed = EmpireStateSchema.safeParse(value);
  if (!parsed.success) return null;
  return finalizeParsedState(parsed.data);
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
    return { state: finalizeParsedState(parsed.data), error: null };
  } catch {
    return { state: null, error: "Não foi possível ler o JSON selecionado." };
  }
}
