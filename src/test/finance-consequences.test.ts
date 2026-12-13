import { describe, expect, it } from "vitest";
import { addSimDays } from "@/lib/calendar";
import { applyConsequenceResult } from "@/lib/consequences";
import {
  EVENT_IGNORE_LIMIT_DAYS,
  FORCED_SALE_EVERY_DAYS,
  FORCED_SALE_RECOVERY_RATIO,
  INTEREST_POST_EVERY_DAYS,
  creditBlockMessage,
  creditLimitFor,
  ratingFor,
  tickFinanceDay,
} from "@/lib/finance";
import {
  applyMonthlyUpkeep,
  buyPersonalAsset,
  startProject,
  transferGroupToPersonal,
} from "@/lib/game-actions";
import { createInitialEmpireState } from "@/lib/storage";
import type { CorporateEvent } from "@/lib/types";

describe("finance & consequence rules", () => {
  it("accrues debt interest and posts every 5 days while downgrading rating", () => {
    const s0 = createInitialEmpireState();
    const limit = creditLimitFor(100_000_000_000); // $3B
    let state = {
      ...s0,
      cashBalanceUsd: -2_000_000_000,
      finance: { ...s0.finance, creditLimitUsd: limit },
    };
    const requests = [];

    for (let i = 0; i < INTEREST_POST_EVERY_DAYS; i++) {
      const r = tickFinanceDay(
        { ...state, calendar: addSimDays(state.calendar, 1) },
        100_000_000_000,
      );
      state = r.state;
      requests.push(...r.requests);
    }

    expect(state.finance.daysInDebt).toBe(INTEREST_POST_EVERY_DAYS);
    expect(state.finance.totalInterestPaidUsd).toBeGreaterThan(0);
    expect(state.cashBalanceUsd).toBeLessThan(-2_000_000_000);
    expect(state.finance.rating).toBe(ratingFor(state.cashBalanceUsd, limit));
    expect(requests.some((r) => r.kind === "finance")).toBe(true);
  });

  it("blocks projects and transfers beyond cash + credit limit", () => {
    const s0 = createInitialEmpireState();
    const tight = {
      ...s0,
      cashBalanceUsd: 100_000_000,
      finance: { ...s0.finance, creditLimitUsd: 500_000_000 },
    };

    expect(creditBlockMessage(tight, 700_000_000, "Teste")).not.toBeNull();

    const proj = startProject(tight, {
      title: "Mega Torre",
      description: "Torre bilionária",
      kind: "sede",
      totalCostUsd: 5_000_000_000, // 20% down = $1B > $600M spending power
      durationDays: 100,
      onComplete: "set_group_hq",
      requestedBy: "Axion",
    });
    expect(proj.error).not.toBeNull();
    expect(proj.state.projects).toHaveLength(0);

    const transfer = transferGroupToPersonal(tight, 700_000_000);
    expect(transfer.error).not.toBeNull();
  });

  it("forces liquidation of the largest asset at 55% after 30 insolvent days, then game over when empty", () => {
    const s0 = createInitialEmpireState();
    const limit = creditLimitFor(100_000_000_000); // $3B, insolvency < -$6B
    let state = {
      ...s0,
      cashBalanceUsd: -10_000_000_000,
      finance: { ...s0.finance, creditLimitUsd: limit },
      acquisitions: s0.acquisitions.slice(0, 1),
    };
    const onlyAsset = state.acquisitions[0]!;
    const expectedProceeds = Math.round(
      onlyAsset.marketCapUsd * (onlyAsset.ownershipPercent / 100) * FORCED_SALE_RECOVERY_RATIO,
    );

    // Keep company insolvent by setting huge debt that even liquidation won't clear
    state.cashBalanceUsd = -(expectedProceeds + limit * 4);
    for (let i = 0; i < FORCED_SALE_EVERY_DAYS; i++) {
      state = tickFinanceDay(
        { ...state, calendar: addSimDays(state.calendar, 1) },
        100_000_000_000,
      ).state;
    }

    expect(state.acquisitions).toHaveLength(0);
    expect(state.finance.forcedSales).toBe(1);
    expect(state.gameOver).toBeNull();

    // Another 30 days insolvent with 0 assets -> bankruptcy game over
    for (let i = 0; i < FORCED_SALE_EVERY_DAYS; i++) {
      state = tickFinanceDay(
        { ...state, calendar: addSimDays(state.calendar, 1) },
        100_000_000_000,
      ).state;
    }
    expect(state.gameOver).not.toBeNull();
  });

  it("explodes ignored active events after 12 days", () => {
    const s0 = createInitialEmpireState();
    const ev: CorporateEvent = {
      id: "ev-ignore",
      title: "Greve geral",
      severity: "critico",
      affectedAsset: "Netflix",
      category: "Operação",
      briefing: "Paralisação em curso",
      createdAt: new Date().toISOString(),
      mode: "challenge",
      options: [],
      status: "active",
    };
    let state = { ...s0, events: [ev] };
    const requests = [];

    for (let i = 0; i < EVENT_IGNORE_LIMIT_DAYS; i++) {
      const r = tickFinanceDay(
        { ...state, calendar: addSimDays(state.calendar, 1) },
        500_000_000_000,
      );
      state = r.state;
      requests.push(...r.requests);
    }

    expect(state.events[0]?.status).toBe("resolved");
    expect(state.eventImpactPercent).toBeLessThan(0);
    expect(state.reputationScore).toBeLessThan(s0.reputationScore);
    expect(requests.some((r) => r.kind === "event_ignored")).toBe(true);
  });

  it("schedules follow-ups via applyConsequenceResult and fires them when due", () => {
    const s0 = createInitialEmpireState();
    const applied = applyConsequenceResult(
      s0,
      { kind: "acquisition", title: "Compra X", details: "Detalhes" },
      {
        headline: "Antitruste abre inquérito",
        narrative: "Reguladores anunciaram investigação formal.",
        cashDeltaUsd: -50_000_000,
        reputationDelta: -2,
        valuationDeltaPercent: -0.5,
        followUps: [{ inDays: 3, description: "Audiência no CADE sobre a compra" }],
        reaction: { channel: "axion", content: "Chefe, o pessoal do CADE já ligou." },
      },
    );

    expect(applied.consequenceLog).toHaveLength(1);
    expect(applied.pendingConsequences).toHaveLength(1);
    expect(applied.axionMessages.at(-1)?.proactive).toBe(true);
    expect(applied.cashBalanceUsd).toBe(s0.cashBalanceUsd - 50_000_000);

    let state = applied;
    const dueRequests = [];
    for (let i = 0; i < 3; i++) {
      const r = tickFinanceDay(
        { ...state, calendar: addSimDays(state.calendar, 1) },
        500_000_000_000,
      );
      state = r.state;
      dueRequests.push(...r.requests);
    }
    expect(state.pendingConsequences).toHaveLength(0);
    expect(dueRequests.some((r) => r.kind === "follow_up" && r.isFollowUp)).toBe(true);
  });

  it("charges monthly upkeep for finished buildings and personal assets", () => {
    const s0 = createInitialEmpireState();
    const bought = buyPersonalAsset(s0, {
      name: "Jatinho Gulfstream",
      description: "Jato executivo",
      category: "compras",
      priceUsd: 70_000_000,
      payFrom: "personal",
    }).state;
    const withDoneBuilding = {
      ...bought,
      projects: [
        {
          id: "p1",
          title: "Sede Principal",
          description: "HQ",
          kind: "sede" as const,
          totalCostUsd: 1_000_000_000,
          paidUsd: 1_000_000_000,
          accruedUnpaidUsd: 0,
          durationDays: 10,
          progressDays: 10,
          startedAt: s0.calendar,
          expectedEnd: s0.calendar,
          completedAt: s0.calendar,
          status: "done" as const,
          requestedBy: "Axion",
          onComplete: "set_group_hq" as const,
          lastMilestone: 100,
        },
      ],
    };

    const after = applyMonthlyUpkeep(withDoneBuilding);
    expect(after.cashBalanceUsd).toBeLessThan(withDoneBuilding.cashBalanceUsd);
    expect(after.personal.cashUsd).toBeLessThan(withDoneBuilding.personal.cashUsd);
  });
});
