import { z } from "zod";
import { inferSectorFromCompany, normalizeCompanyId, parseCompaniesMarketCapCsv } from "./csv";
import { deepWebSearch } from "./search.server";
import type { GlobalCompany, RankingDatasetMeta } from "./types";

const CMC_CSV_URL = "https://companiesmarketcap.com/?download=csv";
const YF_SEARCH_URL = "https://query1.finance.yahoo.com/v1/finance/search";
const LOVABLE_AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const CACHE_TTL_MS = 10 * 60 * 1000;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

interface CachedCatalog {
  companies: GlobalCompany[];
  meta: RankingDatasetMeta;
  expiresAt: number;
}

let catalogCache: CachedCatalog | null = null;
let inFlightCatalogPromise: Promise<CachedCatalog> | null = null;

/**
 * Fallback snapshot recorded from CompaniesMarketCap on 2026-12-12.
 * Used ONLY when upstream live fetch fails, and explicitly tagged as fallback-snapshot.
 */
const FALLBACK_SNAPSHOT: GlobalCompany[] = [
  {
    id: "aapl",
    rank: 1,
    name: "Apple",
    symbol: "AAPL",
    marketCapUsd: 4921323159552,
    priceUsd: 338.65,
    country: "United States",
    sector: "Tecnologia & IA",
    source: "fallback-snapshot",
  },
  {
    id: "msft",
    rank: 2,
    name: "Microsoft",
    symbol: "MSFT",
    marketCapUsd: 3266857140224,
    priceUsd: 439.91,
    country: "United States",
    sector: "Tecnologia & IA",
    source: "fallback-snapshot",
  },
  {
    id: "goog",
    rank: 3,
    name: "Alphabet (Google)",
    symbol: "GOOG",
    marketCapUsd: 3255450992640,
    priceUsd: 264.8,
    country: "United States",
    sector: "Tecnologia & IA",
    source: "fallback-snapshot",
  },
  {
    id: "nvda",
    rank: 4,
    name: "NVIDIA",
    symbol: "NVDA",
    marketCapUsd: 3060719943680,
    priceUsd: 127.53,
    country: "United States",
    sector: "Semicondutores & Hardware",
    source: "fallback-snapshot",
  },
  {
    id: "amzn",
    rank: 5,
    name: "Amazon",
    symbol: "AMZN",
    marketCapUsd: 2729127968768,
    priceUsd: 252.39,
    country: "United States",
    sector: "E-Commerce & Varejo",
    source: "fallback-snapshot",
  },
  {
    id: "spcx",
    rank: 6,
    name: "SpaceX",
    symbol: "SPCX",
    marketCapUsd: 1965994803200,
    priceUsd: 144.76,
    country: "United States",
    sector: "Aeroespacial & Defesa",
    source: "fallback-snapshot",
  },
  {
    id: "meta",
    rank: 7,
    name: "Meta Platforms (Facebook)",
    symbol: "META",
    marketCapUsd: 1757006921728,
    priceUsd: 687.34,
    country: "United States",
    sector: "Tecnologia & IA",
    source: "fallback-snapshot",
  },
  {
    id: "2222-sr",
    rank: 8,
    name: "Saudi Aramco",
    symbol: "2222.SR",
    marketCapUsd: 1732513805847,
    priceUsd: 7.16,
    country: "Saudi Arabia",
    sector: "Energia & Petróleo",
    source: "fallback-snapshot",
  },
  {
    id: "tsm",
    rank: 9,
    name: "TSMC",
    symbol: "TSM",
    marketCapUsd: 1716567015424,
    priceUsd: 330.97,
    country: "Taiwan",
    sector: "Semicondutores & Hardware",
    source: "fallback-snapshot",
  },
  {
    id: "avgo",
    rank: 10,
    name: "Broadcom",
    symbol: "AVGO",
    marketCapUsd: 1674589372416,
    priceUsd: 350.8,
    country: "United States",
    sector: "Semicondutores & Hardware",
    source: "fallback-snapshot",
  },
  {
    id: "pbr",
    rank: 224,
    name: "Petrobras",
    symbol: "PBR",
    marketCapUsd: 100274339840,
    priceUsd: 15.56,
    country: "Brazil",
    sector: "Energia & Petróleo",
    source: "fallback-snapshot",
  },
  {
    id: "itub",
    rank: 314,
    name: "Itaú Unibanco",
    symbol: "ITUB",
    marketCapUsd: 74178232320,
    priceUsd: 6.73,
    country: "Brazil",
    sector: "Finanças & Pagamentos",
    source: "fallback-snapshot",
  },
  {
    id: "nu",
    rank: 393,
    name: "Nu Holdings",
    symbol: "NU",
    marketCapUsd: 61062299648,
    priceUsd: 12.62,
    country: "Brazil",
    sector: "Finanças & Pagamentos",
    source: "fallback-snapshot",
  },
  {
    id: "vale",
    rank: 570,
    name: "Vale",
    symbol: "VALE",
    marketCapUsd: 42898096128,
    priceUsd: 10.08,
    country: "Brazil",
    sector: "Indústria & Mineração",
    source: "fallback-snapshot",
  },
  {
    id: "jbs",
    rank: 595,
    name: "JBS N.V.",
    symbol: "JBS",
    marketCapUsd: 41117044736,
    priceUsd: 12.5,
    country: "Brazil",
    sector: "Consumo, Luxo & Mídia",
    source: "fallback-snapshot",
  },
];

