import { z } from "zod";
import { callSpaceAi, extractJsonFromAiText } from "./ai-provider.server";
import { formatSimDate } from "./calendar";
import { PERSONAL_CATEGORIES } from "./game-actions";
import type { AiExecutionMeta, PersonalIdea, SimCalendarDate, SpaceCoreConfig } from "./types";

const WIKI_UA = "SpaceGroupSimulator/1.0 (https://spacegroup.app; luxury-gallery)";
const FETCH_TIMEOUT_MS = 6000;

const BAD_IMAGE_RE =
  /(\.svg|flag_of|coat_of_arms|map_of|locator|blank_map|stub_icon|question_book|commons-logo|wiki|ambox|disambig)/i;

function isUsablePhotoUrl(url: string | undefined): url is string {
  if (!url || !url.startsWith("https://")) return false;
  if (BAD_IMAGE_RE.test(url)) return false;
  return true;
}

/** Strips Portuguese fluff/parentheses so Wikimedia finds exact real-world objects/places. */
export function normalizePhotoQuery(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/['"`]/g, " ")
    .replace(
      /\b(customizado|customizada|exclusivo|exclusiva|edição|limitada|triplex|penthouse|anel de diamante|iate|jato|jatinho|mansão|no|na|nos|nas|da|do|de|dos|das|para|com|metros|ultra long range)\b/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJsonWithTimeout(url: string, init?: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": WIKI_UA,
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipediaPhoto(query: string, lang: "en" | "pt"): Promise<string | null> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return null;
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    cleaned,
  )}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=900&format=json&origin=*`;
  const data = (await fetchJsonWithTimeout(url)) as {
    query?: {
      pages?: Record<
        string,
        {
          index?: number;
          thumbnail?: { source?: string; width?: number; height?: number };
        }
      >;
    };
  } | null;
  const pages = Object.values(data?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99),
  );
  for (const p of pages) {
    const src = p.thumbnail?.source;
    if (isUsablePhotoUrl(src) && (p.thumbnail?.width ?? 0) >= 220) {
      return src;
    }
  }
  return null;
}

async function searchWikimediaCommonsPhoto(query: string): Promise<string | null> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return null;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
    cleaned,
  )}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=900&format=json&origin=*`;
  const data = (await fetchJsonWithTimeout(url)) as {
    query?: {
      pages?: Record<
        string,
        {
          index?: number;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            mime?: string;
            width?: number;
          }>;
        }
      >;
    };
  } | null;
  const pages = Object.values(data?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99),
  );
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info) continue;
    const mime = info.mime ?? "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) continue;
    const candidate = info.thumburl ?? info.url;
    if (isUsablePhotoUrl(candidate) && (info.width ?? 0) >= 320) {
      return candidate;
    }
  }
  return null;
}

async function searchFirecrawlImage(query: string): Promise<string | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const firecrawlKey = process.env["FIRECRAWL_API_KEY"];
  if (!lovableKey || !firecrawlKey) return null;

  const data = (await fetchJsonWithTimeout(
    "https://connector-gateway.lovable.dev/firecrawl/v2/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": firecrawlKey,
      },
      body: JSON.stringify({
        query,
        limit: 4,
        sources: ["images"],
      }),
    },
  )) as {
    data?: {
      images?: Array<{ imageUrl?: string; url?: string }>;
    };
  } | null;

  for (const img of data?.data?.images ?? []) {
    const candidate = img.imageUrl ?? img.url;
    if (isUsablePhotoUrl(candidate)) return candidate;
  }
  return null;
}

/**
 * Resolves a real photograph URL for any real-world item/place/experience.
 * Tries Firecrawl Images (when configured on Lovable) + English/Portuguese Wikipedia + Wikimedia Commons.
 */
