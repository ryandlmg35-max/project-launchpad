import type { GlobalCompany } from "./types";

/**
 * Pure RFC-4180 CSV line parser that respects quoted commas and escaped quotes.
 */
export function parseCsvRow(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

const KNOWN_SECTORS: Array<{ keywords: RegExp; sector: string }> = [
  {
    keywords:
      /\b(nvidia|tsmc|broadcom|asml|amd|intel|qualcomm|micron|arm|texas instruments|applied materials|sk hynix|semiconductor|microchip)\b/i,
    sector: "Semicondutores & Hardware",
  },
  {
    keywords:
      /\b(apple|microsoft|alphabet|google|meta|facebook|oracle|salesforce|sap|adobe|ibm|cisco|palantir|servicenow|shopify|intuit|snowflake|datadog|cloudflare|openai|anthropic|bytedance|tencent|baidu|xiaomi|sony|samsung)\b/i,
    sector: "Tecnologia & IA",
  },
  {
    keywords:
      /\b(spacex|boeing|lockheed|airbus|raytheon|rtx|northrop|general dynamics|bae systems|embraer|rocket lab|safran|rolls-royce)\b/i,
    sector: "Aeroespacial & Defesa",
  },
  {
    keywords:
      /\b(amazon|walmart|costco|alibaba|mercado libre|mercadolibre|home depot|pdd|jd\.com|meituan|prosus|target|ebay|etsy|rakuten|magazine luiza)\b/i,
    sector: "E-Commerce & Varejo",
  },
  {
    keywords:
      /\b(aramco|exxon|chevron|shell|totalenergies|petrobras|conocophillips|bp|eni|equinor|sinopec|petrochina|reliance|nextera|iberdrola|enel|eletrobras)\b/i,
    sector: "Energia & Petróleo",
  },
  {
    keywords:
      /\b(berkshire|jpmorgan|visa|mastercard|bank of america|icbc|wells fargo|goldman|morgan stanley|hsbc|blackrock|citigroup|ubs|allianz|axa|itau|itaú|bradesco|nu holdings|nubank|btg|santander|paypal|stripe|american express|charles schwab|b3)\b/i,
    sector: "Finanças & Pagamentos",
  },
  {
    keywords:
      /\b(eli lilly|novo nordisk|johnson & johnson|unitedhealth|abbvie|roche|astrazeneca|novartis|merck|pfizer|thermo fisher|amgen|danaher|sanofi|gsk|abbott)\b/i,
    sector: "Saúde & Biotecnologia",
  },
  {
    keywords:
      /\b(tesla|toyota|byd|ferrari|mercedes|bmw|volkswagen|porsche|stellantis|general motors|ford|honda|hyundai|kia|rivian|lucid|uber|didi)\b/i,
    sector: "Automotivo & Mobilidade",
  },
  {
    keywords:
      /\b(lvmh|hermes|hermès|l'oreal|l'oréal|coca-cola|pepsico|nestle|nestlé|procter|unilever|mcdonald|nike|starbucks|disney|netflix|spotify|comcast|warner|inditex|ambev|ab inbev|diageo|mondelez|philip morris|jbs)\b/i,
    sector: "Consumo, Luxo & Mídia",
  },
  {
    keywords:
      /\b(t-mobile|verizon|at&t|china mobile|deutsche telekom|softbank|vodafone|telefonica|vivo|america movil|ntt|kddi)\b/i,
    sector: "Telecomunicações",
  },
  {
    keywords:
      /\b(bhp|rio tinto|vale|glencore|linde|air liquide|caterpillar|siemens|ge aerospace|honeywell|schneider|abb|deere|union pacific|ups|fedex|maersk|weg|suzano|gerdau)\b/i,
    sector: "Indústria & Mineração",
  },
];

export function inferSectorFromCompany(name: string, symbol: string): string {
  const haystack = `${name} ${symbol}`;
  for (const rule of KNOWN_SECTORS) {
    if (rule.keywords.test(haystack)) {
      return rule.sector;
    }
  }
  return "Corporativo Global";
}

export function normalizeCompanyId(symbol: string, name: string): string {
  const base = (symbol || name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `company-${Math.abs(hashString(name))}`;
}

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Parses the official CompaniesMarketCap CSV:
 * "Rank","Name","Symbol","marketcap","price (USD)","country"
 */
export function parseCompaniesMarketCapCsv(csvText: string): GlobalCompany[] {
  const lines = csvText.split(/\r?\n/);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  if (!headerLine) return [];
  const header = parseCsvRow(headerLine).map((h) => h.toLowerCase());
  const rankIdx = header.findIndex((h) => h.includes("rank"));
  const nameIdx = header.findIndex((h) => h === "name");
  const symbolIdx = header.findIndex((h) => h === "symbol");
  const mcapIdx = header.findIndex((h) => h.includes("marketcap"));
  const priceIdx = header.findIndex((h) => h.includes("price"));
  const countryIdx = header.findIndex((h) => h.includes("country"));

  if (nameIdx === -1 || mcapIdx === -1) return [];

  const results: GlobalCompany[] = [];
  const seenIds = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const rawLine = (lines[i] ?? "").trim();
    if (!rawLine) continue;

    const cols = parseCsvRow(rawLine);
    const name = cols[nameIdx]?.trim() ?? "";
    const symbol = (symbolIdx >= 0 ? cols[symbolIdx]?.trim() : "") || "N/A";
    const marketCapUsd = Number(cols[mcapIdx]);
    const rankNum = rankIdx >= 0 ? Number(cols[rankIdx]) : i;
    const priceNum = priceIdx >= 0 ? Number(cols[priceIdx]) : NaN;
    const country = (countryIdx >= 0 ? cols[countryIdx]?.trim() : "") || "Global";

    if (!name || !Number.isFinite(marketCapUsd) || marketCapUsd <= 0) {
      continue;
    }

    let id = normalizeCompanyId(symbol, name);
    if (seenIds.has(id)) {
      id = `${id}-${rankNum || i}`;
    }
    seenIds.add(id);

    results.push({
      id,
      rank: Number.isFinite(rankNum) && rankNum > 0 ? Math.floor(rankNum) : null,
      name,
      symbol,
      marketCapUsd,
      priceUsd: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null,
      country,
      sector: inferSectorFromCompany(name, symbol),
      source: "companiesmarketcap-live",
    });
  }

  return results;
}
