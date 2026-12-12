export type MarketDataSource =
  | "companiesmarketcap-live"
  | "yahoo-finance"
  | "firecrawl-ai"
  | "forbes-verified"
  | "proprietary-brand"
  | "manual"
  | "fallback-snapshot";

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
  isProprietaryBrand?: boolean | undefined;
  category?: "public" | "division" | "sports" | "media" | "own-brand" | undefined;
  notes?: string | undefined;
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

export interface AiExecutionMeta {
  provider: "gemini-pool" | "lovable-ai" | "local-fallback";
  model: string;
  keySlotUsed?: string | undefined;
  rotationsTriggered: number;
  note?: string | undefined;
}

export interface AIValuationReport {
  engine: "gemini-ai" | "lovable-ai" | "quantitative-engine";
  modelLabel: string;
  keySlotUsed?: string | undefined;
  generatedAt: string;
  spaceCoreValueUsd: number;
  acquiredStakesValueUsd: number;
  sumOfPartsUsd: number;
  controlPremiumUsd: number;
  synergyPremiumPercent: number;
  synergyPremiumUsd: number;
  eventImpactPercent: number;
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

export type CorporateEventSeverity = "critico" | "alto" | "oportunidade" | "regulatorio";

export interface CorporateEventOption {
  id: string;
  label: string;
  riskLevel: "baixo" | "medio" | "alto";
  hint: string;
}

export interface CorporateEventOutcome {
  headline: string;
  narrative: string;
  valuationDeltaPercent: number;
  reputationDelta: number;
  resolvedAt: string;
  decisionTaken: string;
  aiMeta: AiExecutionMeta;
}

export interface CorporateEvent {
  id: string;
  title: string;
  severity: CorporateEventSeverity;
  affectedAsset: string;
  category: string;
  briefing: string;
  createdAt: string;
  mode: "autonomous" | "challenge";
  options: CorporateEventOption[];
  status: "active" | "resolved";
  outcome?: CorporateEventOutcome | undefined;
}

export interface WorldPulseResult {
  event: CorporateEvent | null;
  proactiveMessage?:
    | {
        channel: ChatChannelId;
        speaker: string;
        content: string;
      }
    | undefined;
  aiMeta: AiExecutionMeta;
  error?: string | undefined;
}

export type ChatChannelId = "boardroom" | "axion" | "sofia";

export interface BoardChatMessage {
  id: string;
  role: "user" | "assistant";
  speaker: string;
  content: string;
  timestamp: string;
  aiMeta?: AiExecutionMeta | undefined;
}

export interface NegotiationMessage {
  id: string;
  role: "user" | "counterparty" | "system";
  speaker: string;
  content: string;
  timestamp: string;
  offerValuationUsd?: number | undefined;
  offerPercent?: number | undefined;
}

export interface NegotiationTurnResult {
  reply: string;
  counterpartyName: string;
  mood: "receptivo" | "cauteloso" | "duro" | "hostil" | "acordo_fechado";
  dealProgress: number;
  counterValuationUsd: number;
  counterPercent: number;
  dealApproved: boolean;
  keyObjection: string;
  aiMeta: AiExecutionMeta;
}

export interface DivisionOverride {
  ceoName: string;
  ceoTitle: string;
  headquarters: string;
  description?: string | undefined;
}

export interface EmpireState {
  version: number;
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  lastValuation: AIValuationReport | null;
  history: ValuationHistoryPoint[];
  reputationScore: number;
  eventImpactPercent: number;
  events: CorporateEvent[];
  boardMessages: BoardChatMessage[];
  axionMessages: BoardChatMessage[];
  sofiaMessages: BoardChatMessage[];
  divisionOverrides: Record<string, DivisionOverride>;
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
