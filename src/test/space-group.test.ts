import { describe, expect, it } from "vitest";
import { maskApiKey, parseApiKeysInput } from "@/lib/ai-keys";
import { parseCompaniesMarketCapCsv, parseCsvRow } from "@/lib/csv";
import { buildSpaceDivisions, classifyCompanyDivision } from "@/lib/divisions";
import { formatRank, formatUsdCompact } from "@/lib/format";
import { createInitialEmpireState, DEFAULT_SPACE_CORE } from "@/lib/storage";
import type { AcquiredCompany, GlobalCompany } from "@/lib/types";
import {
  buildGlobalRanking,
  computeQuantitativeValuation,
  simulateAcquisitionImpact,
} from "@/lib/valuation-math";

const SAMPLE_CSV = [
  '"Rank","Name","Symbol","marketcap","price (USD)","country"',
  '"1","Apple","AAPL","4921323159552","338.65","United States"',
  '"2","Microsoft","MSFT","3266857140224","439.91","United States"',
  '"3","Alphabet (Google)","GOOG","3255450992640","264.8","United States"',
  '"4","NVIDIA","NVDA","3060719943680","127.53","United States"',
  '"5","Invalid Zero Co","ZERO","0","10.00","Japan"',
].join("\n");

describe("CompaniesMarketCap CSV parser", () => {
  it("parses quoted rows with embedded commas", () => {
    expect(parseCsvRow('"10","JBS, Inc.","JBS","41117044736","12.5","Brazil"')).toEqual([
      "10",
      "JBS, Inc.",
      "JBS",
      "41117044736",
      "12.5",
      "Brazil",
    ]);
  });

  it("extracts valid companies and skips zero market cap rows", () => {
    const companies = parseCompaniesMarketCapCsv(SAMPLE_CSV);
    expect(companies).toHaveLength(4);
    expect(companies[0]?.name).toBe("Apple");
    expect(companies[0]?.marketCapUsd).toBe(4921323159552);
    expect(companies[3]?.sector).toBe("Semicondutores & Hardware");
  });
});

describe("Multi-key AI parser & masking", () => {
  it("splits concatenated AQ. keys automatically without losing characters", () => {
    const k1 = "AQ.FakeKeyAlpha111111111111111111111111111111111111";
    const k2 = "AQ.FakeKeyBeta2222222222222222222222222222222222222";
    const parsed = parseApiKeysInput(`${k1}${k2}`);
    expect(parsed).toEqual([k1, k2]);
    expect(maskApiKey(k1)).toContain("AQ.FakeK");
    expect(maskApiKey(k1)).toContain("••••");
  });
});

