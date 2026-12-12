import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  Brain,
  Building2,
  Crown,
  Download,
  Flame,
  KeyRound,
  Layers,
  MessageSquare,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Upload,
} from "lucide-react";

import { AcquireModal } from "@/components/space/AcquireModal";
import { AcquisitionTerminal } from "@/components/space/AcquisitionTerminal";
import { AiKeysModal } from "@/components/space/AiKeysModal";
import { AiValuationPanel } from "@/components/space/AiValuationPanel";
import { BoardroomChat } from "@/components/space/BoardroomChat";
import { DivisionsPanel } from "@/components/space/DivisionsPanel";
import { EditDivisionModal } from "@/components/space/EditDivisionModal";
import { EditSpaceCoreModal } from "@/components/space/EditSpaceCoreModal";
import { EmpirePortfolio } from "@/components/space/EmpirePortfolio";
import { EventsCenter, type WorldClockSpeed } from "@/components/space/EventsCenter";
import { GlobalRankingTable } from "@/components/space/GlobalRankingTable";
import { HeroTelemetry } from "@/components/space/HeroTelemetry";
import { SpaceLogo } from "@/components/space/SpaceLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadSavedApiKeys, saveApiKeys } from "@/lib/ai-keys";
import {
  chatWithBoardroom,
  chatWithExecutiveContact,
  getAiStatus,
  resolveEventDecision,
  triggerWorldPulse,
} from "@/lib/ai-simulation.functions";
import { buildSpaceDivisions, type SpaceDivisionSummary } from "@/lib/divisions";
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
    return 20 + Math.floor(Math.random() * 16); // 20–35s randomized
  }
  return 45 + Math.floor(Math.random() * 31); // 45–75s randomized
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        name: "description",
        content:
          "Império global da Space Group: mundo autônomo 100% guiado por IA, negociações M&A, divisões separadas, chats com Axion e Sofia e ranking mundial oficial.",
      },
      { property: "og:title", content: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        property: "og:description",
        content:
          "Simulador corporativo vivo da Space Group com IA em tempo real, eventos autônomos e ranking mundial.",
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

  // Autonomous World Clock state
  const [clockSpeed, setClockSpeed] = useState<WorldClockSpeed>("normal");
  const [secondsToNextPulse, setSecondsToNextPulse] = useState<number | null>(null);

  const [selectedTarget, setSelectedTarget] = useState<GlobalCompany | null>(null);
  const [acquireOpen, setAcquireOpen] = useState(false);
  const [editCoreOpen, setEditCoreOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<SpaceDivisionSummary | null>(null);
  const [editDivisionOpen, setEditDivisionOpen] = useState(false);
  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [activeChatChannel, setActiveChatChannel] = useState<ChatChannelId>("axion");
  const [sendingChatChannel, setSendingChatChannel] = useState<ChatChannelId | null>(null);
  const [resolvingEventId, setResolvingEventId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const initialBootstrapRanRef = useRef(false);
  const pulseInFlightRef = useRef(false);

  const callEvaluateAi = useServerFn(evaluateSpaceGroup);
  const callRefreshRanking = useServerFn(getGlobalRanking);
  const callRefreshQuotes = useServerFn(refreshPortfolioQuotes);
  const callSearchCompany = useServerFn(searchGlobalCompanies);
  const callWorldPulse = useServerFn(triggerWorldPulse);
  const callResolveEvent = useServerFn(resolveEventDecision);
  const callBoardChat = useServerFn(chatWithBoardroom);
  const callDirectContactChat = useServerFn(chatWithExecutiveContact);

  useEffect(() => {
    setEmpire(loadEmpireState());
    setApiKeys(loadSavedApiKeys());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveEmpireState(empire);
  }, [empire, hydrated]);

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
            `- ${d.name} | Market Cap: ${formatUsdCompact(d.totalMarketCapUsd)} | CEO: ${d.ceoName} | Sede: ${d.headquarters} | Empresas: ${d.assets.map((a) => a.name).join(", ")}`,
        )
        .join("\n"),
    [spaceDivisions],
  );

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

  // Live ref so async timers and callbacks NEVER read stale React state
  const liveSnapshotRef = useRef({
    empire,
    apiKeys,
    activeValuation,
    rankedResult,
    divisionsPromptSummary,
    recentEventsSummary,
    recentChatsSummary,
  });
  liveSnapshotRef.current = {
    empire,
    apiKeys,
    activeValuation,
    rankedResult,
    divisionsPromptSummary,
    recentEventsSummary,
    recentChatsSummary,
  };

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
          divisionsSummary: snap.divisionsPromptSummary,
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
      const proactive = res.proactiveMessage;

      setEmpire((prev) => {
        let nextImpact = prev.eventImpactPercent;
        let nextRep = prev.reputationScore;
        let nextHistory = prev.history;
        let nextLastVal = prev.lastValuation;

        if (ev.mode === "autonomous" && ev.outcome) {
          nextImpact = Number(
            Math.min(
              45,
              Math.max(-45, prev.eventImpactPercent + ev.outcome.valuationDeltaPercent),
            ).toFixed(1),
          );
          nextRep = Math.min(100, Math.max(0, prev.reputationScore + ev.outcome.reputationDelta));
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
              label: `Pulso ${formatPercent(ev.outcome.valuationDeltaPercent, true)}`,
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
        const msg = `${ev.outcome.headline} (${formatPercent(delta, true)})`;
        if (delta >= 0) {
          toast.success(msg, { description: ev.affectedAsset });
        } else {
          toast.error(msg, { description: ev.affectedAsset });
        }
      } else {
        toast.warning(`Novo desdobramento: ${ev.title}`, {
          description: `${ev.affectedAsset} • Intervenção opcional em Crises & Mundo`,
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

  const fireAutonomousPulse = useCallback(
    (silentOnError = true) => {
      if (pulseInFlightRef.current) return;
      worldPulseMutation.mutate({ silentOnError });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Automatic initial AI Valuation + first autonomous World Pulse on startup once AI is ready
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

  // Continuous Autonomous World Clock — runs freely in the background without any user clicks
  useEffect(() => {
    if (!hydrated || !aiAvailable || clockSpeed === "paused") {
      setSecondsToNextPulse(null);
      return;
    }

    let remaining = pickNextIntervalSeconds(clockSpeed);
    setSecondsToNextPulse(remaining);

    const ticker = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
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
          divisionsSummary: snap.divisionsPromptSummary,
          apiKeys: snap.apiKeys.length > 0 ? snap.apiKeys : undefined,
        },
      }).then((res) => ({ eventId: vars.event.id, res }));
    },
    onSuccess: ({ eventId, res }) => {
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
        const nextEvents = prev.events.map((ev) =>
          ev.id === eventId ? { ...ev, status: "resolved" as const, outcome } : ev,
        );
        const nextQuant = computeQuantitativeValuation(
          prev.core,
          prev.acquisitions,
          rankingData.meta.totalTop100MarketCapUsd,
          nextImpact,
        );
        const nextHistory = [
          ...prev.history.slice(-24),
          {
            timestamp: outcome.resolvedAt,
            label: `Decisão ${formatPercent(outcome.valuationDeltaPercent, true)}`,
            marketCapUsd: nextQuant.aiMarketCapUsd,
            sumOfPartsUsd: nextQuant.sumOfPartsUsd,
            companyCount: prev.acquisitions.length + 1,
          },
        ];
        return {
          ...prev,
          reputationScore: nextRep,
          eventImpactPercent: nextImpact,
          events: nextEvents,
          lastValuation: null,
          history: nextHistory,
        };
      });

      const positive = outcome.valuationDeltaPercent >= 0;
      if (positive) {
        toast.success(
          `${outcome.headline} (${formatPercent(outcome.valuationDeltaPercent, true)} no valuation!)`,
        );
      } else {
        toast.error(
          `${outcome.headline} (${formatPercent(outcome.valuationDeltaPercent, true)} no valuation)`,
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
            activeEvents: openEvents,
            recentEventsSummary: snap.recentEventsSummary,
            history: vars.historyBeforeTurn,
            userMessage: vars.messageText,
            divisionsSummary: snap.divisionsPromptSummary,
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
          activeEvents: openEvents,
          recentEventsSummary: snap.recentEventsSummary,
          history: vars.historyBeforeTurn,
          userMessage: vars.messageText,
          divisionsSummary: snap.divisionsPromptSummary,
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
      const replyMsg = {
        id: `${channel}-${Date.now()}`,
        role: "assistant" as const,
        speaker: res.speaker,
        content: res.reply,
        timestamp: new Date().toISOString(),
        aiMeta: res.aiMeta,
      };
      setEmpire((prev) => {
        if (channel === "axion") {
          return { ...prev, axionMessages: [...prev.axionMessages.slice(-35), replyMsg] };
        }
        if (channel === "sofia") {
          return { ...prev, sofiaMessages: [...prev.sofiaMessages.slice(-35), replyMsg] };
        }
        return { ...prev, boardMessages: [...prev.boardMessages.slice(-35), replyMsg] };
      });
    },
    onError: () => {
      setSendingChatChannel(null);
      toast.error("Falha de rede ao enviar mensagem neste canal.");
    },
  });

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

    setEmpire((prev) => ({
      ...prev,
      acquisitions: nextAcquisitions,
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
    }));

    toast.success(
      `${company.name} (${ownershipPercent}%) incorporada à ${prevEmpire.core.groupName}!`,
    );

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
    const nextAcqs = prevEmpire.acquisitions.filter((a) => a.id !== id);
    const nextQuant = computeQuantitativeValuation(
      prevEmpire.core,
      nextAcqs,
      rankingData.meta.totalTop100MarketCapUsd,
      prevEmpire.eventImpactPercent,
    );
    setEmpire((prev) => ({
      ...prev,
      acquisitions: nextAcqs,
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
    }));
    toast.info(`Participação em ${target.name} vendida.`);
  };

  const handleSaveDivision = (divisionId: string, override: DivisionOverride) => {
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

    chatMutation.mutate({ channel, messageText, historyBeforeTurn });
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
    toast.info("Império restaurado para o portfólio base da Space Group.");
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
            {/* Live Autonomous World Clock Pill */}
            <button
              type="button"
              onClick={() => setActiveTab("events")}
              className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                aiAvailable && clockSpeed !== "paused"
                  ? "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
                  : "border-border bg-card/80 text-muted-foreground"
              }`}
              title="Motor Vivo do Mundo Autônomo (IA)"
            >
              <Activity
                className={`h-3.5 w-3.5 ${worldPulseMutation.isPending ? "animate-spin" : ""}`}
              />
              {worldPulseMutation.isPending
                ? "Pulso IA..."
                : aiAvailable && secondsToNextPulse !== null
                  ? `Mundo Vivo • ${secondsToNextPulse}s`
                  : clockSpeed === "paused"
                    ? "Mundo Pausado"
                    : "IA Offline"}
            </button>

            <div className="hidden xl:flex items-center gap-3 rounded-lg border border-border bg-card/80 px-3 py-1.5 font-mono text-xs">
              <span className="text-muted-foreground">RANK</span>
              <span className="font-bold text-gold tabular-nums">
                {formatRank(rankedResult.spaceGroupRank)}
              </span>
              <span className="text-border">|</span>
              <span className="text-muted-foreground">MARKET CAP</span>
              <span className="font-bold text-primary tabular-nums">
                {formatUsdCompact(activeValuation.aiMarketCapUsd)}
              </span>
            </div>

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

            <Button size="sm" onClick={() => setActiveTab("acquire")} className="gap-1.5 text-xs">
              <ShoppingBag className="h-3.5 w-3.5" />
              Negociar M&amp;A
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

        {/* Workspace Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border bg-card/85 p-1.5 sm:grid-cols-4 lg:grid-cols-7">
            <TabsTrigger value="divisions" className="gap-1.5 py-2.5 text-xs">
              <Layers className="h-4 w-4 text-primary" />
              Divisões ({spaceDivisions.length})
            </TabsTrigger>
            <TabsTrigger value="ranking" className="gap-1.5 py-2.5 text-xs">
              <Crown className="h-4 w-4 text-gold" />
              Ranking Mundial
            </TabsTrigger>
            <TabsTrigger value="acquire" className="gap-1.5 py-2.5 text-xs">
              <ShoppingBag className="h-4 w-4 text-primary" />
              Comprar / Negociar
            </TabsTrigger>
            <TabsTrigger value="events" className="gap-1.5 py-2.5 text-xs">
              <Flame className="h-4 w-4 text-gold" />
              Mundo &amp; Crises
              {activeEvents.length > 0 && (
                <span className="ml-0.5 rounded-full bg-destructive px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                  {activeEvents.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="boardroom" className="gap-1.5 py-2.5 text-xs">
              <MessageSquare className="h-4 w-4 text-primary" />
              Chats IA (3)
            </TabsTrigger>
            <TabsTrigger value="portfolio" className="gap-1.5 py-2.5 text-xs">
              <Building2 className="h-4 w-4 text-emerald" />
              Império ({empire.acquisitions.length + 1})
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5 py-2.5 text-xs">
              <Brain className="h-4 w-4 text-primary" />
              Valuation IA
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
            Space Group Monopoly Terminal • CompaniesMarketCap Live, Forbes 2026, Firecrawl &amp;
            Mundo Autônomo 100% IA
          </span>
          <span className="font-mono">
            Rotação automática de chaves • Sem roteiros pré-programados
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
        eventImpactPercent={empire.eventImpactPercent}
        divisionsSummary={divisionsPromptSummary}
        apiKeys={apiKeys}
        onConfirm={handleConfirmAcquisition}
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

      <AiKeysModal
        open={keysModalOpen}
        onOpenChange={setKeysModalOpen}
        apiKeys={apiKeys}
        onSaveKeys={handleSaveApiKeys}
      />
    </div>
  );
}
