export type MarketDataSource =
  "companiesmarketcap-live" | "yahoo-finance" | "firecrawl-ai" | "manual" | "fallback-snapshot";

export interface GlobalCompany {
  id: string;
  rank: number | null;
  name: string;
  symbol: string;
  marketCapUsd: number;
  priceUsd: number | null;
  country: string;
  sector: string;
  exchange?: string | undefined;
  isPrivate?: boolean | undefined;
  source: MarketDataSource;
  sourceUrl?: string | undefined;
  summary?: string | undefined;
}

export interface SpaceCoreConfig {
  name: string;
  groupName: string;
  tagline: string;
  sector: string;
  headquarters: string;
  baseValuationUsd: number;
  annualRevenueUsd: number;
}

export interface AcquiredCompany {
  id: string;
  name: string;
  symbol: string;
  country: string;
  sector: string;
  marketCapUsd: number;
  priceUsd: number | null;
  ownershipPercent: number;
  acquiredAt: string;
  paidValuationUsd: number;
  isPrivate?: boolean | undefined;
  source: MarketDataSource;
  sourceUrl?: string | undefined;
  originalGlobalRank: number | null;
}

export interface SynergyDriver {
  title: string;
  impactPercent: number;
  companies: string[];
  explanation: string;
}

export interface RecommendedTarget {
  name: string;
  symbol: string;
  rationale: string;
  expectedSynergy: string;
}

export interface AIValuationReport {
  engine: "lovable-ai" | "quantitative-engine";
  modelLabel: string;
  generatedAt: string;
  spaceCoreValueUsd: number;
  acquiredStakesValueUsd: number;
  sumOfPartsUsd: number;
  controlPremiumUsd: number;
  synergyPremiumPercent: number;
  synergyPremiumUsd: number;
  aiMarketCapUsd: number;
  monopolyIndex: number;
  creditRating: string;
  globalDominanceSharePercent: number;
  executiveSummary: string;
  synergyDrivers: SynergyDriver[];
  riskFactors: string[];
  recommendedTargets: RecommendedTarget[];
  fallbackReason?: string | undefined;
}

export interface ValuationHistoryPoint {
  timestamp: string;
  label: string;
  marketCapUsd: number;
  sumOfPartsUsd: number;
  companyCount: number;
}

export interface EmpireState {
  version: number;
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  lastValuation: AIValuationReport | null;
  history: ValuationHistoryPoint[];
}

export interface RankingEntry {
  rank: number;
  originalRank: number | null;
  id: string;
  name: string;
  symbol: string;
  marketCapUsd: number;
  priceUsd: number | null;
  country: string;
  sector: string;
  isSpaceGroup: boolean;
  ownedPercent: number;
  isAbsorbedSubsidiary: boolean;
  source: MarketDataSource;
}

export interface RankingDatasetMeta {
  source: "companiesmarketcap-live" | "fallback-snapshot";
  fetchedAt: string;
  totalCompanies: number;
  totalTop100MarketCapUsd: number;
  warning?: string | undefined;
}
