import type {
  AIValuationReport,
  AcquiredCompany,
  GlobalCompany,
  RankingEntry,
  SpaceCoreConfig,
} from "./types";

/**
 * Pure mathematical Sum-of-the-Parts (SOTP) baseline calculator.
 * Contains ZERO pre-programmed synergy stories, fake risks, or hardcoded M&A targets:
 * all qualitative valuation analysis, synergy multipliers, risks, and recommendations
 * are established exclusively by the live AI analyzing the current empire state.
 */
export function computeQuantitativeValuation(
  core: SpaceCoreConfig,
  acquisitions: AcquiredCompany[],
  totalTop100MarketCapUsd: number,
  eventImpactPercent = 0,
  fallbackReason?: string,
): AIValuationReport {
  const spaceCoreValueUsd = Math.max(
    0,
    Number.isFinite(core.baseValuationUsd) ? core.baseValuationUsd : 0,
  );

  let acquiredStakesValueUsd = 0;
  let fullMonopolies = 0;
  let majorityControls = 0;

  const sectors = new Set<string>([core.sector || "Esports & Gaming"]);
  const countries = new Set<string>();
  if (core.headquarters) countries.add(core.headquarters);

  for (const company of acquisitions) {
    const mcap = Math.max(0, Number.isFinite(company.marketCapUsd) ? company.marketCapUsd : 0);
    const pct = Math.min(
      100,
      Math.max(0, Number.isFinite(company.ownershipPercent) ? company.ownershipPercent : 0),
    );
    acquiredStakesValueUsd += mcap * (pct / 100);

    if (pct >= 100) fullMonopolies++;
    else if (pct >= 51) majorityControls++;

    if (company.sector) sectors.add(company.sector);
    if (company.country) countries.add(company.country);
  }

  const sumOfPartsUsd = spaceCoreValueUsd + acquiredStakesValueUsd;
  const clampedEventImpact = Number(
    Math.min(
      45,
      Math.max(-45, Number.isFinite(eventImpactPercent) ? eventImpactPercent : 0),
    ).toFixed(1),
  );
  const aiMarketCapUsd = Math.max(
    Math.round(sumOfPartsUsd * 0.4),
    Math.round(sumOfPartsUsd * (1 + clampedEventImpact / 100)),
  );

  const benchmarkPool = Math.max(totalTop100MarketCapUsd, 45_000_000_000_000);
  const globalDominanceSharePercent = Number(
    Math.min(100, (aiMarketCapUsd / benchmarkPool) * 100).toFixed(2),
  );

  const scaleScore = Math.min(45, (Math.log10(Math.max(aiMarketCapUsd, 1e9)) - 9) * 10.5);
  const controlScore = Math.min(25, fullMonopolies * 3.5 + majorityControls * 2);
  const sectorScore = Math.min(20, sectors.size * 2.8);
  const geoScore = Math.min(10, countries.size * 2);
  const monopolyIndex = Math.round(
    Math.min(100, Math.max(5, scaleScore + controlScore + sectorScore + geoScore)),
  );

  const creditRating =
    aiMarketCapUsd >= 3_000_000_000_000
      ? "AAA+"
      : aiMarketCapUsd >= 1_000_000_000_000
        ? "AAA"
        : aiMarketCapUsd >= 300_000_000_000
          ? "AA+"
          : aiMarketCapUsd >= 80_000_000_000
            ? "AA"
            : aiMarketCapUsd >= 20_000_000_000
              ? "A+"
              : "A";

  return {
    engine: "quantitative-engine",
    modelLabel: "Soma das Partes (Aguardando Avaliação IA)",
    generatedAt: new Date().toISOString(),
    spaceCoreValueUsd,
    acquiredStakesValueUsd,
    sumOfPartsUsd,
    controlPremiumUsd: 0,
    synergyPremiumPercent: 0,
    synergyPremiumUsd: 0,
    eventImpactPercent: clampedEventImpact,
    aiMarketCapUsd,
    monopolyIndex,
    creditRating,
    globalDominanceSharePercent,
    executiveSummary: "",
    synergyDrivers: [],
    riskFactors: [],
    recommendedTargets: [],
    fallbackReason,
  };
}

export interface RankedGlobalResult {
  entries: RankingEntry[];
  spaceGroupRank: number;
  companyAbove: RankingEntry | null;
  companyBelow: RankingEntry | null;
  gapToNextUsd: number;
  gapToFirstUsd: number;
}

