import { appendCashTransaction } from "./economy";
import { formatUsdCompact } from "./format";
import { simDateToOrdinal } from "./calendar";
import type {
  ConsequenceKind,
  CorporateEvent,
  CreditRating,
  EmpireState,
  FinanceHealth,
} from "./types";

export const DAILY_DEBT_INTEREST_RATE = 0.0006;
export const INTEREST_POST_EVERY_DAYS = 5;
export const INSOLVENCY_LIMIT_MULTIPLIER = 2;
export const FORCED_SALE_EVERY_DAYS = 30;
export const FORCED_SALE_RECOVERY_RATIO = 0.55;
export const EVENT_IGNORE_LIMIT_DAYS = 12;
export const INITIAL_CREDIT_LIMIT_USD = 5_000_000_000;

const RATING_ORDER: CreditRating[] = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC", "D"];

export interface ConsequenceRequest {
  kind: ConsequenceKind;
  title: string;
  details: string;
  isFollowUp?: boolean | undefined;
  followUpId?: string | undefined;
}

export function createInitialFinance(): FinanceHealth {
  return {
    creditLimitUsd: INITIAL_CREDIT_LIMIT_USD,
    rating: "A",
    daysInDebt: 0,
    insolventDays: 0,
    interestAccruedUsd: 0,
    totalInterestPaidUsd: 0,
    forcedSales: 0,
  };
}

export function creditLimitFor(marketCapUsd: number): number {
  if (!Number.isFinite(marketCapUsd) || marketCapUsd <= 0) return INITIAL_CREDIT_LIMIT_USD;
  return Math.max(1_000_000_000, Math.round(marketCapUsd * 0.03));
}

export function ratingFor(cashUsd: number, limitUsd: number): CreditRating {
  const limit = Math.max(1, limitUsd);
  const ratio = cashUsd / limit;
  if (ratio >= 3) return "AAA";
  if (ratio >= 1) return "AA";
  if (ratio >= 0) return "A";
  if (ratio >= -0.25) return "BBB";
  if (ratio >= -0.5) return "BB";
  if (ratio >= -1) return "B";
  if (ratio >= -INSOLVENCY_LIMIT_MULTIPLIER) return "CCC";
  return "D";
}

export function spendingPowerUsd(state: Pick<EmpireState, "cashBalanceUsd" | "finance">): number {
  return Math.max(0, state.cashBalanceUsd + state.finance.creditLimitUsd);
}

