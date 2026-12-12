import type { AcquiredCompany, DivisionOverride, SpaceCoreConfig } from "./types";

export type DivisionId =
  | "esports"
  | "sports"
  | "entertainment"
  | "digital-social"
  | "fashion"
  | "food-beverage"
  | "tech-ai"
  | "finance"
  | "energy-mobility"
  | "global-commerce";

export interface DivisionAssetItem {
  id: string;
  name: string;
  symbol: string;
  country: string;
  sector: string;
  marketCapUsd: number;
  stakeValueUsd: number;
  ownershipPercent: number;
  isCore: boolean;
  isProprietaryBrand?: boolean | undefined;
  category?: AcquiredCompany["category"];
  notes?: string | undefined;
  originalCompany?: AcquiredCompany | undefined;
}

export interface SpaceDivisionSummary {
  id: DivisionId;
  name: string;
  shortName: string;
  accentColor: string;
  ceoName: string;
  ceoTitle: string;
  headquarters: string;
  description: string;
  totalMarketCapUsd: number;
  estimatedSynergyValueUsd: number;
  shareOfEmpirePercent: number;
  assets: DivisionAssetItem[];
  isCoreDivision: boolean;
}

interface DivisionBlueprint {
  id: DivisionId;
  name: string;
  shortName: string;
  accentColor: string;
  defaultCeoName: string;
  defaultCeoTitle: string;
  defaultHeadquarters: string;
  defaultDescription: string;
  alwaysShow: boolean;
}

export const DIVISION_BLUEPRINTS: readonly DivisionBlueprint[] = [
  {
    id: "esports",
    name: "Space Esports & Gaming",
    shortName: "Esports",
    accentColor: "oklch(0.66 0.19 252)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Esports",
    defaultHeadquarters: "São Paulo, Brasil",
    defaultDescription:
      "Núcleo fundador da Space: lines competitivas de Free Fire, LoL, CS, Dota 2 e Rainbow Six Siege + ecossistema gamer.",
    alwaysShow: true,
  },
  {
    id: "sports",
    name: "Space Sports",
    shortName: "Sports",
    accentColor: "oklch(0.74 0.175 156)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Sports",
    defaultHeadquarters: "Dallas, EUA & Londres, Reino Unido",
    defaultDescription:
      "Franquias esportivas globais de elite na NBA, NFL e Premier League, arenas e direitos de transmissão.",
    alwaysShow: true,
  },
  {
    id: "entertainment",
    name: "Space Entertainment & Studios",
    shortName: "Mídia & Cinema",
    accentColor: "oklch(0.68 0.185 292)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Studios & TV",
    defaultHeadquarters: "Los Angeles, EUA & São Paulo, Brasil",
    defaultDescription:
      "Streaming global, estúdios de cinema blockbuster e terror, televisão por assinatura e produção de propriedade intelectual.",
    alwaysShow: true,
  },
  {
    id: "digital-social",
    name: "Space Digital & Social",
    shortName: "Social & Apps",
    accentColor: "oklch(0.76 0.155 196)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Social Platforms",
    defaultHeadquarters: "Menlo Park, Califórnia (EUA)",
    defaultDescription:
      "Redes sociais bilionárias e mensageria global conectando a audiência de todas as marcas da Space Group.",
    alwaysShow: true,
  },
  {
    id: "fashion",
    name: "Space Moda & Lifestyle",
    shortName: "Moda",
    accentColor: "oklch(0.83 0.155 84)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Fashion",
    defaultHeadquarters: "São Paulo, Brasil & Milão, Itália",
    defaultDescription:
      "Marca própria de vestuário streetwear, jerseys oficiais das franquias Space e futuras aquisições de moda/luxo.",
    alwaysShow: true,
  },
  {
    id: "food-beverage",
    name: "Space Bebidas & Chocolates",
    shortName: "Alimentos & Bebidas",
    accentColor: "oklch(0.71 0.19 32)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Consumer Goods",
    defaultHeadquarters: "São Paulo, Brasil & Zurique, Suíça",
    defaultDescription:
      "Divisão proprietária de bebidas energéticas/premium e chocolates com distribuição nos estádios e varejo global.",
    alwaysShow: true,
  },
  {
    id: "tech-ai",
    name: "Space Tech, IA & Semicondutores",
    shortName: "Tech & IA",
    accentColor: "oklch(0.72 0.17 220)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space DeepTech",
    defaultHeadquarters: "Cupertino / San Jose, EUA",
    defaultDescription:
      "Aquisições estratégicas de big tech, inteligência artificial, computação em nuvem e semicondutores.",
    alwaysShow: false,
  },
  {
    id: "finance",
    name: "Space Capital & Finanças",
    shortName: "Finanças",
    accentColor: "oklch(0.74 0.16 145)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Financial",
    defaultHeadquarters: "Nova York, EUA & São Paulo, Brasil",
    defaultDescription:
      "Bancos, fintechs, redes de pagamentos globais e braço de alocação de capital da holding.",
    alwaysShow: false,
  },
  {
    id: "energy-mobility",
    name: "Space Energia & Mobilidade",
    shortName: "Energia & Auto",
    accentColor: "oklch(0.78 0.15 70)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Energy & Mobility",
    defaultHeadquarters: "Rio de Janeiro, Brasil & Houston, EUA",
    defaultDescription:
      "Infraestrutura energética, petróleo, renováveis, montadoras automotivas e mobilidade autônoma.",
    alwaysShow: false,
  },
  {
    id: "global-commerce",
    name: "Space Indústria, Varejo & Global",
    shortName: "Global & Indústria",
    accentColor: "oklch(0.68 0.12 250)",
    defaultCeoName: "A definir (Clique em Editar)",
    defaultCeoTitle: "CEO — Space Global Operations",
    defaultHeadquarters: "Londres, Reino Unido & São Paulo, Brasil",
    defaultDescription:
      "E-commerce, logística global, saúde, telecomunicações, mineração e operações industriais diversificadas.",
    alwaysShow: false,
  },
];