export async function resolveRealPhotoUrl(
  primaryQuery: string,
  fallbackQuery?: string,
): Promise<string | null> {
  const candidates = Array.from(
    new Set(
      [
        primaryQuery.trim(),
        fallbackQuery?.trim() ?? "",
        normalizePhotoQuery(primaryQuery),
        fallbackQuery ? normalizePhotoQuery(fallbackQuery) : "",
      ].filter((q) => q.length >= 2),
    ),
  );

  // 1) Firecrawl images returns exact product/luxury photos (Bugatti Mistral, Graff ring, watches) when available
  for (const q of candidates.slice(0, 2)) {
    const fc = await searchFirecrawlImage(q);
    if (fc) return fc;
  }

  // 2) English Wikipedia -> Wikimedia Commons -> Portuguese Wikipedia
  for (const q of candidates) {
    const enWiki = await searchWikipediaPhoto(q, "en");
    if (enWiki) return enWiki;
    const commons = await searchWikimediaCommonsPhoto(q);
    if (commons) return commons;
  }

  for (const q of candidates.slice(0, 2)) {
    const ptWiki = await searchWikipediaPhoto(q, "pt");
    if (ptWiki) return ptWiki;
  }

  return null;
}

const SearchBuySchema = z.object({
  items: z
    .array(
      z.object({
        category: z.enum(PERSONAL_CATEGORIES).catch("compras"),
        title: z
          .string()
          .min(2)
          .transform((v) => v.slice(0, 120)),
        description: z
          .string()
          .min(5)
          .transform((v) => v.slice(0, 400)),
        priceUsd: z.number().finite().min(1).max(50e9),
        durationDays: z
          .number()
          .finite()
          .transform((v) => Math.min(120, Math.max(0, Math.round(v)))),
        withSofia: z.boolean().catch(false),
        imageQuery: z
          .string()
          .min(2)
          .transform((v) => v.slice(0, 100)),
      }),
    )
    .min(1)
    .max(8),
});

const OFFLINE_META: AiExecutionMeta = {
  provider: "local-fallback",
  model: "offline",
  rotationsTriggered: 0,
};

/**
 * Universal personal shop search: Ryan types literally ANYTHING in the world
 * (car, watch, mansion, island, jet, artwork, trip, club, experience with Sofia...)
 * and gets real-priced purchasable options with real photographs.
 */
export async function searchAnythingToBuyAi(params: {
  query: string;
  core: SpaceCoreConfig;
  simDate: SimCalendarDate;
  personalCashUsd: number;
  apiKeys?: string[] | undefined;
}): Promise<{ items: PersonalIdea[]; error: string | null; aiMeta: AiExecutionMeta }> {
  const systemPrompt = [
    `Você é o broker global de aquisições pessoais e concierge particular do fundador da ${params.core.groupName} (bilionário brasileiro casado com a Sofia).`,
    "O usuário pode pesquisar LITERALMENTE QUALQUER COISA DO MUNDO para comprar ou viver: carros (de popular a hipercarro), relógios, mansões, ilhas, jatos, iates, obras de arte, joias, tênis raros, motos, helicópteros, vinícolas, viagens, restaurantes fechados, experiências românticas ou sensuais de casal (sem pornografia explícita) — SEM NENHUMA LIMITAÇÃO.",
    "Devolva de 4 a 6 opções REAIS e específicas que atendam exatamente ao que ele pesquisou (incluindo o item exato pedido + variantes reais/versões de edição limitada ou próximas no mercado real).",
    "Regras de cada item:",
    "- title: nome exato real em português/original (ex.: 'Ferrari LaFerrari Aperta', 'Rolex Daytona Cosmograph Platinum').",
    "- description: 1 a 2 frases objetivas com ficha/detalhes reais (motor, ano, localização, material ou o que inclui).",
    "- priceUsd: preço real de mercado em dólares inteiros (seja fiel à realidade — um tênis pode custar $1500, um carro $450000, uma mansão $45000000, uma ilha $120000000).",
    "- category: 'compras' para bens físicos/imóveis/colecionáveis; 'viagem' para destinos; 'casal' ou 'sensual' ou 'experiencia' para vivências.",
    "- durationDays: SEMPRE 0 para bens físicos comprados ('compras', que vão para o Patrimônio Pessoal); 1 a 30 para viagens/programas.",
    "- withSofia: true se envolver a Sofia.",
    "- imageQuery: termo CURTO e EXATO em INGLÊS para buscar a fotografia real desse objeto/lugar na Wikipedia/web (ex.: 'Ferrari LaFerrari', 'Gulfstream G800', '220 Central Park South', 'Patek Philippe Grandmaster Chime', 'Feadship superyacht'). Nunca use palavras genéricas como 'luxury' ou 'expensive' se existir o nome real.",
    'Responda ESTRITAMENTE em JSON: { "items": [ { "category", "title", "description", "priceUsd", "durationDays", "withSofia", "imageQuery" } ] }.',
  ].join("\n");

  const userPrompt = [
    `Data no simulador: ${formatSimDate(params.simDate)}`,
    `Caixa pessoal disponível: US$ ${Math.round(params.personalCashUsd).toLocaleString("en-US")}`,
    `Pesquisa livre do Ryan: "${params.query}"`,
    "Retorne as opções reais para comprar agora.",
  ].join("\n");

  const aiRes = await callSpaceAi({
    systemPrompt,
    userPrompt,
    expectJson: true,
    temperature: 0.7,
    thinkingLevel: "low",
    maxOutputTokens: 3072,
    apiKeys: params.apiKeys,
  });

  if (!aiRes) {
    return {
      items: [],
      error: "Nenhuma chave de IA conectada. Adicione suas chaves em 'Chaves IA'.",
      aiMeta: OFFLINE_META,
    };
  }

  let raw: unknown = null;
  try {
    raw = extractJsonFromAiText(aiRes.text);
  } catch {
    raw = null;
  }
  const parsed = SearchBuySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      items: [],
      error: "A IA não conseguiu montar os resultados dessa pesquisa. Tente de novo.",
      aiMeta: aiRes.meta,
    };
  }

  const now = new Date().toISOString();
  const resolved = await Promise.all(
    parsed.data.items.map(async (item, idx) => {
      const imageUrl = await resolveRealPhotoUrl(item.imageQuery, item.title);
      return {
        id: `shop-${Date.now()}-${idx}-${Math.floor(Math.random() * 9999)}`,
        category: item.category,
        title: item.title,
        description: item.description,
        priceUsd: Math.round(item.priceUsd),
        durationDays: item.category === "compras" ? 0 : item.durationDays,
        withSofia: item.withSofia,
        generatedAt: now,
        imageUrl: imageUrl ?? undefined,
        imageQuery: item.imageQuery,
      } satisfies PersonalIdea;
    }),
  );

  return { items: resolved, error: null, aiMeta: aiRes.meta };
}

