const GATEWAY_V2 = "https://connector-gateway.lovable.dev/firecrawl/v2";

export type WebResult = { url: string; title: string; description: string; content: string };

export async function deepWebSearch(query: string, limit: number): Promise<WebResult[]> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const firecrawlKey = process.env["FIRECRAWL_API_KEY"];
  if (!lovableKey || !firecrawlKey) throw new Error("Search keys are not configured");

  const res = await fetch(`${GATEWAY_V2}/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": firecrawlKey,
    },
    body: JSON.stringify({
      query,
      limit,
      scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Firecrawl search failed [${res.status}]: ${body}`);
    throw new Error(`Search failed [${res.status}]`);
  }
  const json = (await res.json()) as {
    data?: { web?: Array<{ url?: string; title?: string; description?: string; markdown?: string }> };
  };
  return (json.data?.web ?? []).map((r) => ({
    url: r.url ?? "",
    title: r.title ?? r.url ?? "",
    description: r.description ?? "",
    content: (r.markdown ?? "").slice(0, 4000),
  }));
}
