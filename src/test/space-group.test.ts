import { describe, expect, it } from "vitest";
import { parseCompaniesMarketCapCsv, parseCsvRow } from "@/lib/csv";
import { formatRank, formatUsdCompact } from "@/lib/format";
import { DEFAULT_SPACE_CORE } from "@/lib/storage";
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

describe("Space Group valuation and global ranking engine", () => {
  const globalList: GlobalCompany[] = parseCompaniesMarketCapCsv(SAMPLE_CSV);

  it("computes SOTP + control premium + cross-sector synergies accurately", () => {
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

    const report = computeQuantitativeValuation(DEFAULT_SPACE_CORE, acqs, 60_000_000_000_000);
    expect(report.sumOfPartsUsd).toBeGreaterThan(5_000_000_000_000);
    expect(report.controlPremiumUsd).toBeGreaterThan(0);
    expect(report.synergyPremiumPercent).toBeGreaterThan(10);
    expect(report.aiMarketCapUsd).toBeGreaterThan(report.sumOfPartsUsd);
    expect(report.creditRating).toBe("AAA+");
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
});
