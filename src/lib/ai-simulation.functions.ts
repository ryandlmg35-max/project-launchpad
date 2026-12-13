import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getServerAiAvailability, probeAiKeyPool } from "./ai-provider.server";
import {
  evaluateConsequenceAi,
  generatePersonalIdeasAi,
  runCharacterInitiative,
} from "./ai-life.server";
import { resolveBatchAssetPhotos, searchAnythingToBuyAi } from "./lifestyle-shop.server";
import {
  generateMonthlyClosingReport,
  resolveCorporateEvent,
  runAutonomousWorldPulse,
  runBoardroomChat,
  runDirectCharacterChat,
  runNegotiationTurn,
} from "./ai-simulation.server";
import { AcquiredCompanySchema, SpaceCoreSchema } from "./valuation.functions";

const ApiKeysSchema = z.array(z.string().min(10).max(200)).max(12).optional();

const SimDateSchema = z.object({
  year: z.number().int().min(2020).max(2200),
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(30),
});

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
  mode: z.enum(["autonomous", "challenge"]).default("challenge"),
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

export const getAiStatus = createServerFn({ method: "GET" }).handler(async () => {
  return getServerAiAvailability();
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
        cashBalanceUsd: z.number().finite().optional(),
        simDate: SimDateSchema.optional(),
        offerValuationUsd: z.number().finite().positive(),
        offerPercent: z.number().finite().min(1).max(100),
        userMessage: z.string().trim().min(1).max(1200),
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
        divisionsSummary: z.string().max(6000).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runNegotiationTurn(data);
  });

export const triggerWorldPulse = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        divisionsSummary: z.string().max(6000).optional(),
        lifeContext: z.string().max(6500).optional(),
        recentEventsSummary: z.array(z.string()).max(20),
        recentChatsSummary: z.string().max(2500).default(""),
        forceMode: z.enum(["autonomous", "challenge"]).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runAutonomousWorldPulse(data);
  });

export const resolveEventDecision = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        event: CorporateEventSchema,
        decisionText: z.string().trim().min(2).max(1000),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        divisionsSummary: z.string().max(6000).optional(),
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
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        activeEvents: z.array(CorporateEventSchema).max(15),
        recentEventsSummary: z.array(z.string()).max(15).optional(),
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
        userMessage: z.string().trim().min(1).max(1400),
        divisionsSummary: z.string().max(6000).optional(),
        lifeContext: z.string().max(6500).optional(),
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
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        activeEvents: z.array(CorporateEventSchema).max(15),
        recentEventsSummary: z.array(z.string()).max(15).optional(),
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
        userMessage: z.string().trim().min(1).max(1400),
        divisionsSummary: z.string().max(6000).optional(),
        lifeContext: z.string().max(6500).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runDirectCharacterChat(data);
  });

export const generateMonthlyClosing = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        divisions: z
          .array(
            z.object({
              id: z.string(),
              name: z.string(),
              ceoName: z.string(),
              headquarters: z.string(),
              totalMarketCapUsd: z.number().finite().min(0),
              assetNames: z.array(z.string()),
            }),
          )
          .min(1)
          .max(20),
        year: z.number().int().min(2020).max(2200),
        month: z.number().int().min(1).max(12),
        cashBalanceUsd: z.number().finite(),
        reputationScore: z.number().finite().min(0).max(100),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        monthEventsSummary: z.array(z.string()).max(30),
        monthLedgerNetUsd: z.number().finite(),
        monthLedgerSummary: z.array(z.string()).max(30),
        directivesSummary: z.string().max(8000).optional(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const started = Date.now();
      const first = await generateMonthlyClosingReport(data);
      if (first.report) return first;
      // Only retry immediately if the first attempt failed quickly (avoid HTTP gateway timeout)
      if (Date.now() - started < 10_000) {
        return await generateMonthlyClosingReport(data);
      }
      return first;
    } catch (err) {
      console.error("[generateMonthlyClosing] Unexpected error:", err);
      return {
        report: null,
        error:
          err instanceof Error
            ? `Erro interno na auditoria mensal: ${err.message}`
            : "Erro interno ao gerar auditoria mensal.",
      };
    }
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

export const characterInitiative = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        channel: z.enum(["axion", "sofia"]),
        trigger: z.string().min(3).max(600),
        isPeriodic: z.boolean(),
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        activeEvents: z.array(CorporateEventSchema).max(15),
        recentEventsSummary: z.array(z.string()).max(15).optional(),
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
        divisionsSummary: z.string().max(6000).optional(),
        lifeContext: z.string().max(6500).optional(),
        secondsSinceUserSpoke: z.number().finite().min(0),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return runCharacterInitiative(data);
  });

export const generatePersonalIdeas = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        core: SpaceCoreSchema,
        simDate: SimDateSchema,
        personalCashUsd: z.number().finite(),
        focus: z.string().max(300),
        recentLifeSummary: z.string().max(2500),
        recentChatsSummary: z.string().max(2500),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return generatePersonalIdeasAi(data);
  });

export const evaluateConsequence = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        request: z.object({
          kind: z.enum([
            "chat_action",
            "acquisition",
            "divestment",
            "project_done",
            "project_cancelled",
            "personal_spend",
            "executive_change",
            "payroll",
            "event_ignored",
            "finance",
            "follow_up",
            "directive",
            "asset_change",
            "other",
          ]),
          title: z.string().min(2).max(300),
          details: z.string().min(2).max(1800),
          isFollowUp: z.boolean().optional(),
          followUpId: z.string().optional(),
        }),
        core: SpaceCoreSchema,
        acquisitions: z.array(AcquiredCompanySchema).max(200),
        spaceGroupRank: z.number().int().min(1),
        spaceGroupMarketCapUsd: z.number().finite().min(0),
        reputationScore: z.number().finite().min(0).max(100),
        cashBalanceUsd: z.number().finite(),
        simDate: SimDateSchema,
        financeSummary: z.string().max(1500),
        divisionsSummary: z.string().max(6000).optional(),
        lifeContext: z.string().max(6500).optional(),
        recentConsequences: z.array(z.string().max(300)).max(8),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return evaluateConsequenceAi(data);
  });

export const searchPersonalMarket = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        query: z.string().trim().min(2).max(200),
        core: SpaceCoreSchema,
        simDate: SimDateSchema,
        personalCashUsd: z.number().finite(),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    return searchAnythingToBuyAi(data);
  });

export const resolvePersonalPhotos = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        items: z
          .array(
            z.object({
              id: z.string().min(1),
              name: z.string().min(1).max(160),
              description: z.string().max(400).optional(),
            }),
          )
          .max(12),
        apiKeys: ApiKeysSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const photos = await resolveBatchAssetPhotos(data.items, data.apiKeys);
    return { photos };
  });
