import type {
  EmpireState,
  FinancialTransaction,
  PersonalLife,
  PersonalTransaction,
  TransactionSource,
} from "./types";

export interface CashTransactionInput {
  title: string;
  category: string;
  source: TransactionSource;
  amountUsd: number;
  divisionOrAsset?: string | undefined;
}

export function appendCashTransaction(
  prev: Pick<EmpireState, "cashBalanceUsd" | "ledger" | "calendar">,
  tx: CashTransactionInput,
): { cashBalanceUsd: number; ledger: FinancialTransaction[] } {
  const rounded = Math.round(tx.amountUsd);
  if (!Number.isFinite(rounded) || rounded === 0) {
    return { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };
  }
  const nextBalance = prev.cashBalanceUsd + rounded;
  const entry: FinancialTransaction = {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 99999)}`,
    simDate: { ...prev.calendar },
    createdAt: new Date().toISOString(),
    title: tx.title,
    category: tx.category,
    source: tx.source,
    amountUsd: rounded,
    balanceAfterUsd: nextBalance,
    divisionOrAsset: tx.divisionOrAsset,
  };
  return {
    cashBalanceUsd: nextBalance,
    ledger: [entry, ...prev.ledger].slice(0, 300),
  };
}

export function appendPersonalTransaction(
  personal: PersonalLife,
  calendar: EmpireState["calendar"],
  title: string,
  amountUsd: number,
): PersonalLife {
  const rounded = Math.round(amountUsd);
  if (!Number.isFinite(rounded) || rounded === 0) return personal;
  const nextCash = personal.cashUsd + rounded;
  const entry: PersonalTransaction = {
    id: `ptx-${Date.now()}-${Math.floor(Math.random() * 99999)}`,
    simDate: { ...calendar },
    title,
    amountUsd: rounded,
    balanceAfterUsd: nextCash,
  };
  return { ...personal, cashUsd: nextCash, ledger: [entry, ...personal.ledger].slice(0, 150) };
}
