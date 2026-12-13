import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runAiGroupValuation } from "./valuation.server";

export const SpaceCoreSchema = z.object({
  name: z.string().min(1).max(160),
  groupName: z.string().min(1).max(160),
  tagline: z.string().max(500),
  sector: z.string().min(1).max(160),
  headquarters: z.string().min(1).max(300),
  baseValuationUsd: z.number().finite().min(0).max(100e12),
  annualRevenueUsd: z.number().finite().min(0).max(50e12),
});

export const AcquiredCompanySchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(160),
  symbol: z.string().max(30),
  country: z.string().max(120),
  sector: z.string().max(120),
  marketCapUsd: z.number().finite().min(0).max(50e12),
  priceUsd: z.number().finite().nullable(),
  ownershipPercent: z.number().finite().min(1).max(100),
  acquiredAt: z.string(),
  paidValuationUsd: z.number().finite().min(0),
  isPrivate: z.boolean().optional(),
  isProprietaryBrand: z.boolean().optional(),
  category: z.enum(["public", "division", "sports", "media", "own-brand"]).optional(),
  notes: z.string().max(800).optional(),
  source: z.enum([
    "companiesmarketcap-live",
    "yahoo-finance",
    "firecrawl-ai",
    "forbes-verified",
    "proprietary-brand",
    "manual",
    "fallback-snapshot",
  ]),
  sourceUrl: z.string().optional(),
  originalGlobalRank: z.number().int().nullable(),
});

export const evaluateSpaceGroup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        totalTop100MarketCapUsd: z.number().finite().positive().default(65e12),
        eventImpactPercent: z.number().finite().min(-45).max(45).default(0),
        apiKeys: z.array(z.string().min(10).max(200)).max(12).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runAiGroupValuation(data);
  });
