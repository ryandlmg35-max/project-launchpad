import { describe, expect, it } from "vitest";
import { applyGameActions, parseGameActions } from "@/lib/game-actions";
import {
  applyDirectivesToMonthlyReport,
  buildLiveNewsHeadlines,
  buildPrimitivesPromptContext,
  settleMonthlyPrimitives,
} from "@/lib/primitives";
import { createInitialEmpireState, parseEmpireStateObject } from "@/lib/storage";
import type { MonthlyClosingReport } from "@/lib/types";

const defaults = {
  esports: { name: "Space Esports", ceoName: "A", ceoTitle: "CEO", headquarters: "São Paulo" },
  entertainment: {
    name: "Space Entertainment",
    ceoName: "B",
    ceoTitle: "CEO",
    headquarters: "Los Angeles",
  },
};

function makeBaseClosingReport(): MonthlyClosingReport {
  return {
    id: "close-test",
    year: 2027,
    month: 1,
    monthLabel: "Janeiro 2027",
    generatedAt: new Date().toISOString(),
    divisions: [
      {
        divisionId: "esports",
        divisionName: "Space Esports",
        ceoName: "A",
        headquarters: "São Paulo",
        employeesCount: 400,
        ceoSalaryUsd: 100_000,
        staffPayrollUsd: 10_000_000,
        totalPayrollUsd: 10_100_000,
        monthlyRevenueUsd: 50_000_000,
        operatingExpensesUsd: 20_000_000,
        netProfitUsd: 19_900_000,
        monthlyTargetUsd: 15_000_000,
        targetMet: true,
        performanceNote: "Mês estável.",
      },
      {
        divisionId: "entertainment",
        divisionName: "Space Entertainment",
        ceoName: "B",
        headquarters: "Los Angeles",
        employeesCount: 8000,
        ceoSalaryUsd: 500_000,
        staffPayrollUsd: 100_000_000,
        totalPayrollUsd: 100_500_000,
        monthlyRevenueUsd: 400_000_000,
        operatingExpensesUsd: 150_000_000,
        netProfitUsd: 149_500_000,
        monthlyTargetUsd: 120_000_000,
        targetMet: true,
        performanceNote: "Bilheteria forte.",
      },
    ],
    totalEmployees: 8400,
    totalRevenueUsd: 450_000_000,
    totalOperatingExpensesUsd: 170_000_000,
    totalPayrollUsd: 110_600_000,
    extraMonthEventsNetUsd: 0,
    netResultUsd: 169_400_000,
    executiveVerdict: "Mês positivo.",
    aiMeta: { provider: "gemini-pool", model: "gemini-3-flash-preview", rotationsTriggered: 0 },
  };
}

