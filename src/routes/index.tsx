import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  Brain,
  Building2,
  Calendar,
  CalendarCheck2,
  Cloud,
  Crown,
  Download,
  Flame,
  Hammer,
  Heart,
  ShieldAlert,
  KeyRound,
  Layers,
  MessageSquare,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Upload,
  Wallet,
} from "lucide-react";

import { AcquireModal } from "@/components/space/AcquireModal";
import { AcquisitionTerminal } from "@/components/space/AcquisitionTerminal";
import { AiKeysModal } from "@/components/space/AiKeysModal";
import { CloudAccountModal } from "@/components/space/CloudAccountModal";
import { useCloudSync } from "@/lib/use-cloud-sync";
import { AiValuationPanel } from "@/components/space/AiValuationPanel";
import { BoardroomChat } from "@/components/space/BoardroomChat";
import { FinanceHealthPanel } from "@/components/space/FinanceHealthPanel";
import { HqMapModal, type HqMapTarget } from "@/components/space/HqMapModal";
import { LiveNewsTicker } from "@/components/space/LiveNewsTicker";
import { PersonalLifePanel } from "@/components/space/PersonalLifePanel";
import { ProjectsPanel } from "@/components/space/ProjectsPanel";
import { DivisionsPanel } from "@/components/space/DivisionsPanel";
import { EditDivisionModal } from "@/components/space/EditDivisionModal";
import { EditSpaceCoreModal } from "@/components/space/EditSpaceCoreModal";
import { EmpirePortfolio } from "@/components/space/EmpirePortfolio";
import { EventsCenter, type WorldClockSpeed } from "@/components/space/EventsCenter";
import { GlobalRankingTable } from "@/components/space/GlobalRankingTable";
import { HeroTelemetry } from "@/components/space/HeroTelemetry";
import { MonthlyClosingModal } from "@/components/space/MonthlyClosingModal";
import { SpaceLogo } from "@/components/space/SpaceLogo";
import { TreasuryPanel, type CalendarSpeed } from "@/components/space/TreasuryPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadSavedApiKeys, saveApiKeys } from "@/lib/ai-keys";
import {
  chatWithBoardroom,
  characterInitiative,
  evaluateConsequence,
  chatWithExecutiveContact,
  generateMonthlyClosing,
  generatePersonalIdeas,
  getAiStatus,
  resolveEventDecision,
  resolvePersonalPhotos,
  searchPersonalMarket,
  triggerWorldPulse,
} from "@/lib/ai-simulation.functions";
import { advanceSimDay, formatSimDate, startNextSimMonth } from "@/lib/calendar";
import { buildSpaceDivisions, type SpaceDivisionSummary } from "@/lib/divisions";
import { applyConsequenceResult } from "@/lib/consequences";
import { appendCashTransaction } from "@/lib/economy";
import {
  buildFinanceSummary,
  creditBlockMessage,
  tickFinanceDay,
  type ConsequenceRequest,
} from "@/lib/finance";
import {
  applyGameActions,
  applyIdeaPurchase,
  applyMonthlyUpkeep,
  buildLifeContext,
  sellPersonalAsset,
  tickWorldDay,
  transferGroupToPersonal,
  type DivisionDefaults,
} from "@/lib/game-actions";
import {
  applyDirectivesToMonthlyReport,
  buildLiveNewsHeadlines,
  buildPrimitivesPromptContext,
  settleMonthlyPrimitives,
} from "@/lib/primitives";
import { formatPercent, formatRank, formatUsdCompact } from "@/lib/format";
import {
  getGlobalRanking,
  refreshPortfolioQuotes,
  searchGlobalCompanies,
} from "@/lib/market.functions";
import {
  createInitialEmpireState,
  loadEmpireState,
  parseImportedEmpireJson,
  saveEmpireState,
} from "@/lib/storage";
import type {
  AcquiredCompany,
  ChatChannelId,
  CorporateEvent,
  DivisionOverride,
  EmpireState,
  GlobalCompany,
  MonthlyClosingReport,
  PersonalIdea,
  SpaceCoreConfig,
} from "@/lib/types";
import { evaluateSpaceGroup } from "@/lib/valuation.functions";
import { buildGlobalRanking, computeQuantitativeValuation } from "@/lib/valuation-math";

const rankingQueryOptions = queryOptions({
  queryKey: ["global-ranking"],
  queryFn: () => getGlobalRanking({ data: { limit: 150, forceRefresh: false } }),
  staleTime: 5 * 60 * 1000,
});

const aiStatusQueryOptions = queryOptions({
  queryKey: ["ai-server-status"],
  queryFn: () => getAiStatus(),
  staleTime: 5 * 60 * 1000,
});

function pickNextIntervalSeconds(speed: WorldClockSpeed): number {
  if (speed === "fast") {
    return 20 + Math.floor(Math.random() * 16);
  }
  return 45 + Math.floor(Math.random() * 31);
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        name: "description",
        content:
          "Império global da Space Group: calendário autônomo, caixa real com consequências, folha mensal por divisão, negociações M&A, chats com Axion e Sofia e ranking mundial oficial.",
      },
      { property: "og:title", content: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        property: "og:description",
        content:
          "Simulador corporativo vivo da Space Group com IA em tempo real, caixa e folha mensal, eventos autônomos e ranking mundial.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(rankingQueryOptions),
      context.queryClient.ensureQueryData(aiStatusQueryOptions),
    ]);
  },
  component: SpaceGroupTerminal,
});