export function buildGlobalRanking(
  globalCompanies: GlobalCompany[],
  spaceGroupName: string,
  spaceGroupMarketCapUsd: number,
  acquisitions: AcquiredCompany[],
  absorbFullAcquisitions: boolean,
): RankedGlobalResult {
  const ownedBySymbol = new Map<string, AcquiredCompany>();
  const ownedByName = new Map<string, AcquiredCompany>();

  for (const acq of acquisitions) {
    if (acq.symbol && acq.symbol !== "N/A") {
      ownedBySymbol.set(acq.symbol.toUpperCase(), acq);
    }
    ownedByName.set(acq.name.toLowerCase(), acq);
  }

  const entries: RankingEntry[] = [];

  for (const company of globalCompanies) {
    const owned =
      ownedBySymbol.get(company.symbol.toUpperCase()) ??
      ownedByName.get(company.name.toLowerCase());
    const ownedPercent = owned?.ownershipPercent ?? 0;
    const isAbsorbed = absorbFullAcquisitions && ownedPercent >= 100;

    if (isAbsorbed) {
      continue;
    }

    entries.push({
      rank: 0,
      originalRank: company.rank,
      id: company.id,
      name: company.name,
      symbol: company.symbol,
      marketCapUsd: company.marketCapUsd,
      priceUsd: company.priceUsd,
      country: company.country,
      sector: company.sector,
      isSpaceGroup: false,
      ownedPercent,
      isAbsorbedSubsidiary: false,
      source: company.source,
    });
  }

  const spaceEntry: RankingEntry = {
    rank: 0,
    originalRank: null,
    id: "space-group-holding",
    name: spaceGroupName,
    symbol: "SPACE",
    marketCapUsd: Math.max(0, spaceGroupMarketCapUsd),
    priceUsd: null,
    country: "Global",
    sector: "Conglomerado Global & Holding",
    isSpaceGroup: true,
    ownedPercent: 100,
    isAbsorbedSubsidiary: false,
    source: "manual",
  };

  entries.push(spaceEntry);
  entries.sort((a, b) => {
    if (b.marketCapUsd !== a.marketCapUsd) {
      return b.marketCapUsd - a.marketCapUsd;
    }
    if (a.isSpaceGroup !== b.isSpaceGroup) {
      return a.isSpaceGroup ? -1 : 1;
    }
    return (a.originalRank ?? 999999) - (b.originalRank ?? 999999);
  });

  let spaceIdx = 0;
  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    if (!item) continue;
    item.rank = i + 1;
    if (item.isSpaceGroup) {
      spaceIdx = i;
    }
  }

  const companyAbove = spaceIdx > 0 ? (entries[spaceIdx - 1] ?? null) : null;
  const companyBelow = spaceIdx < entries.length - 1 ? (entries[spaceIdx + 1] ?? null) : null;
  const firstEntry = entries[0] ?? null;

  const gapToNextUsd = companyAbove
    ? Math.max(0, companyAbove.marketCapUsd - spaceEntry.marketCapUsd)
    : 0;
  const gapToFirstUsd =
    firstEntry && !firstEntry.isSpaceGroup
      ? Math.max(0, firstEntry.marketCapUsd - spaceEntry.marketCapUsd)
      : 0;

  return {
    entries,
    spaceGroupRank: spaceIdx + 1,
    companyAbove,
    companyBelow,
    gapToNextUsd,
    gapToFirstUsd,
  };
}

export function simulateAcquisitionImpact(
  core: SpaceCoreConfig,
  currentAcquisitions: AcquiredCompany[],
  target: GlobalCompany,
  ownershipPercent: number,
  globalCompanies: GlobalCompany[],
  totalTop100MarketCapUsd: number,
  absorbFullAcquisitions: boolean,
  eventImpactPercent = 0,
): {
  currentRank: number;
  projectedRank: number;
  rankGain: number;
  currentMarketCapUsd: number;
  projectedMarketCapUsd: number;
  addedStakeUsd: number;
} {
  const currentVal = computeQuantitativeValuation(
    core,
    currentAcquisitions,
    totalTop100MarketCapUsd,
    eventImpactPercent,
  );
  const currentRanking = buildGlobalRanking(
    globalCompanies,
    core.groupName,
    currentVal.aiMarketCapUsd,
    currentAcquisitions,
    absorbFullAcquisitions,
  );

  const existingIdx = currentAcquisitions.findIndex(
    (a) =>
      a.id === target.id ||
      (a.symbol !== "N/A" && a.symbol.toUpperCase() === target.symbol.toUpperCase()),
  );

  const nextAcquisitions = [...currentAcquisitions];
  const clampedPct = Math.min(100, Math.max(1, ownershipPercent));
  const previousPct = existingIdx >= 0 ? (nextAcquisitions[existingIdx]?.ownershipPercent ?? 0) : 0;
  const finalPct = Math.min(100, existingIdx >= 0 ? Math.max(previousPct, clampedPct) : clampedPct);

  const nextItem: AcquiredCompany = {
    id: target.id,
    name: target.name,
    symbol: target.symbol,
    country: target.country,
    sector: target.sector,
    marketCapUsd: target.marketCapUsd,
    priceUsd: target.priceUsd,
    ownershipPercent: finalPct,
    acquiredAt: new Date().toISOString(),
    paidValuationUsd: target.marketCapUsd * (finalPct / 100),
    isPrivate: target.isPrivate,
    source: target.source,
    sourceUrl: target.sourceUrl,
    originalGlobalRank: target.rank,
  };

  if (existingIdx >= 0) {
    nextAcquisitions[existingIdx] = nextItem;
  } else {
    nextAcquisitions.push(nextItem);
  }

  const projectedVal = computeQuantitativeValuation(
    core,
    nextAcquisitions,
    totalTop100MarketCapUsd,
    eventImpactPercent,
  );
  const projectedRanking = buildGlobalRanking(
    globalCompanies,
    core.groupName,
    projectedVal.aiMarketCapUsd,
    nextAcquisitions,
    absorbFullAcquisitions,
  );

  const addedPct = Math.max(0, finalPct - previousPct);
  return {
    currentRank: currentRanking.spaceGroupRank,
    projectedRank: projectedRanking.spaceGroupRank,
    rankGain: currentRanking.spaceGroupRank - projectedRanking.spaceGroupRank,
    currentMarketCapUsd: currentVal.aiMarketCapUsd,
    projectedMarketCapUsd: projectedVal.aiMarketCapUsd,
    addedStakeUsd: target.marketCapUsd * (addedPct / 100),
  };
}