export function creditBlockMessage(
  state: Pick<EmpireState, "cashBalanceUsd" | "finance">,
  amountUsd: number,
  what: string,
): string | null {
  if (amountUsd <= 0) return null;
  if (state.cashBalanceUsd - amountUsd >= -state.finance.creditLimitUsd) return null;
  return `Crédito esgotado: "${what}" custa ${formatUsdCompact(amountUsd)}, mas o poder de compra da Space é ${formatUsdCompact(spendingPowerUsd(state))} (caixa + limite de crédito de ${formatUsdCompact(state.finance.creditLimitUsd)}).`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function ignoredEventPenalty(
  event: CorporateEvent,
  marketCapUsd: number,
): { valuationDeltaPercent: number; reputationDelta: number; cashDeltaUsd: number } {
  switch (event.severity) {
    case "critico":
      return {
        valuationDeltaPercent: -2.5,
        reputationDelta: -6,
        cashDeltaUsd: -marketCapUsd * 0.0015,
      };
    case "alto":
      return {
        valuationDeltaPercent: -1.5,
        reputationDelta: -4,
        cashDeltaUsd: -marketCapUsd * 0.0008,
      };
    case "regulatorio":
      return {
        valuationDeltaPercent: -1,
        reputationDelta: -3,
        cashDeltaUsd: -marketCapUsd * 0.001,
      };
    default:
      return { valuationDeltaPercent: -0.4, reputationDelta: -1, cashDeltaUsd: 0 };
  }
}

export interface FinanceTickResult {
  state: EmpireState;
  requests: ConsequenceRequest[];
}

/** One simulated day of financial consequences: debt interest, rating, insolvency, ignored crises, due follow-ups. */
export function tickFinanceDay(prev: EmpireState, marketCapUsd: number): FinanceTickResult {
  if (prev.gameOver) return { state: prev, requests: [] };

  let state = prev;
  const requests: ConsequenceRequest[] = [];
  const limit = creditLimitFor(marketCapUsd);
  const fin: FinanceHealth = { ...prev.finance, creditLimitUsd: limit };
  const oldRating = fin.rating;

  // 1) Debt interest accrues daily and is posted every few days (compounding the debt).
  if (state.cashBalanceUsd < 0) {
    fin.daysInDebt += 1;
    fin.interestAccruedUsd += -state.cashBalanceUsd * DAILY_DEBT_INTEREST_RATE;
  } else {
    fin.daysInDebt = 0;
  }
  const shouldPost =
    fin.interestAccruedUsd > 0 &&
    (fin.daysInDebt % INTEREST_POST_EVERY_DAYS === 0 || state.cashBalanceUsd >= 0);
  if (shouldPost) {
    const interest = Math.round(fin.interestAccruedUsd);
    const tx = appendCashTransaction(state, {
      title: `Juros da dívida (${formatUsdCompact(-Math.min(0, state.cashBalanceUsd))} em aberto)`,
      category: "Dívida & Juros",
      source: "interest",
      amountUsd: -interest,
    });
    state = { ...state, cashBalanceUsd: tx.cashBalanceUsd, ledger: tx.ledger };
    fin.totalInterestPaidUsd += interest;
    fin.interestAccruedUsd = 0;
  }

  // 2) Reputation erodes while the company lives in debt.
  let reputation = state.reputationScore;
  if (state.cashBalanceUsd < -limit && fin.daysInDebt % 5 === 0) reputation -= 1.5;
  else if (state.cashBalanceUsd < 0 && fin.daysInDebt % 10 === 0) reputation -= 0.5;

  // 3) Insolvency: far beyond the credit limit triggers forced liquidation, then collapse.
  if (state.cashBalanceUsd < -limit * INSOLVENCY_LIMIT_MULTIPLIER) {
    fin.insolventDays += 1;
    if (fin.insolventDays === 1) {
      requests.push({
        kind: "finance",
        title: "Space Group entrou em insolvência",
        details: `O caixa chegou a ${formatUsdCompact(state.cashBalanceUsd)}, mais que o dobro do limite de crédito (${formatUsdCompact(limit)}). Os credores deram 30 dias antes de iniciar a liquidação forçada de ativos.`,
      });
    }
    if (fin.insolventDays % FORCED_SALE_EVERY_DAYS === 0) {
      const target = [...state.acquisitions].sort(
        (a, b) => b.marketCapUsd * b.ownershipPercent - a.marketCapUsd * a.ownershipPercent,
      )[0];
      if (!target) {
        return {
          state: {
            ...state,
            finance: { ...fin, rating: "D" },
            reputationScore: clamp(reputation - 20, 0, 100),
            gameOver: {
              reason: `A Space Group faliu: dívida de ${formatUsdCompact(state.cashBalanceUsd)}, sem ativos para liquidar.`,
              at: { ...state.calendar },
            },
          },
          requests,
        };
      }
      const proceeds = Math.round(
        target.marketCapUsd * (target.ownershipPercent / 100) * FORCED_SALE_RECOVERY_RATIO,
      );
      const tx = appendCashTransaction(state, {
        title: `Liquidação forçada pelos credores: ${target.name} (${Math.round(FORCED_SALE_RECOVERY_RATIO * 100)}% do valor)`,
        category: "Liquidação forçada",
        source: "liquidation",
        amountUsd: proceeds,
        divisionOrAsset: target.sector,
      });
      state = {
        ...state,
        acquisitions: state.acquisitions.filter((a) => a.id !== target.id),
        cashBalanceUsd: tx.cashBalanceUsd,
        ledger: tx.ledger,
        lastValuation: null,
      };
      reputation -= 8;
      fin.forcedSales += 1;
      requests.push({
        kind: "finance",
        title: `Credores tomaram ${target.name}`,
        details: `Por estar insolvente há ${fin.insolventDays} dias, a Space perdeu ${target.name} numa venda forçada por ${formatUsdCompact(proceeds)}, bem abaixo do valor de mercado. O caixa agora é ${formatUsdCompact(state.cashBalanceUsd)}.`,
      });
    }
  } else {
    fin.insolventDays = 0;
  }

  // 4) Credit rating.
  fin.rating = ratingFor(state.cashBalanceUsd, limit);
  if (RATING_ORDER.indexOf(fin.rating) > RATING_ORDER.indexOf(oldRating)) {
    requests.push({
      kind: "finance",
      title: `Nota de crédito rebaixada: ${oldRating} → ${fin.rating}`,
      details: `Com o caixa em ${formatUsdCompact(state.cashBalanceUsd)} e limite de crédito de ${formatUsdCompact(limit)}, as agências rebaixaram a Space Group de ${oldRating} para ${fin.rating}.`,
    });
  }

  // 5) Crises that nobody handled escalate and eventually explode.
  let impact = state.eventImpactPercent;
  const nextEvents: CorporateEvent[] = [];
  for (const ev of state.events) {
    if (ev.status !== "active") {
      nextEvents.push(ev);
      continue;
    }
    const ignoredDays = (ev.ignoredDays ?? 0) + 1;
    if (ignoredDays < EVENT_IGNORE_LIMIT_DAYS) {
      nextEvents.push({ ...ev, ignoredDays });
      continue;
    }
    const pen = ignoredEventPenalty(ev, marketCapUsd);
    impact = clamp(Number((impact + pen.valuationDeltaPercent).toFixed(1)), -45, 45);
    reputation += pen.reputationDelta;
    const cash = Math.round(pen.cashDeltaUsd);
    if (cash !== 0) {
      const tx = appendCashTransaction(state, {
        title: `Prejuízo por ignorar: ${ev.title}`,
        category: ev.category,
        source: "world-event",
        amountUsd: cash,
        divisionOrAsset: ev.affectedAsset,
      });
      state = { ...state, cashBalanceUsd: tx.cashBalanceUsd, ledger: tx.ledger };
    }
    nextEvents.push({
      ...ev,
      ignoredDays,
      status: "resolved",
      outcome: {
        headline: `Ignorada: ${ev.title}`,
        narrative: `Ninguém tomou decisão em ${EVENT_IGNORE_LIMIT_DAYS} dias e a situação seguiu sozinha, sem controle.`,
        valuationDeltaPercent: pen.valuationDeltaPercent,
        reputationDelta: pen.reputationDelta,
        cashDeltaUsd: cash,
        cashReason: `Prejuízo por omissão: ${ev.title}`,
        resolvedAt: new Date().toISOString(),
        decisionTaken: "Nenhuma decisão foi tomada (ignorada)",
        aiMeta: { provider: "local-fallback", model: "regra-do-sistema", rotationsTriggered: 0 },
      },
    });
    requests.push({
      kind: "event_ignored",
      title: `Crise ignorada: ${ev.title}`,
      details: `A situação "${ev.title}" (${ev.affectedAsset}, ${ev.severity}) ficou ${EVENT_IGNORE_LIMIT_DAYS} dias sem resposta do CEO. O sistema já aplicou ${pen.valuationDeltaPercent}% de valuation, ${pen.reputationDelta} de reputação e ${formatUsdCompact(cash)} de caixa. Briefing original: ${ev.briefing}`,
    });
  }

  // 6) Scheduled follow-ups that came due.
  const today = simDateToOrdinal(state.calendar);
  const due = state.pendingConsequences.filter((p) => p.dueOrdinal <= today);
  const pending = state.pendingConsequences.filter((p) => p.dueOrdinal > today);
  for (const p of due) {
    requests.push({
      kind: "follow_up",
      title: p.title,
      details: `${p.description} (desdobramento agendado a partir de: ${p.sourceTitle})`,
      isFollowUp: true,
      followUpId: p.id,
    });
  }

  return {
    state: {
      ...state,
      events: nextEvents,
      eventImpactPercent: impact,
      reputationScore: clamp(reputation, 0, 100),
      finance: fin,
      pendingConsequences: pending,
    },
    requests,
  };
}

export function buildFinanceSummary(
  state: Pick<EmpireState, "cashBalanceUsd" | "finance">,
): string {
  const f = state.finance;
  return [
    `Caixa: ${formatUsdCompact(state.cashBalanceUsd)} | Limite de crédito: ${formatUsdCompact(f.creditLimitUsd)} | Nota de crédito: ${f.rating} | Dias em dívida: ${f.daysInDebt} | Dias de insolvência: ${f.insolventDays} | Vendas forçadas já sofridas: ${f.forcedSales}`,
    `REGRA DO SISTEMA: obras, compras e aquisições que ultrapassem o poder de compra (caixa + limite = ${formatUsdCompact(spendingPowerUsd(state))}) são BLOQUEADAS. Dívida paga juros e corrói a reputação; abaixo de -2x o limite a empresa é insolvente e os credores tomam ativos.`,
  ].join("\n");
}