/** Backfills real photographs for owned PersonalAssets that don't have an imageUrl yet. */
export async function resolveBatchAssetPhotos(
  items: Array<{ id: string; name: string; description?: string | undefined }>,
  apiKeys?: string[] | undefined,
): Promise<Record<string, string>> {
  const limited = items.slice(0, 12);
  if (limited.length === 0) return {};

  // Ask Gemini quickly for crisp English photo search terms if AI is available (great for Portuguese titles!)
  const englishQueries = new Map<string, string>();
  const aiRes = await callSpaceAi({
    systemPrompt:
      'Para cada item fornecido, devolva um termo curto e exato em INGLÊS para buscar a foto real dele na Wikipedia/web (ex.: "Penthouse Triplex no 220 Central Park South, NY" -> "220 Central Park South New York", "Iate Customizado Feadship de 78 Metros" -> "Feadship superyacht", "Anel de Diamante Vivid Blue da Graff" -> "Graff blue diamond ring"). Responda ESTRITAMENTE em JSON: { "queries": { "<id>": "<english query>" } }.',
    userPrompt: JSON.stringify(limited.map((i) => ({ id: i.id, name: i.name }))),
    expectJson: true,
    temperature: 0.2,
    thinkingLevel: "low",
    maxOutputTokens: 1024,
    apiKeys,
  });
  if (aiRes) {
    try {
      const parsed = z
        .object({ queries: z.record(z.string(), z.string()) })
        .safeParse(extractJsonFromAiText(aiRes.text));
      if (parsed.success) {
        for (const [k, v] of Object.entries(parsed.data.queries)) {
          englishQueries.set(k, v);
        }
      }
    } catch {
      // Ignore AI helper parse failure and fall back directly to normalized names
    }
  }

  const out: Record<string, string> = {};
  await Promise.all(
    limited.map(async (item) => {
      const q = englishQueries.get(item.id) ?? item.name;
      const url = await resolveRealPhotoUrl(q, item.name);
      if (url) out[item.id] = url;
    }),
  );
  return out;
}