function SpaceGroupTerminal() {
  const qc = useQueryClient();
  const { data: rankingData } = useSuspenseQuery(rankingQueryOptions);
  const { data: serverAiStatus } = useSuspenseQuery(aiStatusQueryOptions);

  const [empire, setEmpire] = useState<EmpireState>(() => createInitialEmpireState());
  const [apiKeys, setApiKeys] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("divisions");
  const [absorbFullAcquisitions, setAbsorbFullAcquisitions] = useState(false);

  // Autonomous World Pulse Clock + Living Corporate Calendar Clock
  const [clockSpeed, setClockSpeed] = useState<WorldClockSpeed>("normal");
  const [calendarSpeed, setCalendarSpeed] = useState<CalendarSpeed>("normal");
  const [secondsToNextPulse, setSecondsToNextPulse] = useState<number | null>(null);

  const [selectedTarget, setSelectedTarget] = useState<GlobalCompany | null>(null);
  const [acquireOpen, setAcquireOpen] = useState(false);
  const [editCoreOpen, setEditCoreOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<SpaceDivisionSummary | null>(null);
  const [editDivisionOpen, setEditDivisionOpen] = useState(false);
  const [monthlyModalOpen, setMonthlyModalOpen] = useState(false);
  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [mapTarget, setMapTarget] = useState<HqMapTarget | null>(null);
  const [unreadChats, setUnreadChats] = useState<Partial<Record<ChatChannelId, number>>>({});
  const [allowProactive, setAllowProactive] = useState<Record<ChatChannelId, boolean>>({
    axion: false,
    sofia: true,
    boardroom: false,
  });
  const [generatingIdeas, setGeneratingIdeas] = useState(false);
  const [searchingMarket, setSearchingMarket] = useState(false);
  const [marketSearchResults, setMarketSearchResults] = useState<PersonalIdea[]>([]);
  const [lastMarketQuery, setLastMarketQuery] = useState("");
  const [resolvingPhotos, setResolvingPhotos] = useState(false);
  const [activeChatChannel, setActiveChatChannel] = useState<ChatChannelId>("axion");
  const [sendingChatChannel, setSendingChatChannel] = useState<ChatChannelId | null>(null);
  const [resolvingEventId, setResolvingEventId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const initialBootstrapRanRef = useRef(false);
  const pulseInFlightRef = useRef(false);
  const closingInFlightRef = useRef(false);
  const initiativeInFlightRef = useRef(false);
  const initiativeQueueRef = useRef<
    Array<{ channel: "axion" | "sofia"; trigger: string; isPeriodic: boolean }>
  >([]);
  const lastUserSpokeAtRef = useRef(Date.now());
  const lastSpokeByChannelRef = useRef<Record<ChatChannelId, number>>({
    axion: 0,
    sofia: 0,
    boardroom: 0,
  });
  const allowProactiveRef = useRef(allowProactive);
  allowProactiveRef.current = allowProactive;
  const sendingChatChannelRef = useRef<ChatChannelId | null>(null);
  sendingChatChannelRef.current = sendingChatChannel;
  const lastAuditAttemptRef = useRef(0);
  const consequenceInFlightRef = useRef(false);
  const consequenceQueueRef = useRef<ConsequenceRequest[]>([]);
  const triedPhotoIdsRef = useRef<Set<string>>(new Set());
  const photoResolveInFlightRef = useRef(false);
  const aiAvailableRef = useRef(false);
  const uiRef = useRef<{ activeTab: string; activeChatChannel: ChatChannelId }>({
    activeTab: "divisions",
    activeChatChannel: "axion",
  });

  const callEvaluateAi = useServerFn(evaluateSpaceGroup);
  const callRefreshRanking = useServerFn(getGlobalRanking);
  const callRefreshQuotes = useServerFn(refreshPortfolioQuotes);
  const callSearchCompany = useServerFn(searchGlobalCompanies);
  const callWorldPulse = useServerFn(triggerWorldPulse);
  const callResolveEvent = useServerFn(resolveEventDecision);
  const callBoardChat = useServerFn(chatWithBoardroom);
  const callDirectContactChat = useServerFn(chatWithExecutiveContact);
  const callMonthlyClosing = useServerFn(generateMonthlyClosing);
  const callInitiative = useServerFn(characterInitiative);
  const callPersonalIdeas = useServerFn(generatePersonalIdeas);
  const callSearchPersonalMarket = useServerFn(searchPersonalMarket);
  const callResolvePersonalPhotos = useServerFn(resolvePersonalPhotos);
  const callConsequence = useServerFn(evaluateConsequence);

  useEffect(() => {
    const loaded = loadEmpireState();
    setEmpire(loaded);
    setApiKeys(loadSavedApiKeys());
    setHydrated(true);
    if (loaded.pendingMonthlyClosing) {
      setMonthlyModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveEmpireState(empire);
  }, [empire, hydrated]);

  const cloud = useCloudSync({
    empire,
    hydrated,
    onRestore: (restored) => {
      setEmpire(restored);
      if (restored.pendingMonthlyClosing) setMonthlyModalOpen(true);
    },
  });

  const aiAvailable =
    apiKeys.length > 0 || serverAiStatus.hasServerGeminiKeys || serverAiStatus.hasLovableGateway;

  const handleSaveApiKeys = (nextKeys: string[]) => {
    setApiKeys(nextKeys);
    saveApiKeys(nextKeys);
  };

  const quantitativeValuation = useMemo(
    () =>
      computeQuantitativeValuation(
        empire.core,
        empire.acquisitions,
        rankingData.meta.totalTop100MarketCapUsd,
        empire.eventImpactPercent,
      ),
    [
      empire.core,
      empire.acquisitions,
      empire.eventImpactPercent,
      rankingData.meta.totalTop100MarketCapUsd,
    ],
  );

  const activeValuation = useMemo(() => {
    if (
      empire.lastValuation &&
      empire.lastValuation.engine !== "quantitative-engine" &&
      Math.abs(empire.lastValuation.sumOfPartsUsd - quantitativeValuation.sumOfPartsUsd) < 1e6 &&
      Math.abs((empire.lastValuation.eventImpactPercent ?? 0) - empire.eventImpactPercent) < 0.05
    ) {
      return empire.lastValuation;
    }
    return quantitativeValuation;
  }, [empire.lastValuation, empire.eventImpactPercent, quantitativeValuation]);

  const rankedResult = useMemo(
    () =>
      buildGlobalRanking(
        rankingData.companies,
        empire.core.groupName,
        activeValuation.aiMarketCapUsd,
        empire.acquisitions,
        absorbFullAcquisitions,
      ),
    [
      rankingData.companies,
      empire.core.groupName,
      activeValuation.aiMarketCapUsd,
      empire.acquisitions,
      absorbFullAcquisitions,
    ],
  );

  const activeEvents = useMemo(
    () => empire.events.filter((e) => e.status === "active"),
    [empire.events],
  );

  const spaceDivisions = useMemo(() => {
    const ratio =
      activeValuation.sumOfPartsUsd > 0
        ? activeValuation.aiMarketCapUsd / activeValuation.sumOfPartsUsd
        : 1;
    return buildSpaceDivisions({
      core: empire.core,
      acquisitions: empire.acquisitions,
      divisionOverrides: empire.divisionOverrides ?? {},
      synergyMultiplierRatio: ratio,
    });
  }, [
    empire.core,
    empire.acquisitions,
    empire.divisionOverrides,
    activeValuation.aiMarketCapUsd,
    activeValuation.sumOfPartsUsd,
  ]);

  const divisionsPromptSummary = useMemo(
    () =>
      spaceDivisions
        .map(
          (d) =>
            `- id=${d.id} | ${d.name} | Market Cap: ${formatUsdCompact(d.totalMarketCapUsd)} | CEO: ${d.ceoName} | Sede: ${d.headquarters} | Empresas: ${d.assets.map((a) => a.name).join(", ")}`,
        )
        .join("\n")
        .slice(0, 5500),
    [spaceDivisions],
  );

  const divisionDefaults = useMemo<DivisionDefaults>(() => {
    const out: DivisionDefaults = {};
    for (const d of spaceDivisions) {
      out[d.id] = {
        name: d.name,
        ceoName: d.ceoName,
        ceoTitle: d.ceoTitle,
        headquarters: d.headquarters,
      };
    }
    return out;
  }, [spaceDivisions]);

  const lifeContext = useMemo(
    () =>
      buildLifeContext({
        projects: empire.projects,
        personal: empire.personal,
        finance: empire.finance,
        cashBalanceUsd: empire.cashBalanceUsd,
        pendingConsequences: empire.pendingConsequences,
        directives: empire.directives,
        recurringFlows: empire.recurringFlows,
        worldFacts: empire.worldFacts,
        relationships: empire.relationships,
      }),
    [
      empire.projects,
      empire.personal,
      empire.finance,
      empire.cashBalanceUsd,
      empire.pendingConsequences,
      empire.directives,
      empire.recurringFlows,
      empire.worldFacts,
      empire.relationships,
    ],
  );

  const liveNewsItems = useMemo(() => buildLiveNewsHeadlines(empire), [empire]);

  const recentEventsSummary = useMemo(
    () =>
      empire.events.slice(0, 10).map((e) => {
        const delta = e.outcome ? ` [${formatPercent(e.outcome.valuationDeltaPercent, true)}]` : "";
        return `- [${e.mode.toUpperCase()}] ${e.title}${delta}`;
      }),
    [empire.events],
  );

  const recentChatsSummary = useMemo(() => {
    const snippets: string[] = [];
    const lastAxion = empire.axionMessages.slice(-2);
    const lastSofia = empire.sofiaMessages.slice(-2);
    const lastBoard = empire.boardMessages.slice(-2);
    for (const m of [...lastAxion, ...lastSofia, ...lastBoard]) {
      snippets.push(`${m.speaker}: ${m.content.slice(0, 180)}`);
    }
    return snippets.join("\n");
  }, [empire.axionMessages, empire.sofiaMessages, empire.boardMessages]);

  const liveSnapshotRef = useRef({
    empire,
    apiKeys,
    activeValuation,
    rankedResult,
    spaceDivisions,
    divisionsPromptSummary,
    recentEventsSummary,
    recentChatsSummary,
    divisionDefaults,
    lifeContext,
  });
  liveSnapshotRef.current = {
    empire,
    apiKeys,
    activeValuation,
    rankedResult,
    spaceDivisions,
    divisionsPromptSummary,
    recentEventsSummary,
    recentChatsSummary,
    divisionDefaults,
    lifeContext,
  };

  aiAvailableRef.current = aiAvailable;
  uiRef.current = { activeTab, activeChatChannel };

  useEffect(() => {
    if (activeTab === "boardroom") {
      setUnreadChats((prev) =>
        prev[activeChatChannel] ? { ...prev, [activeChatChannel]: 0 } : prev,
      );
    }
  }, [activeTab, activeChatChannel]);

  const sectorsCount = useMemo(() => {
    const s = new Set<string>([empire.core.sector]);
    empire.acquisitions.forEach((a) => s.add(a.sector));
    return s.size;
  }, [empire.core.sector, empire.acquisitions]);

  const countriesCount = useMemo(() => {
    const c = new Set<string>([empire.core.headquarters]);
    empire.acquisitions.forEach((a) => c.add(a.country));
    return c.size;
  }, [empire.core.headquarters, empire.acquisitions]);

  const aiMutation = useMutation({
    mutationFn: (vars: {
      core: SpaceCoreConfig;
      acquisitions: AcquiredCompany[];
      eventImpactPercent: number;
      silent?: boolean;
    }) =>
      callEvaluateAi({
        data: {
          core: vars.core,
          acquisitions: vars.acquisitions,
          totalTop100MarketCapUsd: rankingData.meta.totalTop100MarketCapUsd,
          eventImpactPercent: vars.eventImpactPercent,
          apiKeys:
            liveSnapshotRef.current.apiKeys.length > 0
              ? liveSnapshotRef.current.apiKeys
              : undefined,
        },
      }).then((report) => ({ report, silent: Boolean(vars.silent) })),
    onSuccess: ({ report, silent }) => {
      setEmpire((prev) => {
        const nextHistory = [...prev.history];
        const last = nextHistory[nextHistory.length - 1];
        if (last && Math.abs(last.sumOfPartsUsd - report.sumOfPartsUsd) < 1e6) {
          nextHistory[nextHistory.length - 1] = { ...last, marketCapUsd: report.aiMarketCapUsd };
        }
        return { ...prev, lastValuation: report, history: nextHistory };
      });
      if (!silent) {
        toast.success(
          report.engine !== "quantitative-engine"
            ? `Valuation IA (${report.keySlotUsed ?? report.modelLabel}): ${formatUsdCompact(report.aiMarketCapUsd)}`
            : `Soma das Partes: ${formatUsdCompact(report.aiMarketCapUsd)}`,
        );
      }
    },
    onError: () => {
      toast.error("Não foi possível consultar a IA para Valuation agora.");
    },
  });

  const monthlyClosingMutation = useMutation({
    mutationFn: async () => {
      closingInFlightRef.current = true;
      const snap = liveSnapshotRef.current;
      const { year, month } = snap.empire.calendar;
      const monthTx = snap.empire.ledger.filter(
        (t) => t.simDate.year === year && t.simDate.month === month,
      );
      const monthLedgerNetUsd = monthTx.reduce((s, t) => s + t.amountUsd, 0);
      const monthLedgerSummary = monthTx
        .slice(0, 15)
        .map(
          (t) =>
            `${formatSimDate(t.simDate)} | ${t.amountUsd >= 0 ? "+" : ""}${formatUsdCompact(t.amountUsd)} | ${t.title}`,
        );

      return callMonthlyClosing({
        data: {
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          divisions: snap.spaceDivisions.map((d) => ({
            id: d.id,
            name: d.name,
            ceoName: d.ceoName,
            headquarters: d.headquarters,
            totalMarketCapUsd: d.totalMarketCapUsd,
            assetNames: d.assets.map((a) => a.name),
          })),
          year,
          month,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          reputationScore: snap.empire.reputationScore,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          monthEventsSummary: snap.recentEventsSummary,
          monthLedgerNetUsd,
          monthLedgerSummary,
          directivesSummary: buildPrimitivesPromptContext(snap.empire).slice(0, 7500),
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
    },
    onSettled: () => {
      closingInFlightRef.current = false;
    },
    onSuccess: ({ report, error }) => {
      if (error || !report) {
        toast.error(error ?? "Não foi possível auditar o fechamento do mês.", {
          id: "month-audit-error",
        });
        return;
      }
      setEmpire((prev) => ({
        ...prev,
        pendingMonthlyClosing: applyDirectivesToMonthlyReport(report, prev.directives),
      }));
      setMonthlyModalOpen(true);
      toast.warning(`Fechamento de ${report.monthLabel} pronto — revise e libere os salários!`);
    },
    onError: (err) => {
      console.error("[monthlyClosingMutation] Failed:", err);
      const detail = err instanceof Error ? err.message.slice(0, 140) : "";
      toast.error("Erro ao gerar auditoria mensal pela IA. Tentando de novo em instantes.", {
        id: "month-audit-error",
        ...(detail ? { description: detail } : {}),
      });
    },
  });

  const triggerMonthAudit = useCallback(() => {
    if (closingInFlightRef.current || liveSnapshotRef.current.empire.pendingMonthlyClosing) return;
    if (Date.now() - lastAuditAttemptRef.current < 15_000) return;
    lastAuditAttemptRef.current = Date.now();
    monthlyClosingMutation.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const worldPulseMutation = useMutation({
    mutationFn: async (vars?: { silentOnError?: boolean }) => {
      pulseInFlightRef.current = true;
      const snap = liveSnapshotRef.current;
      const res = await callWorldPulse({
        data: {
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          reputationScore: snap.empire.reputationScore,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          simDate: snap.empire.calendar,
          divisionsSummary: snap.divisionsPromptSummary,
          lifeContext: snap.lifeContext,
          recentEventsSummary: snap.recentEventsSummary,
          recentChatsSummary: snap.recentChatsSummary,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      return { res, silentOnError: Boolean(vars?.silentOnError) };
    },
    onSettled: () => {
      pulseInFlightRef.current = false;
    },
    onSuccess: ({ res, silentOnError }) => {
      if (res.error || !res.event) {
        if (!silentOnError && res.error) {
          toast.error(res.error);
        }
        return;
      }

      const ev = res.event;
      const rawProactive = res.proactiveMessage;
      const canAcceptWorldProactive = (() => {
        if (!rawProactive) return false;
        const ch = rawProactive.channel;
        const recentMs = Date.now() - lastSpokeByChannelRef.current[ch];
        if (sendingChatChannelRef.current === ch || recentMs < 120_000) return false;
        const thread =
          ch === "axion"
            ? liveSnapshotRef.current.empire.axionMessages
            : ch === "sofia"
              ? liveSnapshotRef.current.empire.sofiaMessages
              : liveSnapshotRef.current.empire.boardMessages;
        const lastMsg = thread[thread.length - 1];
        if (lastMsg?.role === "assistant" && lastMsg.proactive) return false;
        if (ch === "axion") return ev.severity === "critico";
        if (ch === "sofia") return allowProactiveRef.current.sofia;
        return allowProactiveRef.current.boardroom && ev.severity === "critico";
      })();
      const proactive = canAcceptWorldProactive ? rawProactive : undefined;

      setEmpire((prev) => {
        let nextImpact = prev.eventImpactPercent;
        let nextRep = prev.reputationScore;
        let nextHistory = prev.history;
        let nextLastVal = prev.lastValuation;
        let nextCash = prev.cashBalanceUsd;
        let nextLedger = prev.ledger;

        if (ev.mode === "autonomous" && ev.outcome) {
          nextImpact = Number(
            Math.min(
              45,
              Math.max(-45, prev.eventImpactPercent + ev.outcome.valuationDeltaPercent),
            ).toFixed(1),
          );
          nextRep = Math.min(100, Math.max(0, prev.reputationScore + ev.outcome.reputationDelta));

          if (ev.outcome.cashDeltaUsd && ev.outcome.cashDeltaUsd !== 0) {
            const txRes = appendCashTransaction(prev, {
              title: ev.outcome.cashReason || ev.outcome.headline,
              category: ev.category,
              source: "world-event",
              amountUsd: ev.outcome.cashDeltaUsd,
              divisionOrAsset: ev.affectedAsset,
            });
            nextCash = txRes.cashBalanceUsd;
            nextLedger = txRes.ledger;
          }

          const nextQuant = computeQuantitativeValuation(
            prev.core,
            prev.acquisitions,
            rankingData.meta.totalTop100MarketCapUsd,
            nextImpact,
          );
          nextHistory = [
            ...prev.history.slice(-24),
            {
              timestamp: ev.outcome.resolvedAt,
              label: formatSimDate(prev.calendar),
              marketCapUsd: nextQuant.aiMarketCapUsd,
              sumOfPartsUsd: nextQuant.sumOfPartsUsd,
              companyCount: prev.acquisitions.length + 1,
            },
          ];
          nextLastVal = null;
        }

        const nextBoard = [...prev.boardMessages];
        const nextAxion = [...prev.axionMessages];
        const nextSofia = [...prev.sofiaMessages];

        if (proactive) {
          const msgObj = {
            id: `pro-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            role: "assistant" as const,
            speaker: proactive.speaker,
            content: proactive.content,
            timestamp: new Date().toISOString(),
            proactive: true,
            aiMeta: res.aiMeta,
          };
          if (proactive.channel === "axion") nextAxion.push(msgObj);
          else if (proactive.channel === "sofia") nextSofia.push(msgObj);
          else nextBoard.push(msgObj);
        }

        return {
          ...prev,
          reputationScore: nextRep,
          eventImpactPercent: nextImpact,
          cashBalanceUsd: nextCash,
          ledger: nextLedger,
          lastValuation: nextLastVal,
          events: [ev, ...prev.events].slice(0, 40),
          history: nextHistory,
          boardMessages: nextBoard.slice(-35),
          axionMessages: nextAxion.slice(-35),
          sofiaMessages: nextSofia.slice(-35),
        };
      });

      if (ev.mode === "autonomous" && ev.outcome) {
        const delta = ev.outcome.valuationDeltaPercent;
        const cashStr =
          ev.outcome.cashDeltaUsd && ev.outcome.cashDeltaUsd !== 0
            ? ` • Caixa ${ev.outcome.cashDeltaUsd > 0 ? "+" : ""}${formatUsdCompact(ev.outcome.cashDeltaUsd)}`
            : "";
        const msg = `${ev.outcome.headline}${cashStr}`;
        if ((ev.outcome.cashDeltaUsd ?? delta) >= 0) {
          toast.success(msg, { description: ev.affectedAsset });
        } else {
          toast.error(msg, { description: ev.affectedAsset });
        }
      } else {
        toast.warning(`Novo desdobramento: ${ev.title}`, {
          description: `${ev.affectedAsset} • Intervenção opcional em Mundo & Crises`,
        });
      }

      if (proactive) {
        toast.info(`Mensagem espontânea de ${proactive.speaker}`, {
          description: proactive.content.slice(0, 100),
        });
      }
    },
    onError: () => {
      toast.error("Erro ao executar pulso autônomo da IA.");
    },
  });

  const consequenceMutation = useMutation({
    mutationFn: async (req: ConsequenceRequest) => {
      consequenceInFlightRef.current = true;
      const snap = liveSnapshotRef.current;
      const res = await callConsequence({
        data: {
          request: {
            kind: req.kind,
            title: req.title,
            details: req.details,
            ...(req.isFollowUp ? { isFollowUp: true } : {}),
          },
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          reputationScore: snap.empire.reputationScore,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          simDate: snap.empire.calendar,
          financeSummary: buildFinanceSummary(snap.empire),
          divisionsSummary: snap.divisionsPromptSummary,
          lifeContext: snap.lifeContext,
          recentConsequences: snap.empire.consequenceLog.slice(0, 6).map((r) => r.headline),
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      return { req, res };
    },
    onSettled: () => {
      consequenceInFlightRef.current = false;
      const next = consequenceQueueRef.current.shift();
      if (next) setTimeout(() => consequenceMutation.mutate(next), 400);
    },
    onSuccess: ({ req, res }) => {
      const rawResult = res.result;
      if (!rawResult) return;
      const keepReaction = (() => {
        const react = rawResult.reaction;
        if (!react) return false;
        // Never double-text right after a chat turn
        if (req.kind === "chat_action") return false;
        const ch = react.channel;
        if (sendingChatChannelRef.current === ch) return false;
        if (Date.now() - lastSpokeByChannelRef.current[ch] < 120_000) return false;
        const thread =
          ch === "axion"
            ? liveSnapshotRef.current.empire.axionMessages
            : liveSnapshotRef.current.empire.sofiaMessages;
        const lastMsg = thread[thread.length - 1];
        if (lastMsg?.role === "assistant" && lastMsg.proactive) return false;
        if (ch === "axion") {
          return (
            allowProactiveRef.current.axion ||
            req.kind === "finance" ||
            req.kind === "event_ignored"
          );
        }
        return allowProactiveRef.current.sofia;
      })();
      const result = keepReaction ? rawResult : { ...rawResult, reaction: null };
      setEmpire((prev) => {
        const next = applyConsequenceResult(prev, req, result);
        if (result.valuationDeltaPercent === 0) return next;
        const q = computeQuantitativeValuation(
          next.core,
          next.acquisitions,
          rankingData.meta.totalTop100MarketCapUsd,
          next.eventImpactPercent,
        );
        return {
          ...next,
          history: [
            ...next.history.slice(-24),
            {
              timestamp: new Date().toISOString(),
              label: formatSimDate(next.calendar),
              marketCapUsd: q.aiMarketCapUsd,
              sumOfPartsUsd: q.sumOfPartsUsd,
              companyCount: next.acquisitions.length + 1,
            },
          ],
        };
      });
      const parts = [
        result.cashDeltaUsd !== 0
          ? `caixa ${result.cashDeltaUsd > 0 ? "+" : ""}${formatUsdCompact(result.cashDeltaUsd)}`
          : null,
        result.reputationDelta !== 0
          ? `reputação ${result.reputationDelta > 0 ? "+" : ""}${result.reputationDelta}`
          : null,
        result.valuationDeltaPercent !== 0
          ? `valor ${result.valuationDeltaPercent > 0 ? "+" : ""}${result.valuationDeltaPercent}%`
          : null,
      ].filter(Boolean);
      const good =
        result.cashDeltaUsd + result.reputationDelta * 1e6 + result.valuationDeltaPercent * 1e8 >=
        0;
      (good ? toast.success : toast.warning)(`Consequência: ${result.headline}`, {
        description: parts.join(" • ") || result.narrative.slice(0, 120),
      });
      if (result.reaction) {
        const ch = result.reaction.channel;
        const viewing =
          uiRef.current.activeTab === "boardroom" && uiRef.current.activeChatChannel === ch;
        if (!viewing) setUnreadChats((prev) => ({ ...prev, [ch]: (prev[ch] ?? 0) + 1 }));
      }
    },
  });

  const requestConsequence = useCallback(
    (req: ConsequenceRequest) => {
      if (!aiAvailableRef.current || liveSnapshotRef.current.empire.gameOver) return;
      if (consequenceInFlightRef.current) {
        if (consequenceQueueRef.current.length < 10) consequenceQueueRef.current.push(req);
        return;
      }
      consequenceMutation.mutate(req);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const initiativeMutation = useMutation({
    mutationFn: async (vars: {
      channel: "axion" | "sofia";
      trigger: string;
      isPeriodic: boolean;
    }) => {
      initiativeInFlightRef.current = true;
      const snap = liveSnapshotRef.current;
      const thread =
        vars.channel === "axion" ? snap.empire.axionMessages : snap.empire.sofiaMessages;
      const res = await callInitiative({
        data: {
          channel: vars.channel,
          trigger: vars.trigger,
          isPeriodic: vars.isPeriodic,
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          reputationScore: snap.empire.reputationScore,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          simDate: snap.empire.calendar,
          activeEvents: snap.empire.events.filter((e) => e.status === "active"),
          recentEventsSummary: snap.recentEventsSummary,
          history: thread.slice(-14).map((m) => ({
            id: m.id,
            role: m.role,
            speaker: m.speaker,
            content: m.content,
            timestamp: m.timestamp,
          })),
          divisionsSummary: snap.divisionsPromptSummary,
          lifeContext: snap.lifeContext,
          secondsSinceUserSpoke: Math.round((Date.now() - lastUserSpokeAtRef.current) / 1000),
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      return { vars, res };
    },
    onSettled: () => {
      initiativeInFlightRef.current = false;
      const next = initiativeQueueRef.current.shift();
      if (next) setTimeout(() => initiativeMutation.mutate(next), 600);
    },
    onSuccess: ({ vars, res }) => {
      if (!res.speak || !res.reply) return;
      if (Date.now() - lastSpokeByChannelRef.current[vars.channel] < 60_000) return;
      const snap = liveSnapshotRef.current;
      const ctx = { requestedBy: res.speaker, divisionDefaults: snap.divisionDefaults };
      const preview = applyGameActions(snap.empire, res.actions, ctx);
      const msg = {
        id: `init-${vars.channel}-${Date.now()}`,
        role: "assistant" as const,
        speaker: res.speaker,
        content: res.reply,
        timestamp: new Date().toISOString(),
        proactive: true,
        cashDeltaUsd: res.cashDeltaUsd !== 0 ? res.cashDeltaUsd : undefined,
        cashReason: res.cashReason || undefined,
        actionNotes: preview.notes.length > 0 ? preview.notes : undefined,
        aiMeta: res.aiMeta,
      };
      setEmpire((prevRaw) => {
        const prev =
          res.actions.length > 0 ? applyGameActions(prevRaw, res.actions, ctx).state : prevRaw;
        const txRes =
          res.cashDeltaUsd !== 0
            ? appendCashTransaction(prev, {
                title: res.cashReason || `Movimentação por iniciativa de ${res.speaker}`,
                category: "Iniciativa dos executivos",
                source: "initiative",
                amountUsd: res.cashDeltaUsd,
              })
            : { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };
        const nextRep = Math.min(100, Math.max(0, prev.reputationScore + res.reputationDelta));
        const base = {
          ...prev,
          cashBalanceUsd: txRes.cashBalanceUsd,
          ledger: txRes.ledger,
          reputationScore: nextRep,
        };
        return vars.channel === "axion"
          ? { ...base, axionMessages: [...prev.axionMessages.slice(-35), msg] }
          : { ...base, sofiaMessages: [...prev.sofiaMessages.slice(-35), msg] };
      });
      for (const err of preview.errors) toast.warning(err);
      if (preview.notes.length > 0) {
        requestConsequence({
          kind: "chat_action",
          title: preview.notes.join(" | "),
          details: `${res.speaker} tomou a iniciativa de executar: ${preview.notes.join(" | ")}. Mensagem dele: "${res.reply}"`,
        });
      }
      const viewing =
        uiRef.current.activeTab === "boardroom" && uiRef.current.activeChatChannel === vars.channel;
      if (!viewing) {
        setUnreadChats((prev) => ({ ...prev, [vars.channel]: (prev[vars.channel] ?? 0) + 1 }));
        toast.info(res.speaker, { description: res.reply.slice(0, 140) });
      }
    },
  });

  const fireInitiative = useCallback(
    (channel: "axion" | "sofia", trigger: string, isPeriodic: boolean) => {
      if (!aiAvailableRef.current) return;
      // Never interrupt an active conversation on that channel
      if (sendingChatChannelRef.current === channel) return;
      if (Date.now() - lastSpokeByChannelRef.current[channel] < 120_000) return;
      if (channel === "axion" && (isPeriodic || !allowProactiveRef.current.axion)) return;
      if (channel === "sofia" && !allowProactiveRef.current.sofia) return;
      const job = { channel, trigger, isPeriodic };
      if (initiativeInFlightRef.current) {
        if (!isPeriodic && initiativeQueueRef.current.length < 4) {
          initiativeQueueRef.current.push(job);
        }
        return;
      }
      initiativeMutation.mutate(job);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Spontaneous check-ins: Sofia only (Axion stays focused on projects unless you text him or a critical crisis hits)
  useEffect(() => {
    if (!hydrated || !aiAvailable) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          const snap = liveSnapshotRef.current;
          const blocked =
            (typeof document !== "undefined" && document.hidden) ||
            initiativeInFlightRef.current ||
            Boolean(snap.empire.pendingMonthlyClosing) ||
            Boolean(snap.empire.gameOver) ||
            !allowProactiveRef.current.sofia ||
            sendingChatChannelRef.current === "sofia" ||
            Date.now() - lastSpokeByChannelRef.current.sofia < 120_000;
          if (!blocked) {
            const lastSofia = snap.empire.sofiaMessages[snap.empire.sofiaMessages.length - 1];
            const alreadyWaitingReply = lastSofia?.role === "assistant" && lastSofia.proactive;
            if (!alreadyWaitingReply) {
              fireInitiative(
                "sofia",
                "Nenhum evento específico: você sentiu vontade de mandar mensagem agora para o Ryan. Use o que está acontecendo de verdade no contexto e no clima de vocês.",
                true,
              );
            }
          }
          schedule();
        },
        150_000 + Math.floor(Math.random() * 120_000),
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, [hydrated, aiAvailable, fireInitiative]);

  const fireAutonomousPulse = useCallback(
    (silentOnError = true) => {
      if (pulseInFlightRef.current) return;
      worldPulseMutation.mutate({ silentOnError });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Automatic initial AI Valuation + first World Pulse once AI is ready
  useEffect(() => {
    if (!hydrated || !aiAvailable || initialBootstrapRanRef.current) return;
    initialBootstrapRanRef.current = true;

    const timer = setTimeout(() => {
      const snap = liveSnapshotRef.current;
      if (!snap.empire.lastValuation) {
        aiMutation.mutate({
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          eventImpactPercent: snap.empire.eventImpactPercent,
          silent: true,
        });
      }
      if (snap.empire.events.length === 0) {
        fireAutonomousPulse(true);
      }
    }, 1800);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, aiAvailable]);

  // Autonomous Living Corporate Calendar — runs completely on its own, pauses only at Day 30 Payroll
  useEffect(() => {
    if (!hydrated || calendarSpeed === "paused") return;
    const msPerDay = calendarSpeed === "fast" ? 2500 : 6000;

    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      const snap = liveSnapshotRef.current;
      if (snap.empire.pendingMonthlyClosing || closingInFlightRef.current || snap.empire.gameOver)
        return;

      const { nextDate, reachedMonthEnd } = advanceSimDay(snap.empire.calendar);
      const dayChanged =
        nextDate.day !== snap.empire.calendar.day ||
        nextDate.month !== snap.empire.calendar.month ||
        nextDate.year !== snap.empire.calendar.year;
      if (dayChanged) {
        const mcap = snap.activeValuation.aiMarketCapUsd;
        const world = tickWorldDay({ ...snap.empire, calendar: nextDate }, snap.divisionDefaults);
        const fin = tickFinanceDay(world.state, mcap);
        setEmpire(
          (prev) =>
            tickFinanceDay(
              tickWorldDay({ ...prev, calendar: nextDate }, snap.divisionDefaults).state,
              mcap,
            ).state,
        );
        for (const t of world.triggers) {
          fireInitiative(t.channel, t.text, false);
          if (t.consequence) requestConsequence(t.consequence);
        }
        for (const r of fin.requests) requestConsequence(r);
        if (fin.state.gameOver) {
          toast.error(fin.state.gameOver.reason, { duration: 15000 });
        }
      }

      if (reachedMonthEnd && aiAvailable) {
        triggerMonthAudit();
      }
    }, msPerDay);

    return () => clearInterval(id);
  }, [hydrated, calendarSpeed, aiAvailable, triggerMonthAudit, fireInitiative, requestConsequence]);

  // Continuous Autonomous AI World Pulse Clock
  useEffect(() => {
    if (!hydrated || !aiAvailable || clockSpeed === "paused") {
      setSecondsToNextPulse(null);
      return;
    }

    let remaining = pickNextIntervalSeconds(clockSpeed);
    setSecondsToNextPulse(remaining);

    const ticker = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (
        liveSnapshotRef.current.empire.pendingMonthlyClosing ||
        liveSnapshotRef.current.empire.gameOver
      )
        return;
      remaining -= 1;
      if (remaining <= 0) {
        fireAutonomousPulse(true);
        remaining = pickNextIntervalSeconds(clockSpeed);
      }
      setSecondsToNextPulse(remaining);
    }, 1000);

    return () => clearInterval(ticker);
  }, [hydrated, aiAvailable, clockSpeed, fireAutonomousPulse]);

  const resolveEventMutation = useMutation({
    mutationFn: (vars: { event: CorporateEvent; decisionText: string }) => {
      setResolvingEventId(vars.event.id);
      const snap = liveSnapshotRef.current;
      return callResolveEvent({
        data: {
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          event: vars.event,
          decisionText: vars.decisionText,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          reputationScore: snap.empire.reputationScore,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          simDate: snap.empire.calendar,
          divisionsSummary: snap.divisionsPromptSummary,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      }).then((res) => ({ eventId: vars.event.id, event: vars.event, res }));
    },
    onSuccess: ({ eventId, event, res }) => {
      setResolvingEventId(null);
      if (res.error || !res.outcome) {
        toast.error(res.error ?? "Não foi possível resolver esta situação pela IA.");
        return;
      }
      const outcome = res.outcome;
      setEmpire((prev) => {
        const nextImpact = Number(
          Math.min(
            45,
            Math.max(-45, prev.eventImpactPercent + outcome.valuationDeltaPercent),
          ).toFixed(1),
        );
        const nextRep = Math.min(100, Math.max(0, prev.reputationScore + outcome.reputationDelta));
        const txRes =
          outcome.cashDeltaUsd && outcome.cashDeltaUsd !== 0
            ? appendCashTransaction(prev, {
                title: outcome.cashReason || outcome.headline,
                category: event.category,
                source: "world-event",
                amountUsd: outcome.cashDeltaUsd,
                divisionOrAsset: event.affectedAsset,
              })
            : { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };

        const nextEvents = prev.events.map((ev) =>
          ev.id === eventId ? { ...ev, status: "resolved" as const, outcome } : ev,
        );
        const nextQuant = computeQuantitativeValuation(
          prev.core,
          prev.acquisitions,
          rankingData.meta.totalTop100MarketCapUsd,
          nextImpact,
        );
        return {
          ...prev,
          reputationScore: nextRep,
          eventImpactPercent: nextImpact,
          cashBalanceUsd: txRes.cashBalanceUsd,
          ledger: txRes.ledger,
          events: nextEvents,
          lastValuation: null,
          history: [
            ...prev.history.slice(-24),
            {
              timestamp: outcome.resolvedAt,
              label: formatSimDate(prev.calendar),
              marketCapUsd: nextQuant.aiMarketCapUsd,
              sumOfPartsUsd: nextQuant.sumOfPartsUsd,
              companyCount: prev.acquisitions.length + 1,
            },
          ],
        };
      });

      const cashNote =
        outcome.cashDeltaUsd && outcome.cashDeltaUsd !== 0
          ? ` • Caixa ${outcome.cashDeltaUsd > 0 ? "+" : ""}${formatUsdCompact(outcome.cashDeltaUsd)}`
          : "";
      if (outcome.valuationDeltaPercent >= 0) {
        toast.success(
          `${outcome.headline} (${formatPercent(outcome.valuationDeltaPercent, true)}${cashNote})`,
        );
      } else {
        toast.error(
          `${outcome.headline} (${formatPercent(outcome.valuationDeltaPercent, true)}${cashNote})`,
        );
      }
    },
    onError: () => {
      setResolvingEventId(null);
      toast.error("Falha de conexão ao julgar decisão pela IA.");
    },
  });

  const chatMutation = useMutation({
    mutationFn: async (vars: {
      channel: ChatChannelId;
      messageText: string;
      historyBeforeTurn: Array<{
        id: string;
        role: "user" | "assistant";
        speaker: string;
        content: string;
        timestamp: string;
      }>;
    }) => {
      setSendingChatChannel(vars.channel);
      const snap = liveSnapshotRef.current;
      const openEvents = snap.empire.events.filter((e) => e.status === "active");

      if (vars.channel === "boardroom") {
        const res = await callBoardChat({
          data: {
            core: snap.empire.core,
            acquisitions: snap.empire.acquisitions,
            spaceGroupRank: snap.rankedResult.spaceGroupRank,
            spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
            reputationScore: snap.empire.reputationScore,
            cashBalanceUsd: snap.empire.cashBalanceUsd,
            simDate: snap.empire.calendar,
            activeEvents: openEvents,
            recentEventsSummary: snap.recentEventsSummary,
            history: vars.historyBeforeTurn,
            userMessage: vars.messageText,
            divisionsSummary: snap.divisionsPromptSummary,
            lifeContext: snap.lifeContext,
            apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
          },
        });
        return { channel: vars.channel, res };
      }

      const res = await callDirectContactChat({
        data: {
          channel: vars.channel,
          core: snap.empire.core,
          acquisitions: snap.empire.acquisitions,
          spaceGroupRank: snap.rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: snap.activeValuation.aiMarketCapUsd,
          reputationScore: snap.empire.reputationScore,
          cashBalanceUsd: snap.empire.cashBalanceUsd,
          simDate: snap.empire.calendar,
          activeEvents: openEvents,
          recentEventsSummary: snap.recentEventsSummary,
          history: vars.historyBeforeTurn,
          userMessage: vars.messageText,
          divisionsSummary: snap.divisionsPromptSummary,
          lifeContext: snap.lifeContext,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      return { channel: vars.channel, res };
    },
    onSuccess: ({ channel, res }) => {
      setSendingChatChannel(null);
      if (res.error || !res.reply) {
        toast.error(res.error ?? "A IA não respondeu neste canal.");
        return;
      }

      const chatCtx = {
        requestedBy: res.speaker,
        divisionDefaults: liveSnapshotRef.current.divisionDefaults,
      };
      const applied =
        res.actions.length > 0
          ? applyGameActions(liveSnapshotRef.current.empire, res.actions, chatCtx)
          : null;
      for (const err of applied?.errors ?? []) toast.warning(err);

      const replyMsg = {
        id: `${channel}-${Date.now()}`,
        actionNotes: applied && applied.notes.length > 0 ? applied.notes : undefined,
        role: "assistant" as const,
        speaker: res.speaker,
        content: res.reply,
        timestamp: new Date().toISOString(),
        cashDeltaUsd: res.cashDeltaUsd !== 0 ? res.cashDeltaUsd : undefined,
        cashReason: res.cashReason || undefined,
        aiMeta: res.aiMeta,
      };

      setEmpire((prevRaw) => {
        const prev =
          res.actions.length > 0 ? applyGameActions(prevRaw, res.actions, chatCtx).state : prevRaw;
        const txRes =
          res.cashDeltaUsd !== 0
            ? appendCashTransaction(prev, {
                title: res.cashReason || `Ação executada via ${res.speaker}`,
                category:
                  channel === "axion"
                    ? "Bastidores / Axion"
                    : channel === "sofia"
                      ? "Pessoal & Co-CEO / Sofia"
                      : "Diretoria",
                source: channel,
                amountUsd: res.cashDeltaUsd,
              })
            : { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };

        const nextRep = Math.min(100, Math.max(0, prev.reputationScore + res.reputationDelta));

        if (channel === "axion") {
          return {
            ...prev,
            cashBalanceUsd: txRes.cashBalanceUsd,
            ledger: txRes.ledger,
            reputationScore: nextRep,
            axionMessages: [...prev.axionMessages.slice(-35), replyMsg],
          };
        }
        if (channel === "sofia") {
          return {
            ...prev,
            cashBalanceUsd: txRes.cashBalanceUsd,
            ledger: txRes.ledger,
            reputationScore: nextRep,
            sofiaMessages: [...prev.sofiaMessages.slice(-35), replyMsg],
          };
        }
        return {
          ...prev,
          cashBalanceUsd: txRes.cashBalanceUsd,
          ledger: txRes.ledger,
          reputationScore: nextRep,
          boardMessages: [...prev.boardMessages.slice(-35), replyMsg],
        };
      });

      for (const note of applied?.notes ?? []) toast.success(note);
      if (applied && applied.notes.length > 0) {
        requestConsequence({
          kind: "chat_action",
          title: applied.notes.join(" | "),
          details: `O CEO deu ordens no canal de ${res.speaker} e foi executado: ${applied.notes.join(" | ")}. Resposta dada: "${res.reply}"`,
        });
      } else if (res.cashDeltaUsd !== 0 || res.reputationDelta !== 0) {
        requestConsequence({
          kind: "chat_action",
          title: res.cashReason || `Movimentação via ${res.speaker}`,
          details: `No chat com ${res.speaker}, ocorreu impacto direto (caixa ${res.cashDeltaUsd >= 0 ? "+" : ""}${formatUsdCompact(res.cashDeltaUsd)}, reputação ${res.reputationDelta >= 0 ? "+" : ""}${res.reputationDelta}). Contexto: "${res.reply}"`,
        });
      }

      if (res.cashDeltaUsd > 0) {
        toast.success(
          `+${formatUsdCompact(res.cashDeltaUsd)} entrou no caixa (${res.cashReason || res.speaker})`,
        );
      } else if (res.cashDeltaUsd < 0) {
        toast.info(
          `${formatUsdCompact(res.cashDeltaUsd)} descontado do caixa (${res.cashReason || res.speaker})`,
        );
      }
    },
    onError: () => {
      setSendingChatChannel(null);
      toast.error("Falha de rede ao enviar mensagem neste canal.");
    },
  });

  const handleApproveMonthlyClosing = (report: MonthlyClosingReport) => {
    const nextMonthDate = startNextSimMonth({
      year: report.year,
      month: report.month,
      day: 30,
    });
    const paidReport: MonthlyClosingReport = {
      ...report,
      paidAt: new Date().toISOString(),
    };

    setEmpire((prev) => {
      const afterRev = appendCashTransaction(prev, {
        title: `Receita Operacional Consolidada (${report.monthLabel})`,
        category: "Fechamento Mensal",
        source: "monthly-closing",
        amountUsd: report.totalRevenueUsd,
        divisionOrAsset: `${report.divisions.length} divisões`,
      });
      const step1: EmpireState = {
        ...prev,
        cashBalanceUsd: afterRev.cashBalanceUsd,
        ledger: afterRev.ledger,
      };
      const afterOp = appendCashTransaction(step1, {
        title: `Custos Operacionais Consolidados (${report.monthLabel})`,
        category: "Fechamento Mensal",
        source: "monthly-closing",
        amountUsd: -report.totalOperatingExpensesUsd,
        divisionOrAsset: `${report.divisions.length} divisões`,
      });
      const step2: EmpireState = {
        ...step1,
        cashBalanceUsd: afterOp.cashBalanceUsd,
        ledger: afterOp.ledger,
      };
      const afterPayroll = appendCashTransaction(step2, {
        title: `Folha Salarial Paga — ${report.totalEmployees.toLocaleString("pt-BR")} funcionários + CEOs (${report.monthLabel})`,
        category: "Folha Salarial",
        source: "monthly-closing",
        amountUsd: -report.totalPayrollUsd,
        divisionOrAsset: `${report.divisions.length} divisões`,
      });

      const afterUpkeep = applyMonthlyUpkeep({
        ...prev,
        calendar: nextMonthDate,
        cashBalanceUsd: afterPayroll.cashBalanceUsd,
        ledger: afterPayroll.ledger,
        pendingMonthlyClosing: null,
        closedMonths: [paidReport, ...prev.closedMonths].slice(0, 36),
      });
      return settleMonthlyPrimitives(afterUpkeep).state;
    });

    setMonthlyModalOpen(false);
    requestConsequence({
      kind: "payroll",
      title: `Folha de ${report.monthLabel} liberada`,
      details: `Fechamento de ${report.monthLabel}: receita ${formatUsdCompact(report.totalRevenueUsd)}, custos ${formatUsdCompact(report.totalOperatingExpensesUsd)}, folha ${formatUsdCompact(report.totalPayrollUsd)} para ${report.totalEmployees} funcionários, resultado líquido ${formatUsdCompact(report.netResultUsd)}. Divisões abaixo da meta: ${
        report.divisions
          .filter((d) => !d.targetMet)
          .map((d) => d.divisionName)
          .join(", ") || "nenhuma"
      }.`,
    });
    fireInitiative(
      report.netResultUsd >= 0 ? "sofia" : "axion",
      `O chefe acabou de liberar a folha de ${report.monthLabel}: resultado líquido do mês ${formatUsdCompact(report.netResultUsd)} (receita ${formatUsdCompact(report.totalRevenueUsd)}, folha ${formatUsdCompact(report.totalPayrollUsd)}). Parecer do auditor: ${report.executiveVerdict}`,
      false,
    );
    toast.success(
      `Folha de ${report.monthLabel} paga (${report.netResultUsd >= 0 ? "+" : ""}${formatUsdCompact(report.netResultUsd)} líquido)! Avançando para ${formatSimDate(nextMonthDate)}.`,
    );
  };

  const refreshRankingMutation = useMutation({
    mutationFn: () => callRefreshRanking({ data: { limit: 150, forceRefresh: true } }),
    onSuccess: (fresh) => {
      qc.setQueryData(["global-ranking"], fresh);
      toast.success(
        `Ranking oficial atualizado (${fresh.meta.totalCompanies.toLocaleString("pt-BR")} empresas).`,
      );
    },
    onError: () => toast.error("Falha ao atualizar o ranking oficial."),
  });

  const refreshQuotesMutation = useMutation({
    mutationFn: () =>
      callRefreshQuotes({
        data: {
          items: liveSnapshotRef.current.empire.acquisitions.map((a) => ({
            id: a.id,
            symbol: a.symbol,
            name: a.name,
          })),
        },
      }),
    onSuccess: ({ updates }) => {
      const updatedCount = Object.keys(updates).length;
      if (updatedCount === 0) {
        toast.info("Nenhuma cotação pública encontrada para atualizar.");
        return;
      }
      setEmpire((prev) => {
        const nextAcqs = prev.acquisitions.map((a) => {
          const u = updates[a.id];
          if (!u) return a;
          return {
            ...a,
            marketCapUsd: u.marketCapUsd,
            priceUsd: u.priceUsd,
            originalGlobalRank: u.rank,
            source: u.source,
          };
        });
        return { ...prev, acquisitions: nextAcqs, lastValuation: null };
      });
      toast.success(`${updatedCount} empresas públicas atualizadas ao vivo.`);
    },
  });

  const handleOpenAcquire = (company: GlobalCompany) => {
    setSelectedTarget(company);
    setAcquireOpen(true);
  };

  const handleConfirmAcquisition = (
    company: GlobalCompany,
    ownershipPercent: number,
    dealMarketCapUsd: number,
  ) => {
    const now = new Date().toISOString();
    const prevEmpire = liveSnapshotRef.current.empire;

    const idx = prevEmpire.acquisitions.findIndex(
      (a) =>
        a.id === company.id ||
        (a.symbol !== "N/A" &&
          company.symbol !== "N/A" &&
          a.symbol.toUpperCase() === company.symbol.toUpperCase()),
    );

    const prevOwnedPct = idx >= 0 ? (prevEmpire.acquisitions[idx]?.ownershipPercent ?? 0) : 0;
    const addedPct = Math.max(0, ownershipPercent - prevOwnedPct);
    const dealCashCostUsd = Math.round(dealMarketCapUsd * (addedPct / 100));

    const blockedMsg = creditBlockMessage(
      prevEmpire,
      dealCashCostUsd,
      `Aquisição de ${company.name}`,
    );
    if (blockedMsg) {
      toast.error(blockedMsg, {
        description: "Compre uma fatia menor, venda ativos ou espere o caixa se recuperar.",
        duration: 12000,
      });
      return;
    }

    const newRecord: AcquiredCompany = {
      id: company.id,
      name: company.name,
      symbol: company.symbol,
      country: company.country,
      sector: company.sector,
      marketCapUsd: dealMarketCapUsd,
      priceUsd: company.priceUsd,
      ownershipPercent,
      acquiredAt: now,
      paidValuationUsd: dealMarketCapUsd * (ownershipPercent / 100),
      isPrivate: company.isPrivate,
      source: company.source,
      sourceUrl: company.sourceUrl,
      originalGlobalRank: company.rank,
    };

    const nextAcquisitions = [...prevEmpire.acquisitions];
    if (idx >= 0) {
      nextAcquisitions[idx] = newRecord;
    } else {
      nextAcquisitions.push(newRecord);
    }

    const nextQuant = computeQuantitativeValuation(
      prevEmpire.core,
      nextAcquisitions,
      rankingData.meta.totalTop100MarketCapUsd,
      prevEmpire.eventImpactPercent,
    );

    setEmpire((prev) => {
      const txRes =
        dealCashCostUsd > 0
          ? appendCashTransaction(prev, {
              title: `Aquisição M&A: ${company.name} (+${addedPct}%)`,
              category: "Aquisição M&A",
              source: "acquisition",
              amountUsd: -dealCashCostUsd,
              divisionOrAsset: company.sector,
            })
          : { cashBalanceUsd: prev.cashBalanceUsd, ledger: prev.ledger };

      return {
        ...prev,
        acquisitions: nextAcquisitions,
        cashBalanceUsd: txRes.cashBalanceUsd,
        ledger: txRes.ledger,
        lastValuation: null,
        history: [
          ...prev.history.slice(-24),
          {
            timestamp: now,
            label: `+${company.symbol !== "PRIVATE" ? company.symbol : company.name.slice(0, 10)}`,
            marketCapUsd: nextQuant.aiMarketCapUsd,
            sumOfPartsUsd: nextQuant.sumOfPartsUsd,
            companyCount: nextAcquisitions.length + 1,
          },
        ],
      };
    });

    toast.success(
      `${company.name} (${ownershipPercent}%) incorporada! Desembolso: -${formatUsdCompact(dealCashCostUsd)}.`,
    );

    requestConsequence({
      kind: "acquisition",
      title: `Aquisição: ${company.name} (${ownershipPercent}%)`,
      details: `A Space comprou ${addedPct}% da ${company.name} (${company.sector}, ${company.country}) com valor de mercado de ${formatUsdCompact(dealMarketCapUsd)}, desembolsando ${formatUsdCompact(dealCashCostUsd)} do caixa. Participação total agora: ${ownershipPercent}%.`,
    });

    if (aiAvailable) {
      aiMutation.mutate({
        core: prevEmpire.core,
        acquisitions: nextAcquisitions,
        eventImpactPercent: prevEmpire.eventImpactPercent,
      });
    }
  };

  const handleDivest = (id: string) => {
    const prevEmpire = liveSnapshotRef.current.empire;
    const target = prevEmpire.acquisitions.find((a) => a.id === id);
    if (!target) return;
    const saleProceedsUsd = Math.round(target.marketCapUsd * (target.ownershipPercent / 100));
    const nextAcqs = prevEmpire.acquisitions.filter((a) => a.id !== id);
    const nextQuant = computeQuantitativeValuation(
      prevEmpire.core,
      nextAcqs,
      rankingData.meta.totalTop100MarketCapUsd,
      prevEmpire.eventImpactPercent,
    );
    setEmpire((prev) => {
      const txRes = appendCashTransaction(prev, {
        title: `Venda de participação: ${target.name} (${target.ownershipPercent}%)`,
        category: "Desinvestimento",
        source: "divestment",
        amountUsd: saleProceedsUsd,
        divisionOrAsset: target.sector,
      });
      return {
        ...prev,
        acquisitions: nextAcqs,
        cashBalanceUsd: txRes.cashBalanceUsd,
        ledger: txRes.ledger,
        lastValuation: null,
        history: [
          ...prev.history.slice(-24),
          {
            timestamp: new Date().toISOString(),
            label: `-${target.symbol !== "PRIVATE" ? target.symbol : target.name.slice(0, 10)}`,
            marketCapUsd: nextQuant.aiMarketCapUsd,
            sumOfPartsUsd: nextQuant.sumOfPartsUsd,
            companyCount: nextAcqs.length + 1,
          },
        ],
      };
    });
    toast.success(
      `${target.name} vendida! +${formatUsdCompact(saleProceedsUsd)} creditado no caixa.`,
    );
    requestConsequence({
      kind: "divestment",
      title: `Venda: ${target.name} (${target.ownershipPercent}%)`,
      details: `A Space vendeu ${target.ownershipPercent}% da ${target.name} (${target.sector}) por ${formatUsdCompact(saleProceedsUsd)}. A empresa deixa de fazer parte do grupo.`,
    });
  };

  const handleSaveDivision = (divisionId: string, override: DivisionOverride) => {
    const before = liveSnapshotRef.current.spaceDivisions.find((d) => d.id === divisionId);
    if (before && before.ceoName !== override.ceoName) {
      requestConsequence({
        kind: "executive_change",
        title: `Troca de CEO em ${before.name}`,
        details: `O CEO da divisão ${before.name} saiu (${before.ceoName}) e foi substituído por ${override.ceoName} (${override.ceoTitle}).`,
      });
    } else if (before && before.headquarters !== override.headquarters) {
      requestConsequence({
        kind: "executive_change",
        title: `Mudança de sede em ${before.name}`,
        details: `A sede da divisão ${before.name} mudou de ${before.headquarters} para ${override.headquarters}.`,
      });
    }
    setEmpire((prev) => ({
      ...prev,
      divisionOverrides: {
        ...(prev.divisionOverrides ?? {}),
        [divisionId]: override,
      },
    }));
    toast.success(`Divisão atualizada: CEO ${override.ceoName} • Sede ${override.headquarters}`);
  };

  const handleSaveCore = (nextCore: SpaceCoreConfig) => {
    const prevEmpire = liveSnapshotRef.current.empire;
    const nextQuant = computeQuantitativeValuation(
      nextCore,
      prevEmpire.acquisitions,
      rankingData.meta.totalTop100MarketCapUsd,
      prevEmpire.eventImpactPercent,
    );
    setEmpire((prev) => ({
      ...prev,
      core: nextCore,
      lastValuation: null,
      history: [
        ...prev.history.slice(-24),
        {
          timestamp: new Date().toISOString(),
          label: "Base Space",
          marketCapUsd: nextQuant.aiMarketCapUsd,
          sumOfPartsUsd: nextQuant.sumOfPartsUsd,
          companyCount: prev.acquisitions.length + 1,
        },
      ],
    }));
    toast.success(`Empresa-mãe ${nextCore.name} atualizada.`);
  };

  const handleSendChatMessage = (channel: ChatChannelId, messageText: string) => {
    const snap = liveSnapshotRef.current;
    const sourceThread =
      channel === "axion"
        ? snap.empire.axionMessages
        : channel === "sofia"
          ? snap.empire.sofiaMessages
          : snap.empire.boardMessages;

    const historyBeforeTurn = sourceThread.map((m) => ({
      id: m.id,
      role: m.role,
      speaker: m.speaker,
      content: m.content,
      timestamp: m.timestamp,
    }));

    const userMsg = {
      id: `ceo-${Date.now()}`,
      role: "user" as const,
      speaker: `CEO — ${snap.empire.core.groupName}`,
      content: messageText,
      timestamp: new Date().toISOString(),
    };

    setEmpire((prev) => {
      if (channel === "axion") {
        return { ...prev, axionMessages: [...prev.axionMessages.slice(-35), userMsg] };
      }
      if (channel === "sofia") {
        return { ...prev, sofiaMessages: [...prev.sofiaMessages.slice(-35), userMsg] };
      }
      return { ...prev, boardMessages: [...prev.boardMessages.slice(-35), userMsg] };
    });

    lastUserSpokeAtRef.current = Date.now();
    lastSpokeByChannelRef.current[channel] = Date.now();
    setUnreadChats((prev) => (prev[channel] ? { ...prev, [channel]: 0 } : prev));
    chatMutation.mutate({ channel, messageText, historyBeforeTurn });
  };

  const handleGenerateIdeas = async (focus: string) => {
    const snap = liveSnapshotRef.current;
    setGeneratingIdeas(true);
    try {
      const recentLife = [
        ...snap.empire.personal.assets.slice(0, 6).map((a) => `Comprou: ${a.name}`),
        ...snap.empire.personal.activities.slice(0, 6).map((a) => `Fez/está fazendo: ${a.title}`),
      ].join("\n");
      const res = await callPersonalIdeas({
        data: {
          core: snap.empire.core,
          simDate: snap.empire.calendar,
          personalCashUsd: snap.empire.personal.cashUsd,
          focus,
          recentLifeSummary: recentLife,
          recentChatsSummary: snap.recentChatsSummary,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      if (res.error || res.ideas.length === 0) {
        toast.error(res.error ?? "A IA não trouxe ideias agora.");
        return;
      }
      setEmpire((prev) => ({
        ...prev,
        personal: {
          ...prev.personal,
          ideas: [...res.ideas, ...prev.personal.ideas].slice(0, 18),
        },
      }));
    } catch {
      toast.error("Falha de rede ao gerar ideias.");
    } finally {
      setGeneratingIdeas(false);
    }
  };

  const handleBuyIdea = (idea: PersonalIdea, payFrom: "personal" | "group") => {
    const res = applyIdeaPurchase(liveSnapshotRef.current.empire, idea, payFrom);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setEmpire((prev) => applyIdeaPurchase(prev, idea, payFrom).state);
    setMarketSearchResults((prev) => prev.filter((item) => item.id !== idea.id));
    toast.success(res.note ?? "Feito!");
    requestConsequence({
      kind: "personal_spend",
      title: `Gasto pessoal: ${idea.title}`,
      details: `O fundador gastou ${formatUsdCompact(idea.priceUsd)} em "${idea.title}" (${idea.description}), pago pelo caixa ${payFrom === "group" ? "da Space Group" : "pessoal"}. Caixa da Space agora: ${formatUsdCompact(liveSnapshotRef.current.empire.cashBalanceUsd)}.`,
    });
    if (idea.withSofia) {
      fireInitiative(
        "sofia",
        `O chefe acabou de decidir/pagar: "${idea.title}" (${idea.description}) por ${formatUsdCompact(idea.priceUsd)}, pago pelo caixa ${payFrom === "group" ? "da Space Group" : "pessoal dele"}.`,
        false,
      );
    }
  };

  const handleSearchPersonalMarket = async (query: string) => {
    const snap = liveSnapshotRef.current;
    setSearchingMarket(true);
    setLastMarketQuery(query);
    try {
      const res = await callSearchPersonalMarket({
        data: {
          query,
          core: snap.empire.core,
          simDate: snap.empire.calendar,
          personalCashUsd: snap.empire.personal.cashUsd,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      });
      if (res.error || res.items.length === 0) {
        toast.error(res.error ?? "Nenhum resultado encontrado para essa busca.");
        return;
      }
      setMarketSearchResults(res.items);
    } catch {
      toast.error("Falha de rede ao pesquisar no mercado global.");
    } finally {
      setSearchingMarket(false);
    }
  };

  const handleResolveMissingPhotos = useCallback(
    async (forceAll = false) => {
      if (photoResolveInFlightRef.current) return;
      const snap = liveSnapshotRef.current;
      const targets = snap.empire.personal.assets.filter((a) =>
        forceAll ? true : !a.imageUrl && !triedPhotoIdsRef.current.has(a.id),
      );
      if (targets.length === 0) return;

      photoResolveInFlightRef.current = true;
      setResolvingPhotos(true);
      for (const t of targets) triedPhotoIdsRef.current.add(t.id);

      try {
        const res = await callResolvePersonalPhotos({
          data: {
            items: targets.slice(0, 12).map((a) => ({
              id: a.id,
              name: a.name,
              description: a.description,
            })),
            apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
          },
        });
        const entries = Object.entries(res.photos ?? {});
        if (entries.length > 0) {
          setEmpire((prev) => ({
            ...prev,
            personal: {
              ...prev.personal,
              assets: prev.personal.assets.map((a) =>
                res.photos[a.id] ? { ...a, imageUrl: res.photos[a.id] } : a,
              ),
            },
          }));
          if (forceAll) {
            toast.success(`${entries.length} foto(s) atualizada(s) na coleção.`);
          }
        } else if (forceAll) {
          toast.info("Não encontramos fotos novas no momento.");
        }
      } catch {
        if (forceAll) toast.error("Falha ao buscar fotos dos seus bens.");
      } finally {
        photoResolveInFlightRef.current = false;
        setResolvingPhotos(false);
      }
    },
    [callResolvePersonalPhotos],
  );

  useEffect(() => {
    if (!hydrated || activeTab !== "life") return;
    const hasUntriedMissing = empire.personal.assets.some(
      (a) => !a.imageUrl && !triedPhotoIdsRef.current.has(a.id),
    );
    if (hasUntriedMissing) {
      void handleResolveMissingPhotos(false);
    }
  }, [hydrated, activeTab, empire.personal.assets, handleResolveMissingPhotos]);

  const handleSellPersonalAsset = (assetId: string) => {
    const target = liveSnapshotRef.current.empire.personal.assets.find((a) => a.id === assetId);
    const res = sellPersonalAsset(liveSnapshotRef.current.empire, assetId);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setEmpire((prev) => sellPersonalAsset(prev, assetId).state);
    toast.success(res.note ?? "Bem vendido.");
    if (target) {
      requestConsequence({
        kind: "personal_spend",
        title: `Venda de bem pessoal: ${target.name}`,
        details: `O fundador vendeu "${target.name}" (valor original ${formatUsdCompact(target.priceUsd)}) por ${formatUsdCompact(Math.round(target.priceUsd * 0.78))}.`,
      });
    }
  };

  const handleUpdateAssetPhoto = (assetId: string, imageUrl: string) => {
    setEmpire((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        assets: prev.personal.assets.map((a) => (a.id === assetId ? { ...a, imageUrl } : a)),
      },
    }));
    toast.success("Foto do bem atualizada.");
  };

  const handleTransferToPersonal = (amountUsd: number) => {
    const res = transferGroupToPersonal(liveSnapshotRef.current.empire, amountUsd);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setEmpire((prev) => transferGroupToPersonal(prev, amountUsd).state);
    toast.success(
      `${formatUsdCompact(amountUsd)} transferidos da Space Group para o caixa pessoal.`,
    );
    requestConsequence({
      kind: "personal_spend",
      title: `Retirada de sócio: ${formatUsdCompact(amountUsd)}`,
      details: `O fundador retirou ${formatUsdCompact(amountUsd)} do caixa da Space Group para uso pessoal. Caixa da empresa antes: ${formatUsdCompact(liveSnapshotRef.current.empire.cashBalanceUsd)}.`,
    });
  };

  const handleCancelProject = (projectId: string) => {
    const snap = liveSnapshotRef.current;
    const res = applyGameActions(snap.empire, [{ type: "cancel_project", projectId }], {
      requestedBy: "Você",
      divisionDefaults: snap.divisionDefaults,
    });
    setEmpire(
      (prev) =>
        applyGameActions(prev, [{ type: "cancel_project", projectId }], {
          requestedBy: "Você",
          divisionDefaults: snap.divisionDefaults,
        }).state,
    );
    for (const n of res.notes) toast.info(n);
    if (res.notes.length > 0) {
      requestConsequence({
        kind: "project_cancelled",
        title: res.notes.join(" | "),
        details: `O CEO cancelou uma obra em andamento: ${res.notes.join(" | ")}.`,
      });
    }
  };

  const handleRevokeDirective = (directiveId: string) => {
    const target = liveSnapshotRef.current.empire.directives.find((d) => d.id === directiveId);
    if (!target) return;
    setEmpire((prev) => ({
      ...prev,
      directives: prev.directives.map((d) => (d.id === directiveId ? { ...d, active: false } : d)),
    }));
    toast.info(`Diretriz revogada: ${target.title}`);
    requestConsequence({
      kind: "directive",
      title: `Diretriz revogada: ${target.title}`,
      details: `O CEO revogou a política "${target.title}" (${target.description}, escopo: ${target.scope}).`,
    });
  };

  const handleCancelFlow = (flowId: string) => {
    const target = liveSnapshotRef.current.empire.recurringFlows.find((f) => f.id === flowId);
    if (!target) return;
    setEmpire((prev) => ({
      ...prev,
      recurringFlows: prev.recurringFlows.map((f) =>
        f.id === flowId ? { ...f, active: false } : f,
      ),
    }));
    toast.info(`Contrato encerrado: ${target.title}`);
    requestConsequence({
      kind: "directive",
      title: `Contrato mensal cancelado: ${target.title}`,
      details: `O CEO cancelou o contrato recorrente "${target.title}" (${target.monthlyAmountUsd >= 0 ? "+" : ""}${formatUsdCompact(target.monthlyAmountUsd)}/mês).`,
    });
  };

  const handleTogglePinFact = (factId: string) => {
    setEmpire((prev) => ({
      ...prev,
      worldFacts: prev.worldFacts.map((f) => (f.id === factId ? { ...f, pinned: !f.pinned } : f)),
    }));
  };

  const handleRemoveFact = (factId: string) => {
    setEmpire((prev) => ({
      ...prev,
      worldFacts: prev.worldFacts.filter((f) => f.id !== factId),
    }));
    toast.info("Fato removido da memória viva.");
  };

  const handleResetChatChannel = (channel: ChatChannelId) => {
    setEmpire((prev) => {
      if (channel === "axion") return { ...prev, axionMessages: [] };
      if (channel === "sofia") return { ...prev, sofiaMessages: [] };
      return { ...prev, boardMessages: [] };
    });
    toast.info("Conversa limpa.");
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(empire, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `space-group-empire-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup do império exportado em JSON.");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { state, error } = parseImportedEmpireJson(text);
    if (error || !state) {
      toast.error(error ?? "Arquivo inválido.");
    } else {
      setEmpire(state);
      toast.success("Império Space Group importado com sucesso.");
    }
    e.target.value = "";
  };

  const handleReset = () => {
    const fresh = createInitialEmpireState();
    setEmpire(fresh);
    toast.info("Império restaurado para o estado inicial da Space Group.");
  };

  const handlePickRecommended = async (nameOrSymbol: string) => {
    try {
      const res = await callSearchCompany({ data: { query: nameOrSymbol, limit: 3 } });
      const firstMatch = res.results[0];
      if (firstMatch) {
        handleOpenAcquire(firstMatch);
      } else {
        setActiveTab("acquire");
        toast.info(`Busque "${nameOrSymbol}" no Terminal M&A.`);
      }
    } catch {
      setActiveTab("acquire");
    }
  };

  const isCashNegative = empire.cashBalanceUsd < 0;

  return (
    <div className="space-grid-bg min-h-screen pb-20">
      {/* Top Sticky Command Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <SpaceLogo className="h-10" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {empire.core.groupName.toUpperCase()}
                </h1>
                <Badge
                  variant="outline"
                  className="hidden sm:inline-flex border-primary/40 bg-primary/10 font-mono text-[10px] tracking-wider text-primary"
                >
                  HOLDING GLOBAL • IA AUTÔNOMA
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Space Esports (FF • LoL • CS • Dota • R6) → {empire.acquisitions.length} empresas
                &amp; marcas • Reputação {empire.reputationScore}/100
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pending Monthly Closing Quick Release Button */}
            {empire.pendingMonthlyClosing && (
              <Button
                size="sm"
                onClick={() => setMonthlyModalOpen(true)}
                className="animate-pulse gap-1.5 bg-gold text-xs font-bold text-background hover:bg-gold/90"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                Liberar Salários ({empire.pendingMonthlyClosing.monthLabel})
              </Button>
            )}

            {/* Live Calendar + Cash Balance Pill */}
            <button
              type="button"
              onClick={() => setActiveTab("treasury")}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors ${
                isCashNegative
                  ? "border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25"
                  : "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
              }`}
              title="Calendário Vivo & Caixa da Space Group"
            >
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span className="text-foreground">{formatSimDate(empire.calendar)}</span>
              <span className="text-border">|</span>
              <Wallet className="h-3.5 w-3.5" />
              <span className="font-bold tabular-nums">
                {formatUsdCompact(empire.cashBalanceUsd)}
              </span>
            </button>

            {/* Autonomous World Clock Pill */}
            <button
              type="button"
              onClick={() => setActiveTab("events")}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-border bg-card/80 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
              title="Motor Vivo do Mundo Autônomo (IA)"
            >
              <Activity
                className={`h-3.5 w-3.5 text-primary ${worldPulseMutation.isPending ? "animate-spin" : ""}`}
              />
              {worldPulseMutation.isPending
                ? "Pulso IA..."
                : aiAvailable && secondsToNextPulse !== null
                  ? `IA • ${secondsToNextPulse}s`
                  : "IA"}
            </button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setKeysModalOpen(true)}
              className={`gap-1.5 text-xs ${
                aiAvailable
                  ? "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
                  : "border-gold/40 bg-gold/10 text-gold hover:bg-gold/20"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {apiKeys.length > 0
                ? `Chaves IA (${apiKeys.length})`
                : serverAiStatus.hasServerGeminiKeys
                  ? `IA Cloud (${serverAiStatus.serverGeminiKeyCount})`
                  : "Chaves IA"}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setCloudModalOpen(true)}
              title={cloud.session?.user.email ?? "Entrar para salvar na nuvem"}
              className={`gap-1.5 text-xs ${
                cloud.status === "error"
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : cloud.session
                    ? "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
                    : "border-gold/40 bg-gold/10 text-gold hover:bg-gold/20"
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              {!cloud.session
                ? "Entrar / Salvar Nuvem"
                : cloud.status === "syncing"
                  ? "Salvando..."
                  : cloud.status === "error"
                    ? "Erro na nuvem"
                    : cloud.lastSavedAt
                      ? `Salvo ${new Date(cloud.lastSavedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                      : "Nuvem ativa"}
            </Button>

            <Button size="sm" onClick={() => setActiveTab("acquire")} className="gap-1.5 text-xs">
              <ShoppingBag className="h-3.5 w-3.5" />
              M&amp;A
            </Button>

            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={handleExport}
              title="Exportar império (JSON)"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={() => importInputRef.current?.click()}
              title="Importar império (JSON)"
            >
              <Upload className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={handleReset}
              title="Restaurar portfólio base da Space Group"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        <LiveNewsTicker items={liveNewsItems} onClickBanner={() => setActiveTab("effects")} />

        <HeroTelemetry
          core={empire.core}
          valuation={activeValuation}
          spaceGroupRank={rankedResult.spaceGroupRank}
          companyAbove={rankedResult.companyAbove}
          gapToNextUsd={rankedResult.gapToNextUsd}
          gapToFirstUsd={rankedResult.gapToFirstUsd}
          acquisitionsCount={empire.acquisitions.length}
          sectorsCount={sectorsCount}
          countriesCount={countriesCount}
          isEvaluatingAi={aiMutation.isPending}
          onRunAiValuation={() =>
            aiMutation.mutate({
              core: empire.core,
              acquisitions: empire.acquisitions,
              eventImpactPercent: empire.eventImpactPercent,
            })
          }
          onEditCore={() => setEditCoreOpen(true)}
          onJumpToRanking={() => setActiveTab("ranking")}
        />

        {monthlyClosingMutation.isPending && (
          <div className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm text-gold">
            Fechando o mês: a IA está auditando todas as divisões (lucro, metas, funcionários e
            salários)...
          </div>
        )}

        {/* Workspace Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border bg-card/85 p-1.5 sm:grid-cols-4 lg:grid-cols-11">
            <TabsTrigger value="divisions" className="gap-1.5 py-2.5 text-xs">
              <Layers className="h-4 w-4 text-primary" />
              Divisões ({spaceDivisions.length})
            </TabsTrigger>
            <TabsTrigger value="treasury" className="gap-1.5 py-2.5 text-xs">
              <Wallet
                className={`h-4 w-4 ${isCashNegative ? "text-destructive" : "text-emerald"}`}
              />
              Caixa &amp; Folha
              {empire.pendingMonthlyClosing && (
                <span className="ml-0.5 h-2 w-2 rounded-full bg-gold" />
              )}
            </TabsTrigger>
            <TabsTrigger value="ranking" className="gap-1.5 py-2.5 text-xs">
              <Crown className="h-4 w-4 text-gold" />
              Ranking
            </TabsTrigger>
            <TabsTrigger value="acquire" className="gap-1.5 py-2.5 text-xs">
              <ShoppingBag className="h-4 w-4 text-primary" />
              M&amp;A
            </TabsTrigger>
            <TabsTrigger value="events" className="gap-1.5 py-2.5 text-xs">
              <Flame className="h-4 w-4 text-gold" />
              Mundo
              {activeEvents.length > 0 && (
                <span className="ml-0.5 rounded-full bg-destructive px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                  {activeEvents.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="effects" className="gap-1.5 py-2.5 text-xs">
              <ShieldAlert
                className={`h-4 w-4 ${empire.finance.rating === "CCC" || empire.finance.rating === "D" ? "text-destructive" : "text-emerald"}`}
              />
              Decretos
              <span className="ml-0.5 rounded bg-muted px-1 font-mono text-[10px]">
                {empire.finance.rating}
              </span>
            </TabsTrigger>
            <TabsTrigger value="projects" className="gap-1.5 py-2.5 text-xs">
              <Hammer className="h-4 w-4 text-gold" />
              Projetos
              {empire.projects.some((p) => p.status === "building") && (
                <span className="ml-0.5 rounded-full bg-gold px-1.5 font-mono text-[10px] font-bold text-background">
                  {empire.projects.filter((p) => p.status === "building").length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="life" className="gap-1.5 py-2.5 text-xs">
              <Heart className="h-4 w-4 text-rose-300" />
              Vida do Ryan
            </TabsTrigger>
            <TabsTrigger value="boardroom" className="gap-1.5 py-2.5 text-xs">
              <MessageSquare className="h-4 w-4 text-primary" />
              Chats IA
              {(unreadChats.axion ?? 0) + (unreadChats.sofia ?? 0) + (unreadChats.boardroom ?? 0) >
                0 && (
                <span className="ml-0.5 rounded-full bg-primary px-1.5 font-mono text-[10px] font-bold text-primary-foreground">
                  {(unreadChats.axion ?? 0) +
                    (unreadChats.sofia ?? 0) +
                    (unreadChats.boardroom ?? 0)}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="portfolio" className="gap-1.5 py-2.5 text-xs">
              <Building2 className="h-4 w-4 text-emerald" />
              Império
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5 py-2.5 text-xs">
              <Brain className="h-4 w-4 text-primary" />
              Valuation
            </TabsTrigger>
          </TabsList>

          <TabsContent value="divisions" className="mt-0">
            <DivisionsPanel
              groupName={empire.core.groupName}
              divisions={spaceDivisions}
              onEditDivision={(div) => {
                setEditingDivision(div);
                setEditDivisionOpen(true);
              }}
              onIncreaseStake={handleOpenAcquire}
              onDivest={handleDivest}
              onGoToAcquire={() => setActiveTab("acquire")}
              onViewHq={(title, address) => setMapTarget({ title, address })}
            />
          </TabsContent>

          <TabsContent value="projects" className="mt-0">
            <ProjectsPanel
              projects={empire.projects}
              onOpenMap={(title, address) => setMapTarget({ title, address })}
              onCancel={handleCancelProject}
            />
          </TabsContent>

          <TabsContent value="life" className="mt-0">
            <PersonalLifePanel
              personal={empire.personal}
              groupCashUsd={empire.cashBalanceUsd}
              generating={generatingIdeas}
              searching={searchingMarket}
              resolvingPhotos={resolvingPhotos}
              searchResults={marketSearchResults}
              lastSearchQuery={lastMarketQuery}
              aiAvailable={aiAvailable}
              onGenerateIdeas={(focus) => void handleGenerateIdeas(focus)}
              onSearchMarket={(q) => void handleSearchPersonalMarket(q)}
              onClearSearch={() => {
                setMarketSearchResults([]);
                setLastMarketQuery("");
              }}
              onBuyIdea={handleBuyIdea}
              onSellAsset={handleSellPersonalAsset}
              onRefreshPhotos={() => void handleResolveMissingPhotos(true)}
              onUpdateAssetPhoto={handleUpdateAssetPhoto}
              onTransfer={handleTransferToPersonal}
            />
          </TabsContent>

          <TabsContent value="treasury" className="mt-0">
            <TreasuryPanel
              cashBalanceUsd={empire.cashBalanceUsd}
              calendar={empire.calendar}
              calendarSpeed={calendarSpeed}
              onChangeCalendarSpeed={setCalendarSpeed}
              ledger={empire.ledger}
              pendingClosing={empire.pendingMonthlyClosing}
              closedMonths={empire.closedMonths}
              isGeneratingClosing={monthlyClosingMutation.isPending}
              onTriggerMonthCloseNow={triggerMonthAudit}
              onOpenPendingClosing={() => setMonthlyModalOpen(true)}
            />
          </TabsContent>

          <TabsContent value="ranking" className="mt-0">
            <GlobalRankingTable
              entries={rankedResult.entries}
              rawGlobalCompanies={rankingData.companies}
              countries={rankingData.countries}
              meta={rankingData.meta}
              spaceGroupRank={rankedResult.spaceGroupRank}
              absorbFullAcquisitions={absorbFullAcquisitions}
              onToggleAbsorb={setAbsorbFullAcquisitions}
              onRefreshLive={() => refreshRankingMutation.mutate()}
              isRefreshing={refreshRankingMutation.isPending}
              onSelectCompanyToBuy={handleOpenAcquire}
            />
          </TabsContent>

          <TabsContent value="acquire" className="mt-0">
            <AcquisitionTerminal
              initialTopCompanies={rankingData.companies}
              totalCatalogCompanies={rankingData.meta.totalCompanies}
              acquisitions={empire.acquisitions}
              apiKeys={apiKeys}
              onSelectCompanyToBuy={handleOpenAcquire}
            />
          </TabsContent>

          <TabsContent value="events" className="mt-0">
            <EventsCenter
              events={empire.events}
              reputationScore={empire.reputationScore}
              eventImpactPercent={empire.eventImpactPercent}
              clockSpeed={clockSpeed}
              secondsToNextPulse={secondsToNextPulse}
              aiAvailable={aiAvailable}
              onChangeClockSpeed={setClockSpeed}
              isPulsing={worldPulseMutation.isPending}
              resolvingEventId={resolvingEventId}
              onManualPulse={() => fireAutonomousPulse(false)}
              onResolveEvent={(event, decisionText) =>
                resolveEventMutation.mutate({ event, decisionText })
              }
              onOpenKeysModal={() => setKeysModalOpen(true)}
            />
          </TabsContent>

          <TabsContent value="effects" className="mt-0">
            <FinanceHealthPanel
              empire={empire}
              isEvaluating={consequenceMutation.isPending}
              onRevokeDirective={handleRevokeDirective}
              onCancelFlow={handleCancelFlow}
              onTogglePinFact={handleTogglePinFact}
              onRemoveFact={handleRemoveFact}
            />
          </TabsContent>

          <TabsContent value="boardroom" className="mt-0">
            <BoardroomChat
              groupName={empire.core.groupName}
              activeChannel={activeChatChannel}
              onSelectChannel={setActiveChatChannel}
              threads={{
                boardroom: empire.boardMessages,
                axion: empire.axionMessages,
                sofia: empire.sofiaMessages,
              }}
              sendingChannel={sendingChatChannel}
              onSendMessage={handleSendChatMessage}
              onResetChannel={handleResetChatChannel}
              unread={unreadChats}
              relationships={empire.relationships}
              allowProactive={allowProactive}
              onToggleProactive={(ch) =>
                setAllowProactive((prev) => ({ ...prev, [ch]: !prev[ch] }))
              }
            />
          </TabsContent>

          <TabsContent value="portfolio" className="mt-0">
            <EmpirePortfolio
              core={empire.core}
              acquisitions={empire.acquisitions}
              valuation={activeValuation}
              history={empire.history}
              onRefreshQuotes={() => refreshQuotesMutation.mutate()}
              isRefreshingQuotes={refreshQuotesMutation.isPending}
              onIncreaseStake={handleOpenAcquire}
              onDivest={handleDivest}
              onGoToTerminal={() => setActiveTab("acquire")}
            />
          </TabsContent>

          <TabsContent value="ai" className="mt-0">
            <AiValuationPanel
              groupName={empire.core.groupName}
              valuation={activeValuation}
              isEvaluating={aiMutation.isPending}
              onRecalculate={() =>
                aiMutation.mutate({
                  core: empire.core,
                  acquisitions: empire.acquisitions,
                  eventImpactPercent: empire.eventImpactPercent,
                })
              }
              onPickRecommendedTarget={handlePickRecommended}
            />
          </TabsContent>
        </Tabs>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Space Group Monopoly Terminal • Calendário Vivo, Caixa Real, Folha Mensal &amp; Gemini 3
            Flash
          </span>
          <span className="font-mono">
            Cada ação gera consequência real no caixa e no ranking mundial
          </span>
        </footer>
      </main>

      {/* Modals */}
      <AcquireModal
        company={selectedTarget}
        open={acquireOpen}
        onOpenChange={setAcquireOpen}
        core={empire.core}
        currentAcquisitions={empire.acquisitions}
        globalCompanies={rankingData.companies}
        totalTop100MarketCapUsd={rankingData.meta.totalTop100MarketCapUsd}
        absorbFullAcquisitions={absorbFullAcquisitions}
        spaceGroupRank={rankedResult.spaceGroupRank}
        spaceGroupMarketCapUsd={activeValuation.aiMarketCapUsd}
        reputationScore={empire.reputationScore}
        cashBalanceUsd={empire.cashBalanceUsd}
        simDate={empire.calendar}
        eventImpactPercent={empire.eventImpactPercent}
        divisionsSummary={divisionsPromptSummary}
        apiKeys={apiKeys}
        onConfirm={handleConfirmAcquisition}
      />

      <MonthlyClosingModal
        report={empire.pendingMonthlyClosing}
        open={monthlyModalOpen}
        onOpenChange={setMonthlyModalOpen}
        currentCashBalanceUsd={empire.cashBalanceUsd}
        onApproveAndPay={handleApproveMonthlyClosing}
      />

      <EditSpaceCoreModal
        core={empire.core}
        open={editCoreOpen}
        onOpenChange={setEditCoreOpen}
        onSave={handleSaveCore}
      />

      <EditDivisionModal
        division={editingDivision}
        open={editDivisionOpen}
        onOpenChange={setEditDivisionOpen}
        onSave={handleSaveDivision}
      />

      <Dialog open={Boolean(empire.gameOver)} onOpenChange={() => undefined}>
        <DialogContent className="max-w-md" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-destructive">A Space Group faliu</DialogTitle>
            <DialogDescription>{empire.gameOver?.reason}</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Os credores liquidaram tudo. Você pode recomeçar do zero ou restaurar um save da nuvem
            pela conta.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloudModalOpen(true)}>
              Conta & Nuvem
            </Button>
            <Button onClick={handleReset}>Recomeçar do zero</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <HqMapModal target={mapTarget} onOpenChange={(open) => !open && setMapTarget(null)} />

      <CloudAccountModal
        open={cloudModalOpen}
        onOpenChange={setCloudModalOpen}
        session={cloud.session}
        status={cloud.status}
        lastSavedAt={cloud.lastSavedAt}
        lastError={cloud.lastError}
        onSignIn={cloud.signIn}
        onSignUp={cloud.signUp}
        onSignInWithGoogle={cloud.signInWithGoogle}
        onSignOut={cloud.signOut}
        onUploadNow={cloud.uploadNow}
        onRestoreNow={cloud.restoreNow}
      />

      <AiKeysModal
        open={keysModalOpen}
        onOpenChange={setKeysModalOpen}
        apiKeys={apiKeys}
        onSaveKeys={handleSaveApiKeys}
      />
    </div>
  );
}
