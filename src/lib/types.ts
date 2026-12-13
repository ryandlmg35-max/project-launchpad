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
  cashDeltaUsd?: number | undefined;
  cashReason?: string | undefined;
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
  ignoredDays?: number | undefined;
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
  cashDeltaUsd?: number | undefined;
  cashReason?: string | undefined;
  actionNotes?: string[] | undefined;
  proactive?: boolean | undefined;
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

export interface SimCalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..30
}

export type TransactionSource =
  | "axion"
  | "sofia"
  | "boardroom"
  | "world-event"
  | "acquisition"
  | "divestment"
  | "monthly-closing"
  | "project"
  | "personal"
  | "initiative"
  | "consequence"
  | "interest"
  | "liquidation"
  | "recurring"
  | "asset-launch";

export interface FinancialTransaction {
  id: string;
  simDate: SimCalendarDate;
  createdAt: string;
  title: string;
  category: string;
  source: TransactionSource;
  amountUsd: number; // positive = revenue/income, negative = expense/cost
  balanceAfterUsd: number;
  divisionOrAsset?: string | undefined;
}

export interface DivisionMonthlyReport {
  divisionId: string;
  divisionName: string;
  ceoName: string;
  headquarters: string;
  employeesCount: number;
  ceoSalaryUsd: number;
  staffPayrollUsd: number;
  totalPayrollUsd: number;
  monthlyRevenueUsd: number;
  operatingExpensesUsd: number;
  netProfitUsd: number;
  monthlyTargetUsd: number;
  targetMet: boolean;
  performanceNote: string;
}

export interface MonthlyClosingReport {
  id: string;
  year: number;
  month: number;
  monthLabel: string;
  generatedAt: string;
  divisions: DivisionMonthlyReport[];
  totalEmployees: number;
  totalRevenueUsd: number;
  totalOperatingExpensesUsd: number;
  totalPayrollUsd: number;
  extraMonthEventsNetUsd: number;
  netResultUsd: number;
  executiveVerdict: string;
  aiMeta: AiExecutionMeta;
  paidAt?: string | undefined;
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
  calendar: SimCalendarDate;
  cashBalanceUsd: number;
  ledger: FinancialTransaction[];
  pendingMonthlyClosing: MonthlyClosingReport | null;
  closedMonths: MonthlyClosingReport[];
  projects: EmpireProject[];
  personal: PersonalLife;
  finance: FinanceHealth;
  consequenceLog: ConsequenceRecord[];
  pendingConsequences: PendingConsequence[];
  directives: ActiveDirective[];
  recurringFlows: RecurringCashflow[];
  worldFacts: WorldFact[];
  relationships: RelationshipMeters;
  gameOver: { reason: string; at: SimCalendarDate } | null;
}

export type CreditRating = "AAA" | "AA" | "A" | "BBB" | "BB" | "B" | "CCC" | "D";

export interface FinanceHealth {
  creditLimitUsd: number;
  rating: CreditRating;
  daysInDebt: number;
  insolventDays: number;
  interestAccruedUsd: number;
  totalInterestPaidUsd: number;
  forcedSales: number;
}

export type ConsequenceKind =
  | "chat_action"
  | "acquisition"
  | "divestment"
  | "project_done"
  | "project_cancelled"
  | "personal_spend"
  | "executive_change"
  | "payroll"
  | "event_ignored"
  | "finance"
  | "follow_up"
  | "directive"
  | "asset_change"
  | "other";

export interface ConsequenceRecord {
  id: string;
  kind: ConsequenceKind;
  title: string;
  headline: string;
  narrative: string;
  cashDeltaUsd: number;
  reputationDelta: number;
  valuationDeltaPercent: number;
  simDate: SimCalendarDate;
  createdAt: string;
}

export interface PendingConsequence {
  id: string;
  title: string;
  description: string;
  dueOrdinal: number;
  dueDate: SimCalendarDate;
  sourceTitle: string;
}

export interface ActiveDirective {
  id: string;
  title: string;
  description: string;
  scope: string; // "all" or a DivisionId
  payrollModifierPercent: number;
  revenueModifierPercent: number;
  expensesModifierPercent: number;
  monthlyReputationDelta: number;
  createdBy: string;
  startedAt: SimCalendarDate;
  remainingMonths: number | null;
  active: boolean;
}

export interface RecurringCashflow {
  id: string;
  title: string;
  description: string;
  category: string;
  monthlyAmountUsd: number;
  account: "group" | "personal";
  divisionId?: string | undefined;
  remainingMonths: number | null;
  createdBy: string;
  startedAt: SimCalendarDate;
  active: boolean;
}

export type WorldFactCategory =
  "alianca" | "rivalidade" | "politica" | "escandalo" | "pessoal" | "marco" | "segredo";

export interface WorldFact {
  id: string;
  category: WorldFactCategory;
  title: string;
  detail: string;
  createdBy: string;
  simDate: SimCalendarDate;
  pinned: boolean;
}

export interface RelationshipMeters {
  sofiaMood: number; // 0..100
  axionLoyalty: number; // 0..100
  boardConfidence: number; // 0..100
}

export type ProjectKind = "sede" | "construcao" | "campanha" | "tecnologia" | "evento" | "outro";
export type ProjectCompletionEffect = "none" | "set_group_hq" | "set_division_hq";

export interface EmpireProject {
  id: string;
  title: string;
  description: string;
  kind: ProjectKind;
  location?: string | undefined;
  divisionId?: string | undefined;
  totalCostUsd: number;
  paidUsd: number;
  accruedUnpaidUsd: number;
  durationDays: number;
  progressDays: number;
  startedAt: SimCalendarDate;
  expectedEnd: SimCalendarDate;
  completedAt?: SimCalendarDate | undefined;
  status: "building" | "done" | "cancelled";
  requestedBy: string;
  onComplete: ProjectCompletionEffect;
  lastMilestone: number;
}

export type PersonalCategory = "casal" | "sensual" | "compras" | "viagem" | "experiencia" | "outro";

export interface PersonalIdea {
  id: string;
  category: PersonalCategory;
  title: string;
  description: string;
  priceUsd: number;
  durationDays: number;
  withSofia: boolean;
  generatedAt: string;
  imageUrl?: string | undefined;
  imageQuery?: string | undefined;
}

export interface PersonalAsset {
  id: string;
  name: string;
  category: PersonalCategory;
  description: string;
  priceUsd: number;
  acquiredAt: SimCalendarDate;
  imageUrl?: string | undefined;
}

export interface PersonalActivity {
  id: string;
  title: string;
  category: PersonalCategory;
  description: string;
  priceUsd: number;
  durationDays: number;
  progressDays: number;
  startedAt: SimCalendarDate;
  status: "ongoing" | "done";
  payFrom: "personal" | "group";
  withSofia: boolean;
}

export interface PersonalTransaction {
  id: string;
  simDate: SimCalendarDate;
  title: string;
  amountUsd: number;
  balanceAfterUsd: number;
}

export interface PersonalLife {
  cashUsd: number;
  assets: PersonalAsset[];
  activities: PersonalActivity[];
  ledger: PersonalTransaction[];
  ideas: PersonalIdea[];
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
