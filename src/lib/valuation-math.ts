import type {
  AIValuationReport,
  AcquiredCompany,
  GlobalCompany,
  RankingEntry,
  RecommendedTarget,
  SpaceCoreConfig,
  SynergyDriver,
} from "./types";

const SYNERGY_COMBOS: Array<{
  sectors: [string, string];
  title: string;
  bonusPercent: number;
  explanation: string;
}> = [
  {
    sectors: ["Tecnologia & IA", "Semicondutores & Hardware"],
    title: "Integração Vertical Silício + IA",
    bonusPercent: 9.5,
    explanation:
      "Controle conjunto de chips e plataformas de inteligência artificial reduz custo de computação e cria barreira quase intransponível.",
  },
  {
    sectors: ["Tecnologia & IA", "Aeroespacial & Defesa"],
    title: "Infraestrutura Orbital & Conectividade",
    bonusPercent: 8.0,
    explanation:
      "Sinergia direta entre computação em nuvem, satélites e infraestrutura espacial da Space.",
  },
  {
    sectors: ["E-Commerce & Varejo", "Finanças & Pagamentos"],
    title: "Ecossistema Comércio + Pagamentos",
    bonusPercent: 7.2,
    explanation:
      "Captura de margem ponta a ponta unindo distribuição global, crédito e rails financeiros próprios.",
  },
  {
    sectors: ["Energia & Petróleo", "Automotivo & Mobilidade"],
    title: "Cadeia Integrada Energia + Mobilidade",
    bonusPercent: 6.5,
    explanation:
      "Domínio da matriz energética combinado com frotas, eletrificação e logística autônoma.",
  },
  {
    sectors: ["Energia & Petróleo", "Tecnologia & IA"],
    title: "Autossuficiência Energética para Data Centers",
    bonusPercent: 7.0,
    explanation:
      "Fornecimento cativo de energia reduz gargalo crítico de expansão de data centers de IA.",
  },
  {
    sectors: ["Tecnologia & IA", "Telecomunicações"],
    title: "Rede Global + Distribuição Digital",
    bonusPercent: 5.8,
    explanation:
      "Controle da última milha de dados acelera distribuição de software e serviços proprietários.",
  },
  {
    sectors: ["Consumo, Luxo & Mídia", "E-Commerce & Varejo"],
    title: "Poder de Marca + Canal Direto",
    bonusPercent: 5.5,
    explanation:
      "Expansão de margem combinando marcas globais de alto valor com logística própria.",
  },
  {
    sectors: ["Indústria & Mineração", "Semicondutores & Hardware"],
    title: "Matéria-Prima Estratégica & Manufatura",
    bonusPercent: 5.2,
    explanation: "Segurança de cadeia de suprimentos para minerais críticos e manufatura pesada.",
  },
];

export interface QuantitativeValuationResult {
  report: AIValuationReport;
}

