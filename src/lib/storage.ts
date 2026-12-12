import { z } from "zod";
import type { EmpireState, SpaceCoreConfig } from "./types";

const STORAGE_KEY = "space-group-empire-state-v1";

export const DEFAULT_SPACE_CORE: SpaceCoreConfig = {
  name: "Space",
  groupName: "Space Group",
  tagline:
    "De empresa de tecnologia espacial a conglomerado monopolista global via M&A estratégico.",
  sector: "Aeroespacial & Defesa",
  headquarters: "Brazil",
  // Configurável pelo usuário diretamente no painel "Empresa-Mãe Space"
  baseValuationUsd: 25_000_000_000,
  annualRevenueUsd: 4_800_000_000,
};

export function createInitialEmpireState(): EmpireState {
  const now = new Date().toISOString();
  return {
    version: 1,
    core: { ...DEFAULT_SPACE_CORE },
    acquisitions: [],
    lastValuation: null,
    history: [
      {
        timestamp: now,
        label: "Fundação Space",
        marketCapUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        sumOfPartsUsd: DEFAULT_SPACE_CORE.baseValuationUsd,
        companyCount: 1,
      },
    ],
  };
}

const EmpireStateSchema = z.object({
  version: z.number().int().default(1),
  core: z.object({
    name: z.string().min(1).max(80),
    groupName: z.string().min(1).max(80),
    tagline: z.string().max(240),
    sector: z.string().min(1).max(80),
    headquarters: z.string().min(1).max(80),
    baseValuationUsd: z.number().finite().min(0),
    annualRevenueUsd: z.number().finite().min(0),
  }),
  acquisitions: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      symbol: z.string(),
      country: z.string(),
      sector: z.string(),
      marketCapUsd: z.number().finite().min(0),
      priceUsd: z.number().finite().nullable(),
      ownershipPercent: z.number().finite().min(1).max(100),
      acquiredAt: z.string(),
      paidValuationUsd: z.number().finite().min(0),
      isPrivate: z.boolean().optional(),
      source: z.enum([
        "companiesmarketcap-live",
        "yahoo-finance",
        "firecrawl-ai",
        "manual",
        "fallback-snapshot",
      ]),
      sourceUrl: z.string().optional(),
      originalGlobalRank: z.number().int().nullable(),
    }),
  ),
  lastValuation: z.any().nullable().default(null),
  history: z
    .array(
      z.object({
        timestamp: z.string(),
        label: z.string(),
        marketCapUsd: z.number().finite().min(0),
        sumOfPartsUsd: z.number().finite().min(0),
        companyCount: z.number().int().min(1),
      }),
    )
    .default([]),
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
    return parsed.data as EmpireState;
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
