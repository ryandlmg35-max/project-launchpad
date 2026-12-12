import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  deepDiscoverCompany,
  getGlobalRankingPage,
  refreshLiveQuotesForSymbols,
  searchCatalogCompanies,
} from "./market.server";

export const getGlobalRanking = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        limit: z.number().int().min(20).max(500).optional(),
        forceRefresh: z.boolean().optional(),
      })
      .optional()
      .parse(d),
  )
  .handler(async ({ data }) => {
    return getGlobalRankingPage(data?.limit ?? 150, data?.forceRefresh ?? false);
  });

export const searchGlobalCompanies = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        query: z.string().max(120).default(""),
        country: z.string().max(80).optional(),
        sector: z.string().max(80).optional(),
        limit: z.number().int().min(5).max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return searchCatalogCompanies(data);
  });

export const deepLookupCompany = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        query: z.string().trim().min(2).max(160),
        apiKeys: z.array(z.string().min(10).max(200)).max(12).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return deepDiscoverCompany(data.query, data.apiKeys);
  });

export const refreshPortfolioQuotes = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        items: z
          .array(
            z.object({
              id: z.string().min(1).max(120),
              symbol: z.string().max(30),
              name: z.string().min(1).max(160),
            }),
          )
          .max(200),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return refreshLiveQuotesForSymbols(data.items);
  });
