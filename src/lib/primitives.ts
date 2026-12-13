import { formatSimDate } from "./calendar";
import { appendCashTransaction, appendPersonalTransaction } from "./economy";
import { formatUsdCompact } from "./format";
import type {
  ActiveDirective,
  DivisionMonthlyReport,
  EmpireState,
  MonthlyClosingReport,
  RecurringCashflow,
  RelationshipMeters,
  WorldFact,
} from "./types";

export const INITIAL_RELATIONSHIPS: RelationshipMeters = {
  sofiaMood: 88,
  axionLoyalty: 92,
  boardConfidence: 80,
};

export function createInitialRelationships(): RelationshipMeters {
  return { ...INITIAL_RELATIONSHIPS };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function adjustRelationships(
  prev: RelationshipMeters,
  delta: Partial<RelationshipMeters>,
): RelationshipMeters {
  return {
    sofiaMood: Math.round(clamp(prev.sofiaMood + (delta.sofiaMood ?? 0), 0, 100)),
    axionLoyalty: Math.round(clamp(prev.axionLoyalty + (delta.axionLoyalty ?? 0), 0, 100)),
    boardConfidence: Math.round(clamp(prev.boardConfidence + (delta.boardConfidence ?? 0), 0, 100)),
  };
}

function combinedMultiplier(percents: number[]): number {
  const sum = percents.reduce((acc, p) => acc + p, 0);
  return clamp(1 + sum / 100, 0.15, 4);
}

/**
 * Enforces every active directive's percentage modifiers deterministically on the monthly closing report,
 * so a decree like "+30% salários" ALWAYS shows up mathematically on payroll, revenue and expenses.
 */
export function applyDirectivesToMonthlyReport(
  report: MonthlyClosingReport,
  directives: ActiveDirective[],
): MonthlyClosingReport {
  const active = directives.filter((d) => d.active);
  if (active.length === 0) return report;

  const updatedDivisions: DivisionMonthlyReport[] = report.divisions.map((div) => {
    const matching = active.filter((d) => d.scope === "all" || d.scope === div.divisionId);
    if (matching.length === 0) return div;

    const payMult = combinedMultiplier(matching.map((d) => d.payrollModifierPercent));
    const revMult = combinedMultiplier(matching.map((d) => d.revenueModifierPercent));
    const expMult = combinedMultiplier(matching.map((d) => d.expensesModifierPercent));

    const ceoSalaryUsd = Math.round(div.ceoSalaryUsd * payMult);
    const staffPayrollUsd = Math.round(div.staffPayrollUsd * payMult);
    const totalPayrollUsd = ceoSalaryUsd + staffPayrollUsd;
    const monthlyRevenueUsd = Math.round(div.monthlyRevenueUsd * revMult);
    const operatingExpensesUsd = Math.round(div.operatingExpensesUsd * expMult);
    const netProfitUsd = monthlyRevenueUsd - operatingExpensesUsd - totalPayrollUsd;

    const tags = matching.map((d) => d.title).slice(0, 2);
    const suffix =
      payMult !== 1 || revMult !== 1 || expMult !== 1
        ? ` [Diretrizes aplicadas: ${tags.join(", ")}]`
        : "";

    return {
      ...div,
      ceoSalaryUsd,
      staffPayrollUsd,
      totalPayrollUsd,
      monthlyRevenueUsd,
      operatingExpensesUsd,
      netProfitUsd,
      targetMet:
        netProfitUsd >= div.monthlyTargetUsd * 0.85 && div.targetMet
          ? true
          : netProfitUsd >= div.monthlyTargetUsd,
      performanceNote: div.performanceNote.includes("[Diretrizes aplicadas:")
        ? div.performanceNote
        : `${div.performanceNote}${suffix}`,
    };
  });

  const totalRevenueUsd = updatedDivisions.reduce((s, d) => s + d.monthlyRevenueUsd, 0);
  const totalOperatingExpensesUsd = updatedDivisions.reduce(
    (s, d) => s + d.operatingExpensesUsd,
    0,
  );
  const totalPayrollUsd = updatedDivisions.reduce((s, d) => s + d.totalPayrollUsd, 0);
  const netResultUsd = totalRevenueUsd - totalOperatingExpensesUsd - totalPayrollUsd;

  return {
    ...report,
    divisions: updatedDivisions,
    totalRevenueUsd,
    totalOperatingExpensesUsd,
    totalPayrollUsd,
    netResultUsd,
  };
}

/**
 * Settles all active recurring contracts (group and personal), applies monthly directive reputation effects,
 * and ticks down durations on temporary directives and contracts.
 */
export function settleMonthlyPrimitives(prev: EmpireState): {
  state: EmpireState;
  notes: string[];
} {
  let state = prev;
  const notes: string[] = [];

  const nextFlows: RecurringCashflow[] = [];
  for (const flow of state.recurringFlows) {
    if (!flow.active) {
      nextFlows.push(flow);
      continue;
    }
    const amt = Math.round(flow.monthlyAmountUsd);
    if (amt !== 0) {
      if (flow.account === "personal") {
        state = {
          ...state,
          personal: appendPersonalTransaction(
            state.personal,
            state.calendar,
            `Contrato mensal: ${flow.title}`,
            amt,
          ),
        };
      } else {
        const tx = appendCashTransaction(state, {
          title: `Contrato mensal: ${flow.title}`,
          category: flow.category || "Contrato Recorrente",
          source: "recurring",
          amountUsd: amt,
          divisionOrAsset: flow.divisionId,
        });
        state = { ...state, cashBalanceUsd: tx.cashBalanceUsd, ledger: tx.ledger };
      }
      notes.push(
        `${flow.title}: ${amt > 0 ? "+" : ""}${formatUsdCompact(amt)} (${flow.account === "personal" ? "pessoal" : "Space"})`,
      );
    }

    if (flow.remainingMonths !== null) {
      const rem = flow.remainingMonths - 1;
      if (rem <= 0) {
        nextFlows.push({ ...flow, remainingMonths: 0, active: false });
        notes.push(`Contrato encerrado (prazo cumprido): ${flow.title}`);
      } else {
        nextFlows.push({ ...flow, remainingMonths: rem });
      }
    } else {
      nextFlows.push(flow);
    }
  }

  let repDelta = 0;
  const nextDirectives: ActiveDirective[] = [];
  for (const dir of state.directives) {
    if (!dir.active) {
      nextDirectives.push(dir);
      continue;
    }
    repDelta += dir.monthlyReputationDelta;
    if (dir.remainingMonths !== null) {
      const rem = dir.remainingMonths - 1;
      if (rem <= 0) {
        nextDirectives.push({ ...dir, remainingMonths: 0, active: false });
        notes.push(`Diretriz expirada: ${dir.title}`);
      } else {
        nextDirectives.push({ ...dir, remainingMonths: rem });
      }
    } else {
      nextDirectives.push(dir);
    }
  }

  const boardShift =
    state.finance.rating === "D" || state.finance.rating === "CCC"
      ? -6
      : state.finance.rating === "B" || state.finance.rating === "BB"
        ? -2
        : state.cashBalanceUsd > 0
          ? 1
          : 0;

  return {
    state: {
      ...state,
      reputationScore: clamp(Math.round((state.reputationScore + repDelta) * 10) / 10, 0, 100),
      recurringFlows: nextFlows,
      directives: nextDirectives,
      relationships: adjustRelationships(state.relationships, { boardConfidence: boardShift }),
    },
    notes,
  };
}

export function moodLabel(score: number): string {
  if (score >= 85) return "Excelente";
  if (score >= 65) return "Bom";
  if (score >= 45) return "Tenso";
  if (score >= 25) return "Frio / Crítico";
  return "Em ruptura";
}

export function buildPrimitivesPromptContext(
  state: Pick<EmpireState, "directives" | "recurringFlows" | "worldFacts" | "relationships">,
): string {
  const lines: string[] = [];
  const r = state.relationships;
  lines.push(
    `TERMÔMETRO DE RELAÇÕES (use para calibrar seu tom de verdade!): Sofia=${r.sofiaMood}/100 (${moodLabel(r.sofiaMood)}) | Axion=${r.axionLoyalty}/100 (${moodLabel(r.axionLoyalty)}) | Confiança do Conselho=${r.boardConfidence}/100 (${moodLabel(r.boardConfidence)})`,
  );

  const activeDirs = state.directives.filter((d) => d.active);
  lines.push("DIRETRIZES E POLÍTICAS ATIVAS NA SPACE GROUP (use os IDs exatos para revogar):");
  if (activeDirs.length === 0) {
    lines.push("- Nenhuma diretriz especial decretada.");
  } else {
    for (const d of activeDirs.slice(0, 15)) {
      const mods = [
        d.payrollModifierPercent !== 0
          ? `folha ${d.payrollModifierPercent > 0 ? "+" : ""}${d.payrollModifierPercent}%`
          : null,
        d.revenueModifierPercent !== 0
          ? `receita ${d.revenueModifierPercent > 0 ? "+" : ""}${d.revenueModifierPercent}%`
          : null,
        d.expensesModifierPercent !== 0
          ? `custos ${d.expensesModifierPercent > 0 ? "+" : ""}${d.expensesModifierPercent}%`
          : null,
        d.monthlyReputationDelta !== 0
          ? `rep/mês ${d.monthlyReputationDelta > 0 ? "+" : ""}${d.monthlyReputationDelta}`
          : null,
      ]
        .filter(Boolean)
        .join(", ");
      lines.push(
        `- id=${d.id} | escopo=${d.scope} | ${d.title}: ${d.description}${mods ? ` [${mods}]` : ""}${d.remainingMonths !== null ? ` (${d.remainingMonths}m restantes)` : ""}`,
      );
    }
  }

  const activeFlows = state.recurringFlows.filter((f) => f.active);
  if (activeFlows.length > 0) {
    lines.push("CONTRATOS E FLUXOS MENSAIS RECORRENTES (use os IDs exatos para cancelar):");
    for (const f of activeFlows.slice(0, 15)) {
      lines.push(
        `- id=${f.id} | ${f.title} | ${f.monthlyAmountUsd >= 0 ? "+" : ""}${formatUsdCompact(f.monthlyAmountUsd)}/mês (${f.account === "personal" ? "pessoal" : "Space"})${f.remainingMonths !== null ? ` • ${f.remainingMonths}m restantes` : " • indeterminado"}`,
      );
    }
  }

  if (state.worldFacts.length > 0) {
    lines.push("MEMÓRIA VIVA DO UNIVERSO (fatos permanentes que TODOS os personagens lembram):");
    const sortedFacts = [...state.worldFacts].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    for (const fact of sortedFacts.slice(0, 14)) {
      lines.push(
        `- id=${fact.id} | [${fact.category.toUpperCase()}] ${fact.title} (${formatSimDate(fact.simDate)}): ${fact.detail}`,
      );
    }
  }

  return lines.join("\n");
}

export interface LiveNewsItem {
  id: string;
  tag: string;
  text: string;
  tone: "positive" | "negative" | "neutral";
}

/** Builds live wire headlines strictly from real simulation records (zero scripted filler). */
export function buildLiveNewsHeadlines(state: EmpireState): LiveNewsItem[] {
  const items: LiveNewsItem[] = [];

  if (state.finance.insolventDays > 0) {
    items.push({
      id: "news-insolvent",
      tag: "URGENTE",
      text: `Credores pressionam ${state.core.groupName} após ${state.finance.insolventDays} dia(s) de insolvência (nota ${state.finance.rating})`,
      tone: "negative",
    });
  } else if (state.finance.rating === "AAA" || state.finance.rating === "AA") {
    items.push({
      id: "news-rating",
      tag: "MERCADO",
      text: `${state.core.groupName} mantém nota de crédito ${state.finance.rating} com caixa de ${formatUsdCompact(state.cashBalanceUsd)}`,
      tone: "positive",
    });
  }

  for (const c of state.consequenceLog.slice(0, 4)) {
    const tone: LiveNewsItem["tone"] =
      c.cashDeltaUsd + c.reputationDelta * 1e6 + c.valuationDeltaPercent * 1e8 > 0
        ? "positive"
        : c.cashDeltaUsd + c.reputationDelta * 1e6 + c.valuationDeltaPercent * 1e8 < 0
          ? "negative"
          : "neutral";
    items.push({
      id: `news-c-${c.id}`,
      tag: "REPERCUSSÃO",
      text: `${c.headline} (${formatSimDate(c.simDate)})`,
      tone,
    });
  }

  for (const d of state.directives.filter((x) => x.active).slice(0, 3)) {
    items.push({
      id: `news-d-${d.id}`,
      tag: "DECRETO",
      text: `${d.title} em vigor (${d.scope === "all" ? "toda a holding" : d.scope})`,
      tone: "neutral",
    });
  }

  for (const ev of state.events.slice(0, 3)) {
    items.push({
      id: `news-e-${ev.id}`,
      tag: ev.status === "active" ? "AO VIVO" : "MUNDO",
      text: `${ev.title} — ${ev.affectedAsset}`,
      tone:
        ev.severity === "oportunidade"
          ? "positive"
          : ev.severity === "critico"
            ? "negative"
            : "neutral",
    });
  }

  for (const f of state.worldFacts.slice(0, 3)) {
    items.push({
      id: `news-f-${f.id}`,
      tag: f.category.toUpperCase(),
      text: f.title,
      tone: f.category === "escandalo" || f.category === "rivalidade" ? "negative" : "neutral",
    });
  }

  return items.slice(0, 10);
}

export const WORLD_FACT_CATEGORIES = [
  "alianca",
  "rivalidade",
  "politica",
  "escandalo",
  "pessoal",
  "marco",
  "segredo",
] as const;

export const WORLD_FACT_LABELS: Record<WorldFact["category"], string> = {
  alianca: "Aliança",
  rivalidade: "Rivalidade",
  politica: "Política",
  escandalo: "Escândalo",
  pessoal: "Pessoal",
  marco: "Marco",
  segredo: "Segredo",
};
