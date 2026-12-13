import { describe, expect, it } from "vitest";
import { addSimDays } from "@/lib/calendar";
import {
  applyGameActions,
  buyPersonalAsset,
  parseGameActions,
  sellPersonalAsset,
  startProject,
  tickWorldDay,
  transferGroupToPersonal,
} from "@/lib/game-actions";
import { normalizePhotoQuery } from "@/lib/lifestyle-shop.server";
import { createInitialEmpireState } from "@/lib/storage";

const defaults = {
  esports: { name: "Esports", ceoName: "A", ceoTitle: "CEO", headquarters: "São Paulo" },
};

describe("game actions", () => {
  it("drops invalid actions but keeps valid ones", () => {
    const out = parseGameActions([
      {
        type: "start_project",
        title: "Sede",
        description: "Nova sede",
        totalCostUsd: 1_000_000,
        durationDays: 30,
      },
      { type: "start_project", title: "x" },
      { type: "bogus" },
    ]);
    expect(out).toHaveLength(1);
  });

  it("charges a 20% down payment when a project starts", () => {
    const s0 = createInitialEmpireState();
    const res = startProject(s0, {
      title: "Sede Principal",
      description: "HQ",
      kind: "sede",
      location: "Av. Paulista, São Paulo",
      totalCostUsd: 1_000_000_000,
      durationDays: 100,
      onComplete: "set_group_hq",
      requestedBy: "Axion",
    });
    expect(res.error).toBeNull();
    expect(res.state.cashBalanceUsd).toBe(s0.cashBalanceUsd - 200_000_000);
    expect(res.state.projects[0]?.status).toBe("building");
  });

  it("finishes a project after its duration, pays everything once and moves the HQ", () => {
    const s0 = createInitialEmpireState();
    let state = startProject(s0, {
      title: "Sede Principal",
      description: "HQ",
      kind: "sede",
      location: "Av. Paulista, São Paulo",
      totalCostUsd: 1_000_000_000,
      durationDays: 12,
      onComplete: "set_group_hq",
      requestedBy: "Axion",
    }).state;
    let triggers = 0;
    for (let i = 0; i < 12; i++) {
      const r = tickWorldDay({ ...state, calendar: addSimDays(state.calendar, 1) }, defaults);
      state = r.state;
      triggers += r.triggers.length;
    }
    const p = state.projects[0]!;
    expect(p.status).toBe("done");
    expect(p.paidUsd).toBe(1_000_000_000);
    expect(state.cashBalanceUsd).toBe(s0.cashBalanceUsd - 1_000_000_000);
    expect(state.core.headquarters).toBe("Av. Paulista, São Paulo");
    expect(triggers).toBeGreaterThan(0);
  });

  it("refuses personal purchases without personal balance", () => {
    const s0 = createInitialEmpireState();
    const res = applyGameActions(
      s0,
      [
        {
          type: "personal_purchase",
          name: "Iate",
          description: "Iate enorme",
          category: "compras",
          priceUsd: 5_000_000_000,
          payFrom: "personal",
        },
      ],
      { requestedBy: "Sofia", divisionDefaults: defaults },
    );
    expect(res.errors).toHaveLength(1);
    expect(res.state.personal.assets).toHaveLength(0);
  });

  it("transfers from group cash to personal cash", () => {
    const s0 = createInitialEmpireState();
    const res = transferGroupToPersonal(s0, 1_000_000);
    expect(res.state.cashBalanceUsd).toBe(s0.cashBalanceUsd - 1_000_000);
    expect(res.state.personal.cashUsd).toBe(s0.personal.cashUsd + 1_000_000);
  });

  it("preserves photo URL on personal asset purchase, sells at 78%, and normalizes photo queries", () => {
    const s0 = createInitialEmpireState();
    const bought = buyPersonalAsset(s0, {
      name: "Bugatti W16 Mistral (Chassis Exclusivo)",
      description: "Roadster W16",
      category: "compras",
      priceUsd: 5_000_000,
      payFrom: "personal",
      imageUrl: "https://upload.wikimedia.org/example-mistral.jpg",
    });
    expect(bought.error).toBeNull();
    const asset = bought.state.personal.assets[0]!;
    expect(asset.imageUrl).toBe("https://upload.wikimedia.org/example-mistral.jpg");

    const sold = sellPersonalAsset(bought.state, asset.id);
    expect(sold.error).toBeNull();
    expect(sold.state.personal.assets).toHaveLength(0);
    expect(sold.state.personal.cashUsd).toBe(s0.personal.cashUsd - 5_000_000 + 3_900_000);

    expect(normalizePhotoQuery("Bugatti W16 Mistral (Chassis Exclusivo)")).toBe(
      "Bugatti W16 Mistral",
    );
    expect(normalizePhotoQuery("Penthouse Triplex no 220 Central Park South, NY")).toBe(
      "220 Central Park South, NY",
    );
  });
});