describe("Space Group initial empire and valuation engine", () => {
  const globalList: GlobalCompany[] = parseCompaniesMarketCapCsv(SAMPLE_CSV);

  it("preloads Space Esports origin and all 13 Space Group subsidiaries and proprietary brands", () => {
    const empire = createInitialEmpireState();
    expect(empire.core.sector).toBe("Esports & Gaming");
    expect(empire.core.tagline).toContain("Free Fire");
    expect(empire.acquisitions).toHaveLength(13);
    expect(empire.axionMessages.length).toBeGreaterThan(0);
    expect(empire.sofiaMessages.length).toBeGreaterThan(0);
    const names = empire.acquisitions.map((a) => a.name);
    expect(names).toContain("Netflix");
    expect(names).toContain("Marvel Studios");
    expect(names).toContain("Blumhouse Productions");
    expect(names).toContain("WhatsApp");
    expect(names).toContain("Instagram");
    expect(names).toContain("Canal Space");
    expect(names).toContain("SBT Games");
    expect(names).toContain("Golden State Warriors (NBA)");
    expect(names).toContain("Dallas Cowboys (NFL)");
    expect(names).toContain("Arsenal FC (Futebol)");
    expect(names).toContain("Space Wear (Marca de Roupas)");
    expect(names).toContain("Space Drinks (Bebidas Próprias)");
    expect(names).toContain("Space Chocolates (Marca Própria)");
  });

  it("computes SOTP + control premium + cross-sector synergies + event impact", () => {
    const acqs: AcquiredCompany[] = [
      {
        id: "nvda",
        name: "NVIDIA",
        symbol: "NVDA",
        country: "United States",
        sector: "Semicondutores & Hardware",
        marketCapUsd: 3_060_719_943_680,
        priceUsd: 127.53,
        ownershipPercent: 100,
        acquiredAt: "2026-12-12T00:00:00.000Z",
        paidValuationUsd: 3_060_719_943_680,
        source: "companiesmarketcap-live",
        originalGlobalRank: 4,
      },
      {
        id: "msft",
        name: "Microsoft",
        symbol: "MSFT",
        country: "United States",
        sector: "Tecnologia & IA",
        marketCapUsd: 3_266_857_140_224,
        priceUsd: 439.91,
        ownershipPercent: 60,
        acquiredAt: "2026-12-12T00:00:00.000Z",
        paidValuationUsd: 1_960_114_284_134,
        source: "companiesmarketcap-live",
        originalGlobalRank: 2,
      },
    ];

    const baseReport = computeQuantitativeValuation(
      DEFAULT_SPACE_CORE,
      acqs,
      60_000_000_000_000,
      0,
    );
    const boostedReport = computeQuantitativeValuation(
      DEFAULT_SPACE_CORE,
      acqs,
      60_000_000_000_000,
      5,
    );
    expect(baseReport.sumOfPartsUsd).toBeGreaterThan(5_000_000_000_000);
    expect(baseReport.aiMarketCapUsd).toBeGreaterThan(baseReport.sumOfPartsUsd);
    expect(boostedReport.aiMarketCapUsd).toBeGreaterThan(baseReport.aiMarketCapUsd);
    expect(baseReport.creditRating).toBe("AAA+");
  });

  it("ranks Space Group at #1 when surpassing Apple and supports absorption mode", () => {
    const acqs: AcquiredCompany[] = [
      {
        id: "aapl",
        name: "Apple",
        symbol: "AAPL",
        country: "United States",
        sector: "Tecnologia & IA",
        marketCapUsd: 4_921_323_159_552,
        priceUsd: 338.65,
        ownershipPercent: 100,
        acquiredAt: "2026-12-12T00:00:00.000Z",
        paidValuationUsd: 4_921_323_159_552,
        source: "companiesmarketcap-live",
        originalGlobalRank: 1,
      },
    ];

    const val = computeQuantitativeValuation(DEFAULT_SPACE_CORE, acqs, 60_000_000_000_000);
    const holdingMode = buildGlobalRanking(
      globalList,
      "Space Group",
      val.aiMarketCapUsd,
      acqs,
      false,
    );
    expect(holdingMode.spaceGroupRank).toBe(1);
    expect(holdingMode.entries.some((e) => e.symbol === "AAPL" && e.ownedPercent === 100)).toBe(
      true,
    );

    const monopolyMode = buildGlobalRanking(
      globalList,
      "Space Group",
      val.aiMarketCapUsd,
      acqs,
      true,
    );
    expect(monopolyMode.spaceGroupRank).toBe(1);
    expect(monopolyMode.entries.some((e) => e.symbol === "AAPL")).toBe(false);
  });

  it("projects rank improvement before acquiring a company", () => {
    const msft = globalList[1];
    expect(msft).toBeDefined();
    if (!msft) return;
    const sim = simulateAcquisitionImpact(
      DEFAULT_SPACE_CORE,
      [],
      msft,
      100,
      globalList,
      60_000_000_000_000,
      false,
    );
    expect(sim.currentRank).toBe(5);
    expect(sim.projectedRank).toBeLessThan(sim.currentRank);
    expect(sim.rankGain).toBeGreaterThan(0);
  });

  it("formats USD compact and rank labels cleanly", () => {
    expect(formatUsdCompact(4_921_323_159_552)).toBe("$4.92 T");
    expect(formatUsdCompact(25_000_000_000)).toBe("$25.00 B");
    expect(formatRank(1)).toBe("#1");
  });

  it("organizes Space Group into separated divisions with CEOs, HQs, and accurate market caps", () => {
    const empire = createInitialEmpireState();
    const divs = buildSpaceDivisions({
      core: empire.core,
      acquisitions: empire.acquisitions,
      divisionOverrides: {
        esports: {
          ceoName: "Ryan",
          ceoTitle: "CEO — Space Esports",
          headquarters: "São Paulo, Brasil",
        },
      },
      synergyMultiplierRatio: 1.2,
    });

    expect(divs.length).toBe(6);
    const byId = new Map(divs.map((d) => [d.id, d]));

    const esports = byId.get("esports");
    expect(esports?.ceoName).toBe("Ryan");
    expect(esports?.assets.some((a) => a.symbol === "SPACE")).toBe(true);
    expect(esports?.assets.some((a) => a.name === "SBT Games")).toBe(true);

    const sports = byId.get("sports");
    expect(sports?.assets).toHaveLength(3);
    expect(sports?.totalMarketCapUsd).toBe(35_900_000_000);

    const fashion = byId.get("fashion");
    expect(fashion?.assets.some((a) => a.name.includes("Space Wear"))).toBe(true);

    const food = byId.get("food-beverage");
    expect(food?.assets).toHaveLength(2);

    expect(
      classifyCompanyDivision({
        id: "nke",
        name: "Nike",
        symbol: "NKE",
        sector: "Consumo, Luxo & Mídia",
      }),
    ).toBe("fashion");
    expect(
      classifyCompanyDivision({
        id: "nvda",
        name: "NVIDIA",
        symbol: "NVDA",
        sector: "Semicondutores & Hardware",
      }),
    ).toBe("tech-ai");
  });
});
