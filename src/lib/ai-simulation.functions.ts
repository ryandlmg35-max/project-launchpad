import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { probeAiKeyPool } from "./ai-provider.server";
import {
  generateRandomCorporateEvent,
  resolveCorporateEvent,
  runBoardroomChat,
  runDirectCharacterChat,
  runNegotiationTurn,
} from "./ai-simulation.server";
import { AcquiredCompanySchema, SpaceCoreSchema } from "./valuation.functions";

const ApiKeysSchema = z.array(z.string().min(10).max(200)).max(12).optional();

const GlobalCompanySchema = z.object({
  id: z.string().min(1),
  rank: z.number().int().nullable(),
  name: z.string().min(1),
  symbol: z.string(),
  marketCapUsd: z.number().finite().positive(),
  priceUsd: z.number().finite().nullable(),
  country: z.string(),
  sector: z.string(),
  exchange: z.string().optional(),
  isPrivate: z.boolean().optional(),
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
  summary: z.string().optional(),
});

const CorporateEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  severity: z.enum(["critico", "alto", "oportunidade", "regulatorio"]),
  affectedAsset: z.string().min(1),
  category: z.string().min(1),
  briefing: z.string().min(1),
  createdAt: z.string(),
  options: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      riskLevel: z.enum(["baixo", "medio", "alto"]),
      hint: z.string(),
    }),
  ),
  status: z.enum(["active", "resolved"]),
});

export const negotiateAcquisition = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        target: GlobalCompanySchema,
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        offerValuationUsd: z.number().finite().positive(),
        offerPercent: z.number().finite().min(1).max(100),
        userMessage: z.string().trim().min(1).max(1000),
        history: z
          .array(
            z.object({
              id: z.string(),
              role: z.enum(["user", "counterparty", "system"]),
              speaker: z.string(),
              content: z.string(),
              timestamp: z.string(),
              offerValuationUsd: z.number().optional(),
              offerPercent: z.number().optional(),
            }),
          )
          .max(30),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runNegotiationTurn(data);
  });

export const generateCorporateEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        previousTitles: z.array(z.string()).max(30),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return generateRandomCorporateEvent(data);
  });

export const resolveEventDecision = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        event: CorporateEventSchema,
        decisionText: z.string().trim().min(2).max(800),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return resolveCorporateEvent(data);
  });

export const chatWithBoardroom = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        activeEvents: z.array(CorporateEventSchema).max(10),
        history: z
          .array(
            z.object({
              id: z.string(),
              role: z.enum(["user", "assistant"]),
              speaker: z.string(),
              content: z.string(),
              timestamp: z.string(),
            }),
          )
          .max(30),
        userMessage: z.string().trim().min(1).max(1200),
        divisionsSummary: z.string().max(2500).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runBoardroomChat(data);
  });

export const chatWithExecutiveContact = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        channel: z.enum(["axion", "sofia"]),
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        activeEvents: z.array(CorporateEventSchema).max(10),
        history: z
          .array(
            z.object({
              id: z.string(),
              role: z.enum(["user", "assistant"]),
              speaker: z.string(),
              content: z.string(),
              timestamp: z.string(),
            }),
          )
          .max(30),
        userMessage: z.string().trim().min(1).max(1200),
        divisionsSummary: z.string().max(2500).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runDirectCharacterChat(data);
  });

export const testAiKeyPool = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return probeAiKeyPool(data.apiKeys);
  });