export function classifyCompanyDivision(
  company: Pick<AcquiredCompany, "id" | "name" | "symbol" | "sector" | "category">,
): DivisionId {
  const hay = `${company.id} ${company.name} ${company.symbol} ${company.sector}`.toLowerCase();

  if (
    company.sector === "Esports & Gaming" ||
    /\b(sbt games|esports|riot|valve|activision|electronic arts|ubisoft|nintendo|roblox|take-two|epic games)\b/i.test(
      hay,
    )
  ) {
    return "esports";
  }

  if (
    company.category === "sports" ||
    company.sector === "Esportes & Entretenimento" ||
    /\b(warriors|cowboys|arsenal|nba|nfl|premier league|real madrid|barcelona|manchester|lakers|yankees|formula 1)\b/i.test(
      hay,
    )
  ) {
    return "sports";
  }

  if (
    company.sector === "Moda & Vestuário" ||
    /\b(space wear|roupa|moda|fashion|nike|adidas|lvmh|hermes|hermès|inditex|zara|puma|gucci|prada|lululemon|fast retailing|uniqlo)\b/i.test(
      hay,
    )
  ) {
    return "fashion";
  }

  if (
    company.sector === "Alimentos & Bebidas" ||
    /\b(space drinks|space chocolates|bebida|chocolate|coca-cola|pepsi|nestl[eé]|ambev|inbev|mondelez|hershey|red bull|monster beverage|starbucks|mcdonald|jbs|kraft|diageo|heineken)\b/i.test(
      hay,
    )
  ) {
    return "food-beverage";
  }

  if (
    company.sector === "Redes Sociais & Tecnologia" ||
    /\b(instagram|whatsapp|meta|tiktok|bytedance|snap|reddit|pinterest|discord|telegram)\b/i.test(
      hay,
    )
  ) {
    return "digital-social";
  }

  if (
    company.sector === "Entretenimento & Cinema" ||
    /\b(netflix|marvel|blumhouse|canal space|disney|warner|paramount|spotify|sony|comcast|universal|hbo)\b/i.test(
      hay,
    )
  ) {
    return "entertainment";
  }

  if (company.sector === "Tecnologia & IA" || company.sector === "Semicondutores & Hardware") {
    return "tech-ai";
  }

  if (company.sector === "Finanças & Pagamentos") {
    return "finance";
  }

  if (company.sector === "Energia & Petróleo" || company.sector === "Automotivo & Mobilidade") {
    return "energy-mobility";
  }

  return "global-commerce";
}

