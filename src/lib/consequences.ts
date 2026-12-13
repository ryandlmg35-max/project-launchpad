import { simDateToOrdinal, addSimDays } from "./calendar";
import { appendCashTransaction } from "./economy";
import type { ConsequenceRequest } from "./finance";
import { adjustRelationships } from "./primitives";
import type {
  ConsequenceRecord,
  EmpireState,
  PendingConsequence,
  RelationshipMeters,
  WorldFact,
  WorldFactCategory,
} from "./types";

export interface ConsequenceResult {
  headline: string;
  narrative: string;
  cashDeltaUsd: number;
  reputationDelta: number;
  valuationDeltaPercent: number;
  followUps: Array<{ inDays: number; description: string }>;
  reaction: { channel: "axion" | "sofia"; content: string } | null;
  newFact?: { category: WorldFactCategory; title: string; detail: string } | null | undefined;
  relationshipDelta?: Partial<RelationshipMeters> | null | undefined;
}

const MAX_PENDING = 15;

export function applyConsequenceResult(
  prev: EmpireState,
  req: ConsequenceRequest,
  res: ConsequenceResult,
): EmpireState {
  const cash = Math.round(res.cashDeltaUsd);
  const tx =
    cash !== 0
      ? appendCashTransaction(prev, {
          title: res.headline,
          category: "Consequência",
          source: "consequence",
          amountUsd: cash,
        })
      : { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };

  const record: ConsequenceRecord = {
    id: `cons-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    kind: req.kind,
    title: req.title,
    headline: res.headline,
    narrative: res.narrative,
    cashDeltaUsd: cash,
    reputationDelta: res.reputationDelta,
    valuationDeltaPercent: res.valuationDeltaPercent,
    simDate: { ...prev.calendar },
    createdAt: new Date().toISOString(),
  };

  const today = simDateToOrdinal(prev.calendar);
  const newPending: PendingConsequence[] = req.isFollowUp
    ? []
    : res.followUps.map((f, i) => ({
        id: `pend-${Date.now()}-${i}-${Math.floor(Math.random() * 9999)}`,
        title: f.description.slice(0, 90),
        description: f.description,
        dueOrdinal: today + Math.max(1, Math.round(f.inDays)),
        dueDate: addSimDays(prev.calendar, Math.max(1, Math.round(f.inDays))),
        sourceTitle: req.title,
      }));

  const nextAxion = [...prev.axionMessages];
  const nextSofia = [...prev.sofiaMessages];
  if (res.reaction) {
    const msg = {
      id: `react-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      role: "assistant" as const,
      speaker:
        res.reaction.channel === "axion"
          ? "Axion — Braço Direito & Fixer"
          : "Sofia — Esposa & Co-CEO",
      content: res.reaction.content,
      timestamp: new Date().toISOString(),
      proactive: true,
    };
    if (res.reaction.channel === "axion") nextAxion.push(msg);
    else nextSofia.push(msg);
  }

  const nextFacts: WorldFact[] = [...prev.worldFacts];
  if (
    res.newFact &&
    !nextFacts.some((f) => f.title.toLowerCase() === res.newFact!.title.toLowerCase())
  ) {
    nextFacts.unshift({
      id: `fact-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      category: res.newFact.category,
      title: res.newFact.title,
      detail: res.newFact.detail,
      createdBy: "Motor de Consequências",
      simDate: { ...prev.calendar },
      pinned: false,
    });
  }

  return {
    ...prev,
    cashBalanceUsd: tx.cashBalanceUsd,
    ledger: tx.ledger,
    reputationScore: Math.min(100, Math.max(0, prev.reputationScore + res.reputationDelta)),
    eventImpactPercent: Number(
      Math.min(45, Math.max(-45, prev.eventImpactPercent + res.valuationDeltaPercent)).toFixed(1),
    ),
    lastValuation: res.valuationDeltaPercent !== 0 ? null : prev.lastValuation,
    consequenceLog: [record, ...prev.consequenceLog].slice(0, 60),
    pendingConsequences: [...prev.pendingConsequences, ...newPending]
      .sort((a, b) => a.dueOrdinal - b.dueOrdinal)
      .slice(0, MAX_PENDING),
    worldFacts: nextFacts.slice(0, 50),
    relationships: res.relationshipDelta
      ? adjustRelationships(prev.relationships, res.relationshipDelta)
      : prev.relationships,
    axionMessages: nextAxion.slice(-35),
    sofiaMessages: nextSofia.slice(-35),
  };
}