export function computeQuantitativeValuation(
  core: SpaceCoreConfig,
  acquisitions: AcquiredCompany[],
  totalTop100MarketCapUsd: number,
  fallbackReason?: string,
): AIValuationReport {
  const spaceCoreValueUsd = Math.max(
    0,
    Number.isFinite(core.baseValuationUsd) ? core.baseValuationUsd : 0,
  );

  let acquiredStakesValueUsd = 0;
  let controlPremiumUsd = 0;
  let fullMonopolies = 0;
  let majorityControls = 0;

  const sectorValueMap = new Map<string, { totalUsd: number; companies: string[] }>();
  const countries = new Set<string>();

  const coreSector = core.sector || "Aeroespacial & Defesa";
  sectorValueMap.set(coreSector, { totalUsd: spaceCoreValueUsd, companies: [core.name] });
  if (core.headquarters) countries.add(core.headquarters);

  for (const company of acquisitions) {
    const mcap = Math.max(0, Number.isFinite(company.marketCapUsd) ? company.marketCapUsd : 0);
    const pct = Math.min(
      100,
      Math.max(0, Number.isFinite(company.ownershipPercent) ? company.ownershipPercent : 0),
    );
    const stakeUsd = mcap * (pct / 100);
    acquiredStakesValueUsd += stakeUsd;

    if (pct >= 100) {
      fullMonopolies++;
      controlPremiumUsd += stakeUsd * 0.085;
    } else if (pct >= 51) {
      majorityControls++;
      controlPremiumUsd += stakeUsd * 0.045;
    }

    const entry = sectorValueMap.get(company.sector) ?? { totalUsd: 0, companies: [] };
    entry.totalUsd += stakeUsd;
    entry.companies.push(company.name);
    sectorValueMap.set(company.sector, entry);

    if (company.country) countries.add(company.country);
  }

  const sumOfPartsUsd = spaceCoreValueUsd + acquiredStakesValueUsd;

  // Compute cross-sector and horizontal synergies
  const synergyDrivers: SynergyDriver[] = [];
  let synergyPercent = 0;

  // 1. Horizontal consolidation within the same sector (2+ controlled companies in same sector)
  for (const [sector, info] of sectorValueMap.entries()) {
    if (info.companies.length >= 2) {
      const horizBonus = Math.min(10, (info.companies.length - 1) * 3.2);
      synergyPercent += horizBonus;
      synergyDrivers.push({
        title: `Consolidação Horizontal em ${sector}`,
        impactPercent: Number(horizBonus.toFixed(1)),
        companies: info.companies.slice(0, 5),
        explanation: `Agrupamento de ${info.companies.length} ativos no setor amplia poder de precificação e elimina custos redundantes.`,
      });
    }
  }

  // 2. Vertical / Cross-sector combos
  for (const combo of SYNERGY_COMBOS) {
    const a = sectorValueMap.get(combo.sectors[0]);
    const b = sectorValueMap.get(combo.sectors[1]);
    if (a && b && a.companies.length > 0 && b.companies.length > 0) {
      synergyPercent += combo.bonusPercent;
      synergyDrivers.push({
        title: combo.title,
        impactPercent: combo.bonusPercent,
        companies: [...a.companies.slice(0, 2), ...b.companies.slice(0, 2)],
        explanation: combo.explanation,
      });
    }
  }

  // 3. Global geographic scale bonus
  if (countries.size >= 3) {
    const geoBonus = Math.min(6, (countries.size - 2) * 1.4);
    synergyPercent += geoBonus;
    synergyDrivers.push({
      title: `Escala Multinacional (${countries.size} mercados)`,
      impactPercent: Number(geoBonus.toFixed(1)),
      companies: [core.groupName],
      explanation:
        "Presença soberana em múltiplos polos econômicos reduz custo de capital e diversifica risco regulatório.",
    });
  }

  // Cap synergy premium at 38% for economic realism
  const cappedSynergyPercent = Number(Math.min(38, synergyPercent).toFixed(1));
  const synergyPremiumUsd = sumOfPartsUsd * (cappedSynergyPercent / 100);
  const aiMarketCapUsd = Math.round(sumOfPartsUsd + controlPremiumUsd + synergyPremiumUsd);

  const benchmarkPool = Math.max(totalTop100MarketCapUsd, 45_000_000_000_000);
  const globalDominanceSharePercent = Number(
    Math.min(100, (aiMarketCapUsd / benchmarkPool) * 100).toFixed(2),
  );

  // Monopoly Index 0..100
  const scaleScore = Math.min(45, (Math.log10(Math.max(aiMarketCapUsd, 1e9)) - 9) * 10.5);
  const controlScore = Math.min(25, fullMonopolies * 5 + majorityControls * 2.5);
  const sectorScore = Math.min(20, sectorValueMap.size * 3.5);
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

  const riskFactors: string[] = [];
  if (fullMonopolies >= 2 || monopolyIndex >= 65) {
    riskFactors.push(
      "Escrutínio antitruste elevado (FTC, Comissão Europeia e CADE) devido ao grau de concentração de mercado.",
    );
  }
  if (acquisitions.length === 0) {
    riskFactors.push(
      "Dependência total da operação-mãe Space; aquisições estratégicas diversificam receita e destravam prêmio de holding.",
    );
  } else if (sectorValueMap.size <= 2) {
    riskFactors.push(
      "Alta concentração setorial: diversificar para infraestrutura energética, finanças ou semicondutores reduz volatilidade.",
    );
  }
  if (acquisitions.some((a) => a.ownershipPercent < 51)) {
    riskFactors.push(
      "Participações minoritárias (<51%) não capturam prêmio de controle pleno nem consolidação total de fluxo de caixa.",
    );
  }
  if (riskFactors.length === 0) {
    riskFactors.push(
      "Complexidade de integração pós-M&A entre culturas corporativas e jurisdições distintas.",
    );
  }

  const ownedSymbols = new Set(acquisitions.map((a) => a.symbol.toUpperCase()));
  const targetPool: RecommendedTarget[] = [
    {
      name: "NVIDIA",
      symbol: "NVDA",
      rationale:
        "Pilar global de aceleração de IA; destrava sinergia vertical imediata com a Space.",
      expectedSynergy: "+9.5% Sinergia Silício + IA",
    },
    {
      name: "TSMC",
      symbol: "TSM",
      rationale:
        "Fundição crítica de chips avançados; controle de gargalo global de semicondutores.",
      expectedSynergy: "Monopólio de Manufatura",
    },
    {
      name: "Visa",
      symbol: "V",
      rationale:
        "Rails financeiros de margem ultra-alta para monetizar todo o ecossistema Space Group.",
      expectedSynergy: "+7.2% Comércio + Pagamentos",
    },
    {
      name: "Saudi Aramco",
      symbol: "2222.SR",
      rationale: "Caixa soberano e segurança energética para data centers e operações industriais.",
      expectedSynergy: "+7.0% Energia + IA",
    },
    {
      name: "Petrobras",
      symbol: "PBR",
      rationale: "Geração de caixa massiva em energia e expansão estratégica na América Latina.",
      expectedSynergy: "Escala Energética & Regional",
    },
    {
      name: "Nu Holdings",
      symbol: "NU",
      rationale:
        "Banco digital de alto crescimento para liderar serviços financeiros do conglomerado.",
      expectedSynergy: "Fintech & Base Massiva",
    },
  ];

  const recommendedTargets = targetPool
    .filter((t) => !ownedSymbols.has(t.symbol.toUpperCase()))
    .slice(0, 3);

  const executiveSummary =
    acquisitions.length === 0
      ? `A ${core.groupName} opera atualmente ancorada na empresa-mãe ${core.name}, avaliada em base standalone. Inicie aquisições globais no Terminal M&A para destravar prêmios de controle, sinergias verticais e escalar o ranking mundial.`
      : `Com ${acquisitions.length} ${acquisitions.length === 1 ? "empresa adquirida" : "empresas adquiridas"} em ${sectorValueMap.size} ${sectorValueMap.size === 1 ? "setor" : "setores"} e presença em ${countries.size} ${countries.size === 1 ? "país" : "países"}, a ${core.groupName} alcança prêmio consolidado de sinergia de +${cappedSynergyPercent.toFixed(1)}% sobre a soma das partes, sustentando classificação ${creditRating} e índice de monopólio ${monopolyIndex}/100.`;

  return {
    engine: "quantitative-engine",
    modelLabel: "Motor Quantitativo M&A (SOTP + Sinergias)",
    generatedAt: new Date().toISOString(),
    spaceCoreValueUsd,
    acquiredStakesValueUsd,
    sumOfPartsUsd,
    controlPremiumUsd,
    synergyPremiumPercent: cappedSynergyPercent,
    synergyPremiumUsd,
    aiMarketCapUsd,
    monopolyIndex,
    creditRating,
    globalDominanceSharePercent,
    executiveSummary,
    synergyDrivers,
    riskFactors,
    recommendedTargets,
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