export function buildSpaceDivisions(params: {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  divisionOverrides: Record<string, DivisionOverride>;
  synergyMultiplierRatio: number;
}): SpaceDivisionSummary[] {
  const { core, acquisitions, divisionOverrides, synergyMultiplierRatio } = params;

  const grouped = new Map<DivisionId, DivisionAssetItem[]>();
  for (const bp of DIVISION_BLUEPRINTS) {
    grouped.set(bp.id, []);
  }

  // Place Space Core (Esports & Gaming founding company) in its matching division
  const coreDivId: DivisionId =
    core.sector === "Esports & Gaming"
      ? "esports"
      : core.sector === "Esportes & Entretenimento"
        ? "sports"
        : core.sector === "Moda & Vestuário"
          ? "fashion"
          : core.sector === "Alimentos & Bebidas"
            ? "food-beverage"
            : core.sector === "Entretenimento & Cinema"
              ? "entertainment"
              : core.sector === "Tecnologia & IA" || core.sector === "Semicondutores & Hardware"
                ? "tech-ai"
                : "esports";

  grouped.get(coreDivId)?.push({
    id: "space-core-asset",
    name: `${core.name} (Empresa-Mãe • Free Fire, LoL, CS, Dota 2, R6)`,
    symbol: "SPACE",
    country: core.headquarters,
    sector: core.sector,
    marketCapUsd: core.baseValuationUsd,
    stakeValueUsd: core.baseValuationUsd,
    ownershipPercent: 100,
    isCore: true,
    notes: core.tagline,
  });

  for (const acq of acquisitions) {
    const divId = classifyCompanyDivision(acq);
    const stakeValueUsd = acq.marketCapUsd * (acq.ownershipPercent / 100);
    grouped.get(divId)?.push({
      id: acq.id,
      name: acq.name,
      symbol: acq.symbol,
      country: acq.country,
      sector: acq.sector,
      marketCapUsd: acq.marketCapUsd,
      stakeValueUsd,
      ownershipPercent: acq.ownershipPercent,
      isCore: false,
      isProprietaryBrand: acq.isProprietaryBrand,
      category: acq.category,
      notes: acq.notes,
      originalCompany: acq,
    });
  }

  const totalEmpireNav = Math.max(
    1,
    core.baseValuationUsd +
      acquisitions.reduce((sum, a) => sum + a.marketCapUsd * (a.ownershipPercent / 100), 0),
  );

  const safeRatio =
    Number.isFinite(synergyMultiplierRatio) && synergyMultiplierRatio > 0
      ? synergyMultiplierRatio
      : 1;

  const summaries: SpaceDivisionSummary[] = [];

  for (const bp of DIVISION_BLUEPRINTS) {
    const assets = (grouped.get(bp.id) ?? []).sort((a, b) => b.stakeValueUsd - a.stakeValueUsd);
    if (!bp.alwaysShow && assets.length === 0) {
      continue;
    }

    const totalMarketCapUsd = assets.reduce((sum, item) => sum + item.stakeValueUsd, 0);
    const override = divisionOverrides[bp.id];

    summaries.push({
      id: bp.id,
      name: bp.name,
      shortName: bp.shortName,
      accentColor: bp.accentColor,
      ceoName: override?.ceoName || bp.defaultCeoName,
      ceoTitle: override?.ceoTitle || bp.defaultCeoTitle,
      headquarters: override?.headquarters || bp.defaultHeadquarters,
      description: override?.description || bp.defaultDescription,
      totalMarketCapUsd,
      estimatedSynergyValueUsd: Math.round(totalMarketCapUsd * safeRatio),
      shareOfEmpirePercent: Number(((totalMarketCapUsd / totalEmpireNav) * 100).toFixed(1)),
      assets,
      isCoreDivision: bp.alwaysShow,
    });
  }

  return summaries.sort((a, b) => b.totalMarketCapUsd - a.totalMarketCapUsd);
}