function computeTop100Sum(companies: GlobalCompany[]): number {
  return companies.slice(0, 100).reduce((acc, c) => acc + c.marketCapUsd, 0);
}

async function fetchLiveCatalog(): Promise<CachedCatalog> {
  const nowIso = new Date().toISOString();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    const res = await fetch(CMC_CSV_URL, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/csv,text/plain,*/*",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`CompaniesMarketCap CSV returned HTTP ${res.status}`);
    }

    const csvText = await res.text();
    const parsed = parseCompaniesMarketCapCsv(csvText);

    if (parsed.length < 50) {
      throw new Error(`Parsed only ${parsed.length} companies from live CSV`);
    }

    const catalog: CachedCatalog = {
      companies: parsed,
      meta: {
        source: "companiesmarketcap-live",
        fetchedAt: nowIso,
        totalCompanies: parsed.length,
        totalTop100MarketCapUsd: computeTop100Sum(parsed),
      },
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    catalogCache = catalog;
    return catalog;
  } catch (err) {
    console.error("[market.server] Failed to fetch live CompaniesMarketCap catalog:", err);
    if (catalogCache && catalogCache.companies.length > 50) {
      return {
        ...catalogCache,
        meta: {
          ...catalogCache.meta,
          warning: "Usando cache recente devido a instabilidade temporária na fonte oficial.",
        },
      };
    }

    return {
      companies: FALLBACK_SNAPSHOT,
      meta: {
        source: "fallback-snapshot",
        fetchedAt: "2026-12-12T00:00:00.000Z",
        totalCompanies: FALLBACK_SNAPSHOT.length,
        totalTop100MarketCapUsd: computeTop100Sum(FALLBACK_SNAPSHOT),
        warning:
          "Sem conexão com CompaniesMarketCap no momento; exibindo snapshot de contingência.",
      },
      expiresAt: Date.now() + 60_000,
    };
  }
}

export async function getGlobalCatalog(forceRefresh = false): Promise<CachedCatalog> {
  if (!forceRefresh && catalogCache && Date.now() < catalogCache.expiresAt) {
    return catalogCache;
  }

  if (!inFlightCatalogPromise) {
    inFlightCatalogPromise = fetchLiveCatalog().finally(() => {
      inFlightCatalogPromise = null;
    });
  }

  return inFlightCatalogPromise;
}

export async function getGlobalRankingPage(
  limit = 100,
  forceRefresh = false,
): Promise<{
  companies: GlobalCompany[];
  countries: string[];
  meta: RankingDatasetMeta;
}> {
  const catalog = await getGlobalCatalog(forceRefresh);
  const clampedLimit = Math.min(500, Math.max(20, limit));

  const countryCount = new Map<string, number>();
  for (const c of catalog.companies.slice(0, 1000)) {
    countryCount.set(c.country, (countryCount.get(c.country) ?? 0) + 1);
  }
  const countries = [...countryCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([name]) => name);

  return {
    companies: catalog.companies.slice(0, clampedLimit),
    countries,
    meta: catalog.meta,
  };
}

export async function searchCatalogCompanies(params: {
  query: string;
  country?: string | undefined;
  sector?: string | undefined;
  limit?: number | undefined;
}): Promise<{
  results: GlobalCompany[];
  totalMatches: number;
  meta: RankingDatasetMeta;
}> {
  const catalog = await getGlobalCatalog(false);
  const rawQuery = params.query.trim().toLowerCase();
  const countryFilter = params.country?.trim().toLowerCase() ?? "";
  const sectorFilter = params.sector?.trim().toLowerCase() ?? "";
  const limit = Math.min(80, Math.max(5, params.limit ?? 30));

  const scored: Array<{ company: GlobalCompany; score: number }> = [];

  for (const company of catalog.companies) {
    if (
      countryFilter &&
      countryFilter !== "all" &&
      company.country.toLowerCase() !== countryFilter
    ) {
      continue;
    }
    if (sectorFilter && sectorFilter !== "all" && company.sector.toLowerCase() !== sectorFilter) {
      continue;
    }

    if (!rawQuery) {
      scored.push({ company, score: 1 });
      if (scored.length >= limit * 2) break;
      continue;
    }

    const nameLower = company.name.toLowerCase();
    const symLower = company.symbol.toLowerCase();
    const countryLower = company.country.toLowerCase();
    const sectorLower = company.sector.toLowerCase();

    let score = 0;
    if (symLower === rawQuery) score = 1000;
    else if (nameLower === rawQuery) score = 950;
    else if (symLower.startsWith(rawQuery)) score = 800;
    else if (nameLower.startsWith(rawQuery)) score = 700;
    else if (nameLower.includes(rawQuery)) score = 500;
    else if (symLower.includes(rawQuery)) score = 420;
    else if (countryLower.includes(rawQuery) || sectorLower.includes(rawQuery)) score = 200;

    if (score > 0) {
      // Slight tie-breaker favoring larger market cap companies
      const rankBoost = company.rank ? Math.max(0, 120 - Math.log10(company.rank) * 30) : 0;
      scored.push({ company, score: score + rankBoost });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.company.marketCapUsd - a.company.marketCapUsd;
  });

  return {
    results: scored.slice(0, limit).map((s) => s.company),
    totalMatches: scored.length,
    meta: catalog.meta,
  };
}

export async function refreshLiveQuotesForSymbols(
  symbolsAndNames: Array<{ id: string; symbol: string; name: string }>,
): Promise<{
  updates: Record<
    string,
    {
      marketCapUsd: number;
      priceUsd: number | null;
      rank: number | null;
      source: GlobalCompany["source"];
    }
  >;
  meta: RankingDatasetMeta;
}> {
  const catalog = await getGlobalCatalog(true);
  const bySymbol = new Map<string, GlobalCompany>();
  const byName = new Map<string, GlobalCompany>();

  for (const c of catalog.companies) {
    if (c.symbol && c.symbol !== "N/A") {
      bySymbol.set(c.symbol.toUpperCase(), c);
    }
    byName.set(c.name.toLowerCase(), c);
  }

  const updates: Record<
    string,
    {
      marketCapUsd: number;
      priceUsd: number | null;
      rank: number | null;
      source: GlobalCompany["source"];
    }
  > = {};

  for (const item of symbolsAndNames) {
    const match =
      (item.symbol && item.symbol !== "N/A"
        ? bySymbol.get(item.symbol.toUpperCase())
        : undefined) ?? byName.get(item.name.toLowerCase());
    if (match) {
      updates[item.id] = {
        marketCapUsd: match.marketCapUsd,
        priceUsd: match.priceUsd,
        rank: match.rank,
        source: match.source,
      };
    }
  }

  return { updates, meta: catalog.meta };
}

interface YahooSearchQuote {
  symbol?: string;
  longname?: string;
  shortname?: string;
  exchDisp?: string;
  sectorDisp?: string;
  quoteType?: string;
}

async function queryYahooMetadata(query: string): Promise<YahooSearchQuote | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const url = `${YF_SEARCH_URL}?q=${encodeURIComponent(query)}&quotesCount=6&newsCount=0&enableFuzzyQuery=true`;
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = (await res.json()) as { quotes?: YahooSearchQuote[] };
    const equity = (json.quotes ?? []).find((q) => q.quoteType === "EQUITY");
    return equity ?? null;
  } catch {
    return null;
  }
}

function extractValuationFromText(text: string): number | null {
  // Looks for patterns like "$300 billion", "$1.5 trillion", "USD 45.2B", "$850 million"
  const regex =
    /(?:\$|USD\s?)(\d{1,4}(?:[.,]\d{1,3})?)\s*(trillion|trilh[oõ]es|trilh[aã]o|T\b|billion|bilh[oõ]es|bilh[aã]o|B\b|million|milh[oõ]es|milh[aã]o|M\b)/gi;
  const candidates: number[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const numPart = match[1];
    const unitPart = match[2];
    if (!numPart || !unitPart) continue;
    const rawNum = Number(numPart.replace(",", "."));
    const unit = unitPart.toLowerCase();
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

    let multiplier = 1;
    if (unit.startsWith("t")) multiplier = 1e12;
    else if (unit.startsWith("b")) multiplier = 1e9;
    else if (unit.startsWith("m")) multiplier = 1e6;

    const val = rawNum * multiplier;
    // Reasonable company valuation bounds ($10M .. $15T)
    if (val >= 1e7 && val <= 15e12) {
      candidates.push(val);
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a - b);
  // Use median-high candidate to avoid picking tiny revenue or funding round numbers
  return candidates[Math.floor(candidates.length * 0.65)] ?? null;
}

const ExtractedCompanySchema = z.object({
  name: z.string().min(1).max(120),
  symbol: z.string().max(20).default("PRIVATE"),
  marketCapUsd: z.number().finite().positive().max(20e12),
  country: z.string().min(1).max(80).default("Global"),
  sector: z.string().min(1).max(80).default("Corporativo Global"),
  isPrivate: z.boolean().default(true),
  summary: z.string().max(400).default(""),
});

async function logSearchSafely(query: string, resultCount: number): Promise<void> {
  try {
    if (!process.env["SUPABASE_URL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"]) return;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("searches").insert({ query, result_count: resultCount });
  } catch (err) {
    console.warn(
      "[market.server] Skipping Supabase search log:",
      err instanceof Error ? err.message : err,
    );
  }
}

export async function deepDiscoverCompany(companyQuery: string): Promise<{
  company: GlobalCompany | null;
  sources: Array<{ title: string; url: string }>;
  error: string | null;
}> {
  const cleaned = companyQuery.trim();
  if (cleaned.length < 2) {
    return {
      company: null,
      sources: [],
      error: "Digite pelo menos 2 caracteres para buscar uma empresa.",
    };
  }

  // 1. Check live 11,108 catalog for an exact or strong match first
  const catalogMatch = await searchCatalogCompanies({ query: cleaned, limit: 3 });
  const exact = catalogMatch.results.find(
    (c) =>
      c.name.toLowerCase() === cleaned.toLowerCase() ||
      c.symbol.toLowerCase() === cleaned.toLowerCase(),
  );

  // Also fetch Yahoo metadata in parallel to enrich sector/exchange
  const yahooPromise = queryYahooMetadata(cleaned);

  if (exact) {
    const yf = await yahooPromise;
    return {
      company: {
        ...exact,
        sector: yf?.sectorDisp ? mapYahooSector(yf.sectorDisp, exact.sector) : exact.sector,
        exchange: yf?.exchDisp,
      },
      sources: [
        {
          title: "CompaniesMarketCap — Ranking Global Oficial",
          url: "https://companiesmarketcap.com/",
        },
      ],
      error: null,
    };
  }

  // 2. Deep web search via Firecrawl (Lovable Gateway) for private / global unlisted companies
  const webQuery = `"${cleaned}" company valuation OR "market cap" billion USD`;
  let webResults: Array<{ url: string; title: string; description: string; content: string }> = [];
  let webError: string | null = null;

  try {
    webResults = await deepWebSearch(webQuery, 5);
    await logSearchSafely(`M&A lookup: ${cleaned}`, webResults.length);
  } catch (err) {
    webError = err instanceof Error ? err.message : "Busca profunda indisponível no momento";
  }

  const yf = await yahooPromise;
  const sources = webResults
    .map((r) => ({ title: r.title, url: r.url }))
    .filter((s) => Boolean(s.url));

  // 3. If Firecrawl returned results and LOVABLE_API_KEY is available, extract exact structured valuation with Lovable AI
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (webResults.length > 0 && lovableKey) {
    try {
      const contextBlob = webResults
        .map(
          (r, idx) =>
            `[Fonte ${idx + 1}] ${r.title}\nURL: ${r.url}\n${r.description}\n${r.content.slice(0, 1200)}`,
        )
        .join("\n\n---\n\n");

      const aiRes = await fetch(LOVABLE_AI_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${lovableKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "Você é um analista financeiro de M&A. Extraia SOMENTE dos trechos fornecidos os dados reais da empresa solicitada. Responda estritamente em JSON com as chaves: name (string), symbol (string ou 'PRIVATE'), marketCapUsd (número em dólares americanos inteiros, ex: 157000000000 para $157B), country (país em inglês como 'United States', 'Brazil', etc), sector (em português: 'Tecnologia & IA', 'Semicondutores & Hardware', 'Aeroespacial & Defesa', 'Energia & Petróleo', 'Finanças & Pagamentos', 'E-Commerce & Varejo', 'Saúde & Biotecnologia', 'Automotivo & Mobilidade', 'Consumo, Luxo & Mídia', 'Telecomunicações', 'Indústria & Mineração' ou 'Corporativo Global'), isPrivate (boolean), summary (resumo em 1 frase em português citando o valuation encontrado). Nunca invente números se não houver evidência no texto.",
            },
            {
              role: "user",
              content: `Empresa alvo: "${cleaned}"\nYahoo Finance hint: ${yf ? JSON.stringify(yf) : "nenhum"}\n\nResultados da busca web:\n${contextBlob}`,
            },
          ],
        }),
      });

      if (aiRes.ok) {
        const aiJson = (await aiRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = aiJson.choices?.[0]?.message?.content;
        if (content) {
          const parsedJson = JSON.parse(content);
          const validated = ExtractedCompanySchema.safeParse(parsedJson);
          if (validated.success) {
            const d = validated.data;
            return {
              company: {
                id: normalizeCompanyId(d.symbol === "PRIVATE" ? d.name : d.symbol, d.name),
                rank: null,
                name: d.name,
                symbol: d.symbol,
                marketCapUsd: Math.round(d.marketCapUsd),
                priceUsd: null,
                country: d.country,
                sector: d.sector,
                exchange: yf?.exchDisp,
                isPrivate: d.isPrivate,
                source: "firecrawl-ai",
                sourceUrl: sources[0]?.url,
                summary: d.summary,
              },
              sources,
              error: null,
            };
          }
        }
      }
    } catch (err) {
      console.error("[market.server] AI extraction failed:", err);
    }
  }

  // 4. Heuristic extraction from Firecrawl results if AI key wasn't available
  if (webResults.length > 0) {
    const combinedText = webResults
      .map((r) => `${r.title} ${r.description} ${r.content}`)
      .join(" ");
    const extractedVal = extractValuationFromText(combinedText);
    if (extractedVal) {
      const name = yf?.longname || yf?.shortname || cleaned;
      const symbol = yf?.symbol || "PRIVATE";
      return {
        company: {
          id: normalizeCompanyId(symbol === "PRIVATE" ? name : symbol, name),
          rank: null,
          name,
          symbol,
          marketCapUsd: Math.round(extractedVal),
          priceUsd: null,
          country: "Global",
          sector: yf?.sectorDisp
            ? mapYahooSector(yf.sectorDisp, inferSectorFromCompany(name, symbol))
            : inferSectorFromCompany(name, symbol),
          exchange: yf?.exchDisp,
          isPrivate: !yf?.symbol,
          source: "firecrawl-ai",
          sourceUrl: sources[0]?.url,
          summary:
            webResults[0]?.description?.slice(0, 220) ||
            "Valuation extraído de busca profunda na web.",
        },
        sources,
        error: null,
      };
    }
  }

  // 5. Fallback to top fuzzy match in global catalog if available
  const firstFallback = catalogMatch.results[0];
  if (firstFallback) {
    return {
      company: firstFallback,
      sources: [
        { title: "CompaniesMarketCap — Catálogo Global", url: "https://companiesmarketcap.com/" },
      ],
      error: null,
    };
  }

  return {
    company: null,
    sources,
    error: webError
      ? `Busca profunda indisponível (${webError}). Você pode cadastrar a empresa manualmente com o valuation desejado.`
      : `Não encontramos um valor de mercado verificado para "${cleaned}". Tente outro nome/ticker ou informe o valuation manualmente.`,
  };
}

function mapYahooSector(yahooSector: string, fallback: string): string {
  const s = yahooSector.toLowerCase();
  if (s.includes("tech")) return "Tecnologia & IA";
  if (s.includes("financ")) return "Finanças & Pagamentos";
  if (s.includes("energy")) return "Energia & Petróleo";
  if (s.includes("health")) return "Saúde & Biotecnologia";
  if (s.includes("communication")) return "Telecomunicações";
  if (s.includes("consumer")) return "Consumo, Luxo & Mídia";
  if (s.includes("industrial") || s.includes("material")) return "Indústria & Mineração";
  return fallback;
}
