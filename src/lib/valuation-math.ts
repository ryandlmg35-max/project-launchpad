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
    sectors: ["Esports & Gaming", "Esportes & Entretenimento"],
    title: "Convergência Esports + Esportes Tradicionais",
    bonusPercent: 8.5,
    explanation:
      "A origem competitiva da Space (Free Fire, LoL, CS, Dota 2 e R6) integrada a Warriors, Cowboys e Arsenal forma a maior potência esportiva multigeracional do planeta.",
  },
  {
    sectors: ["Esports & Gaming", "Entretenimento & Cinema"],
    title: "Ecossistema Gamer + Streaming & TV",
    bonusPercent: 7.8,
    explanation:
      "Torneios e séries da Space Esports (FF, LoL, CS, Dota, R6) distribuídos em exclusividade na Netflix, Canal Space e SBT Games multiplicam audiência jovem.",
  },
  {
    sectors: ["Esports & Gaming", "Moda & Vestuário"],
    title: "Jerseys & Streetwear Oficial Space Wear",
    bonusPercent: 6.4,
    explanation:
      "A torcida global de Free Fire, LoL, CS, Dota 2 e R6 impulsiona coleções próprias e jerseys oficiais da Space Wear.",
  },
  {
    sectors: ["Esports & Gaming", "Alimentos & Bebidas"],
    title: "Energéticos Space Drinks & Chocolates nos Torneios",
    bonusPercent: 6.8,
    explanation:
      "Patrocínio nativo de Space Drinks e Space Chocolates nos torneios de Esports e arenas cria recorrência massiva no público jovem.",
  },
  {
    sectors: ["Esportes & Entretenimento", "Moda & Vestuário"],
    title: "Moda Esportiva Global (Warriors, Cowboys, Arsenal + Space Wear)",
    bonusPercent: 6.5,
    explanation:
      "Uniformes lifestyle e linhas exclusivas da Space Wear distribuídas nas lojas oficiais das franquias de NBA, NFL e Premier League.",
  },
  {
    sectors: ["Redes Sociais & Tecnologia", "Alimentos & Bebidas"],
    title: "Distribuição Viral Direta (Instagram + WhatsApp → Bebidas & Chocolates)",
    bonusPercent: 7.4,
    explanation:
      "Instagram e WhatsApp convertem bilhões de usuários diretamente para Space Drinks e Space Chocolates com CAC mínimo.",
  },
  {
    sectors: ["Tecnologia & IA", "Semicondutores & Hardware"],
    title: "Integração Vertical Silício + IA",
    bonusPercent: 9.5,
    explanation:
      "Controle conjunto de chips e plataformas de inteligência artificial reduz custo de computação e cria barreira quase intransponível.",
  },
  {
    sectors: ["Entretenimento & Cinema", "Esportes & Entretenimento"],
    title: "Super-Ecossistema Mídia + Esportes Globais",
    bonusPercent: 8.8,
    explanation:
      "Transmissão exclusiva de NBA, NFL e Premier League integrada à Netflix, Canal Space e estúdios próprios dispara assinantes e publicidade.",
  },
  {
    sectors: ["Redes Sociais & Tecnologia", "Consumo, Luxo & Mídia"],
    title: "Distribuição Viral Direta para Marcas Próprias",
    bonusPercent: 8.2,
    explanation:
      "Instagram e WhatsApp convertem bilhões de usuários diretamente para Space Wear, Space Drinks e Space Chocolates com CAC próximo de zero.",
  },
  {
    sectors: ["Redes Sociais & Tecnologia", "Entretenimento & Cinema"],
    title: "Audiência Global + Propriedade Intelectual",
    bonusPercent: 7.5,
    explanation:
      "Lançamentos de Marvel, Blumhouse e Netflix amplificados organicamente via Instagram e WhatsApp dominam a atenção global.",
  },
  {
    sectors: ["Esportes & Entretenimento", "Consumo, Luxo & Mídia"],
    title: "Patrocínio Nativo em Estádios & Franquias",
    bonusPercent: 6.4,
    explanation:
      "Golden State Warriors, Dallas Cowboys e Arsenal FC funcionam como vitrine planetária das marcas próprias da Space Group.",
  },
  {
    sectors: ["Tecnologia & IA", "Aeroespacial & Defesa"],
    title: "Infraestrutura Orbital & Conectividade",
    bonusPercent: 7.0,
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
    sectors: ["Energia & Petróleo", "Tecnologia & IA"],
    title: "Autossuficiência Energética para Data Centers",
    bonusPercent: 6.8,
    explanation:
      "Fornecimento cativo de energia reduz gargalo crítico de expansão de data centers de IA.",
  },
];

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
  let controlPremiumUsd = 0;
  let fullMonopolies = 0;
  let majorityControls = 0;

  const sectorValueMap = new Map<string, { totalUsd: number; companies: string[] }>();
  const countries = new Set<string>();

  const coreSector = core.sector || "Esports & Gaming";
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

  const synergyDrivers: SynergyDriver[] = [];
  let synergyPercent = 0;

  for (const [sector, info] of sectorValueMap.entries()) {
    if (info.companies.length >= 2) {
      const horizBonus = Math.min(10, (info.companies.length - 1) * 2.8);
      synergyPercent += horizBonus;
      synergyDrivers.push({
        title: `Consolidação Horizontal em ${sector}`,
        impactPercent: Number(horizBonus.toFixed(1)),
        companies: info.companies.slice(0, 5),
        explanation: `Agrupamento de ${info.companies.length} ativos no setor amplia poder de precificação e elimina custos redundantes.`,
      });
    }
  }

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

  const cappedSynergyPercent = Number(Math.min(38, synergyPercent).toFixed(1));
  const clampedEventImpact = Number(
    Math.min(
      35,
      Math.max(-35, Number.isFinite(eventImpactPercent) ? eventImpactPercent : 0),
    ).toFixed(1),
  );
  const synergyPremiumUsd = sumOfPartsUsd * (cappedSynergyPercent / 100);
  const preEventValuation = sumOfPartsUsd + controlPremiumUsd + synergyPremiumUsd;
  const aiMarketCapUsd = Math.max(
    Math.round(sumOfPartsUsd * 0.5),
    Math.round(preEventValuation * (1 + clampedEventImpact / 100)),
  );

  const benchmarkPool = Math.max(totalTop100MarketCapUsd, 45_000_000_000_000);
  const globalDominanceSharePercent = Number(
    Math.min(100, (aiMarketCapUsd / benchmarkPool) * 100).toFixed(2),
  );

  const scaleScore = Math.min(45, (Math.log10(Math.max(aiMarketCapUsd, 1e9)) - 9) * 10.5);
  const controlScore = Math.min(25, fullMonopolies * 4 + majorityControls * 2.5);
  const sectorScore = Math.min(20, sectorValueMap.size * 3);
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
  if (fullMonopolies >= 3 || monopolyIndex >= 65) {
    riskFactors.push(
      "Pressão antitruste global (FTC, Comissão Europeia e CADE) devido ao controle simultâneo de redes sociais, streaming, estúdios e esportes.",
    );
  }
  if (acquisitions.some((a) => a.category === "sports")) {
    riskFactors.push(
      "Regras de Fair Play Financeiro e teto salarial (NBA/NFL/Premier League) limitam aportes diretos irrestritos entre franquias.",
    );
  }
  if (acquisitions.some((a) => a.isProprietaryBrand)) {
    riskFactors.push(
      "Escala fabril e logística das marcas próprias (Space Wear, Space Drinks, Space Chocolates) exige defesa contínua de margens e cadeia de suprimentos.",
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
        "Acelera produção de efeitos da Marvel/Blumhouse e IA do Instagram/WhatsApp com chips próprios.",
      expectedSynergy: "+9.5% Silício + IA",
    },
    {
      name: "The Walt Disney Company",
      symbol: "DIS",
      rationale:
        "Consolida ESPN + parques + franquias globais sob o mesmo teto da Marvel e Netflix.",
      expectedSynergy: "Monopólio de Entretenimento",
    },
    {
      name: "Nike",
      symbol: "NKE",
      rationale: "Fusão fabril e de varejo global com a Space Wear, Warriors, Cowboys e Arsenal.",
      expectedSynergy: "Escala Global em Moda & Esportes",
    },
    {
      name: "Coca-Cola",
      symbol: "KO",
      rationale: "Rede de engarrafamento planetária para explodir a distribuição da Space Drinks.",
      expectedSynergy: "Distribuição Mundial de Bebidas",
    },
    {
      name: "Apple",
      symbol: "AAPL",
      rationale: "Controle total do hardware onde rodam WhatsApp, Instagram e Netflix.",
      expectedSynergy: "Integração Hardware + Software",
    },
  ];

  const recommendedTargets = targetPool
    .filter((t) => !ownedSymbols.has(t.symbol.toUpperCase()))
    .slice(0, 3);

  const executiveSummary = `Nascida como organização de Esports (${core.name}: Free Fire, LoL, CS, Dota 2 e R6), a ${core.groupName} consolida hoje ${acquisitions.length} empresas e marcas próprias em ${sectorValueMap.size} setores — unindo streaming (Netflix), cinema (Marvel/Blumhouse), redes sociais (Instagram/WhatsApp), esportes de elite (Warriors, Cowboys, Arsenal) e bens de consumo próprios com prêmio de sinergia de +${cappedSynergyPercent.toFixed(1)}%${clampedEventImpact !== 0 ? ` e ajuste de eventos de mercado de ${clampedEventImpact > 0 ? "+" : ""}${clampedEventImpact}%` : ""}.`;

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
    eventImpactPercent: clampedEventImpact,
    aiMarketCapUsd,
    monopolyIndex,
    creditRating,
    globalDominanceSharePercent,
    executiveSummary,
    synergyDrivers: synergyDrivers.slice(0, 6),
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