describe("universal free-form primitives", () => {
  it("enacts a salary directive and mathematically enforces it on monthly payroll", () => {
    const s0 = createInitialEmpireState();
    const actions = parseGameActions([
      {
        type: "enact_directive",
        title: "Aumento salarial geral de 30%",
        description: "Todos os funcionários e CEOs recebem +30%.",
        scope: "all",
        payrollModifierPercent: 30,
        monthlyReputationDelta: 2,
      },
      {
        type: "enact_directive",
        title: "Campanha agressiva Esports",
        description: "Aumenta receita da divisão de Esports em 20%.",
        scope: "esports",
        revenueModifierPercent: 20,
      },
    ]);
    expect(actions).toHaveLength(2);

    const applied = applyGameActions(s0, actions, {
      requestedBy: "Axion",
      divisionDefaults: defaults,
    });
    expect(applied.state.directives).toHaveLength(2);

    const base = makeBaseClosingReport();
    const adjusted = applyDirectivesToMonthlyReport(base, applied.state.directives);
    const esp = adjusted.divisions.find((d) => d.divisionId === "esports")!;
    const ent = adjusted.divisions.find((d) => d.divisionId === "entertainment")!;

    expect(esp.staffPayrollUsd).toBe(13_000_000);
    expect(esp.monthlyRevenueUsd).toBe(60_000_000);
    expect(ent.staffPayrollUsd).toBe(130_000_000);
    expect(ent.monthlyRevenueUsd).toBe(400_000_000); // untouched by esports-only directive
    expect(adjusted.totalPayrollUsd).toBe(esp.totalPayrollUsd + ent.totalPayrollUsd);
    expect(adjusted.netResultUsd).toBe(
      adjusted.totalRevenueUsd - adjusted.totalOperatingExpensesUsd - adjusted.totalPayrollUsd,
    );
  });

  it("settles recurring group and personal contracts and expires finite ones", () => {
    const s0 = createInitialEmpireState();
    const actions = parseGameActions([
      {
        type: "add_recurring_flow",
        title: "Patrocínio Global Red Bull",
        description: "Contrato anual de patrocínio.",
        category: "Patrocínio",
        monthlyAmountUsd: 50_000_000,
        account: "group",
        durationMonths: 1,
      },
      {
        type: "add_recurring_flow",
        title: "Segurança privada 24h",
        description: "Equipe pessoal do Ryan e da Sofia.",
        category: "Segurança",
        monthlyAmountUsd: -500_000,
        account: "personal",
        durationMonths: null,
      },
    ]);
    const afterAdd = applyGameActions(s0, actions, {
      requestedBy: "Axion",
      divisionDefaults: defaults,
    }).state;

    const settled = settleMonthlyPrimitives(afterAdd);
    expect(settled.state.cashBalanceUsd).toBe(s0.cashBalanceUsd + 50_000_000);
    expect(settled.state.personal.cashUsd).toBe(s0.personal.cashUsd - 500_000);
    const rb = settled.state.recurringFlows.find((f) => f.title.includes("Red Bull"))!;
    const sec = settled.state.recurringFlows.find((f) => f.title.includes("Segurança"))!;
    expect(rb.active).toBe(false);
    expect(sec.active).toBe(true);
  });

  it("creates, updates and closes a proprietary company directly from chat actions", () => {
    const s0 = createInitialEmpireState();
    const created = applyGameActions(
      s0,
      parseGameActions([
        {
          type: "create_asset",
          name: "Space Air",
          sector: "Automotivo & Mobilidade",
          country: "Brazil",
          startupCostUsd: 300_000_000,
          initialValuationUsd: 600_000_000,
          notes: "Companhia aérea privada de luxo.",
        },
      ]),
      { requestedBy: "Axion", divisionDefaults: defaults },
    );

    expect(created.errors).toHaveLength(0);
    expect(created.state.cashBalanceUsd).toBe(s0.cashBalanceUsd - 300_000_000);
    expect(created.state.acquisitions.some((a) => a.name === "Space Air")).toBe(true);

    const closed = applyGameActions(
      created.state,
      parseGameActions([
        {
          type: "update_asset",
          assetNameOrId: "Space Air",
          closeAsset: true,
          closeProceedsUsd: 450_000_000,
        },
      ]),
      { requestedBy: "Conselho", divisionDefaults: defaults },
    );
    expect(closed.state.acquisitions.some((a) => a.name === "Space Air")).toBe(false);
    expect(closed.state.cashBalanceUsd).toBe(s0.cashBalanceUsd + 150_000_000);
  });

  it("records world facts, clamps relationships, feeds AI context and live news", () => {
    const s0 = createInitialEmpireState();
    const res = applyGameActions(
      s0,
      parseGameActions([
        {
          type: "record_fact",
          category: "rivalidade",
          title: "Guerra aberta com a Disney",
          detail: "A disputa por direitos esportivos virou confronto direto.",
          pinned: true,
        },
        {
          type: "adjust_relationship",
          sofiaMoodDelta: 25,
          axionLoyaltyDelta: -10,
          boardConfidenceDelta: -5,
        },
      ]),
      { requestedBy: "Sofia", divisionDefaults: defaults },
    );

    expect(res.state.worldFacts).toHaveLength(1);
    expect(res.state.relationships.sofiaMood).toBe(100);
    expect(res.state.relationships.axionLoyalty).toBe(82);

    const prompt = buildPrimitivesPromptContext(res.state);
    expect(prompt).toContain("Guerra aberta com a Disney");
    expect(prompt).toContain("Sofia=100/100");

    const news = buildLiveNewsHeadlines(res.state);
    expect(news.some((n) => n.text.includes("Guerra aberta com a Disney"))).toBe(true);
  });

  it("migrates legacy saved states missing new primitive fields safely", () => {
    const legacy = { ...createInitialEmpireState() } as Record<string, unknown>;
    delete legacy["directives"];
    delete legacy["recurringFlows"];
    delete legacy["worldFacts"];
    delete legacy["relationships"];

    const migrated = parseEmpireStateObject(legacy);
    expect(migrated).not.toBeNull();
    expect(migrated?.directives).toEqual([]);
    expect(migrated?.recurringFlows).toEqual([]);
    expect(migrated?.worldFacts).toEqual([]);
    expect(migrated?.relationships.sofiaMood).toBe(88);
  });
});
