import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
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
import { EventsCenter } from "@/components/space/EventsCenter";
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
  generateCorporateEvent,
  resolveEventDecision,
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

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        name: "description",
        content:
          "Império global da Space Group: negocie e compre qualquer empresa do mundo com IA, enfrente crises reais, gerencie suas marcas próprias e dispute o #1 no ranking mundial oficial.",
      },
      { property: "og:title", content: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        property: "og:description",
        content:
          "Terminal global de M&A da Space Group com IA em tempo real, negociações, eventos aleatórios e ranking oficial mundial.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(rankingQueryOptions),
  component: SpaceGroupTerminal,
});

function SpaceGroupTerminal() {
  const qc = useQueryClient();
  const { data: rankingData } = useSuspenseQuery(rankingQueryOptions);

  const [empire, setEmpire] = useState<EmpireState>(() => createInitialEmpireState());
  const [apiKeys, setApiKeys] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("divisions");
  const [absorbFullAcquisitions, setAbsorbFullAcquisitions] = useState(false);
  const [autoEventsEnabled, setAutoEventsEnabled] = useState(true);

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

  const callEvaluateAi = useServerFn(evaluateSpaceGroup);
  const callRefreshRanking = useServerFn(getGlobalRanking);
  const callRefreshQuotes = useServerFn(refreshPortfolioQuotes);
  const callSearchCompany = useServerFn(searchGlobalCompanies);
  const callGenerateEvent = useServerFn(generateCorporateEvent);
  const callResolveEvent = useServerFn(resolveEventDecision);
  const callBoardChat = useServerFn(chatWithBoardroom);
  const callDirectContactChat = useServerFn(chatWithExecutiveContact);

  // Hydrate persisted empire state & API key pool on client
  useEffect(() => {
    setEmpire(loadEmpireState());
    setApiKeys(loadSavedApiKeys());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveEmpireState(empire);
  }, [empire, hydrated]);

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
    }) =>
      callEvaluateAi({
        data: {
          core: vars.core,
          acquisitions: vars.acquisitions,
          totalTop100MarketCapUsd: rankingData.meta.totalTop100MarketCapUsd,
          eventImpactPercent: vars.eventImpactPercent,
          apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
        },
      }),
    onSuccess: (report) => {
      setEmpire((prev) => {
        const nextHistory = [...prev.history];
        const last = nextHistory[nextHistory.length - 1];
        if (last && Math.abs(last.sumOfPartsUsd - report.sumOfPartsUsd) < 1e6) {
          nextHistory[nextHistory.length - 1] = { ...last, marketCapUsd: report.aiMarketCapUsd };
        }
        return { ...prev, lastValuation: report, history: nextHistory };
      });
      toast.success(
        report.engine !== "quantitative-engine"
          ? `Valuation IA (${report.keySlotUsed ?? report.modelLabel}): ${formatUsdCompact(report.aiMarketCapUsd)}`
          : `Valuation recalculado: ${formatUsdCompact(report.aiMarketCapUsd)}`,
      );
    },
    onError: () => {
      toast.error("Não foi possível consultar a IA agora; mantendo cálculo quantitativo.");
    },
  });

  const generateEventMutation = useMutation({
    mutationFn: () =>
      callGenerateEvent({
        data: {
          core: empire.core,
          acquisitions: empire.acquisitions,
          spaceGroupRank: rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: activeValuation.aiMarketCapUsd,
          reputationScore: empire.reputationScore,
          previousTitles: empire.events.map((e) => e.title),
          apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
        },
      }),
    onSuccess: ({ event, aiMeta }) => {
      setEmpire((prev) => ({
        ...prev,
        events: [event, ...prev.events].slice(0, 25),
      }));
      toast.warning(`Novo desafio na Space Group: ${event.title}`, {
        description: aiMeta.keySlotUsed ? `Gerado via ${aiMeta.keySlotUsed}` : undefined,
      });
    },
    onError: () => toast.error("Não foi possível gerar novo evento agora."),
  });

  const resolveEventMutation = useMutation({
    mutationFn: (vars: { event: CorporateEvent; decisionText: string }) => {
      setResolvingEventId(vars.event.id);
      return callResolveEvent({
        data: {
          core: empire.core,
          acquisitions: empire.acquisitions,
          event: vars.event,
          decisionText: vars.decisionText,
          spaceGroupRank: rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: activeValuation.aiMarketCapUsd,
          reputationScore: empire.reputationScore,
          apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
        },
      }).then((outcome) => ({ eventId: vars.event.id, outcome }));
    },
    onSuccess: ({ eventId, outcome }) => {
      setResolvingEventId(null);
      setEmpire((prev) => {
        const nextImpact = Number(
          Math.min(
            35,
            Math.max(-35, prev.eventImpactPercent + outcome.valuationDeltaPercent),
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
            label: `Evento ${formatPercent(outcome.valuationDeltaPercent, true)}`,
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
      toast.error("Falha ao processar decisão do evento.");
    },
  });

  const chatMutation = useMutation({
    mutationFn: async (vars: { channel: ChatChannelId; messageText: string }) => {
      setSendingChatChannel(vars.channel);
      const sourceThread =
        vars.channel === "axion"
          ? empire.axionMessages
          : vars.channel === "sofia"
            ? empire.sofiaMessages
            : empire.boardMessages;

      const cleanHistory = sourceThread.map((m) => ({
        id: m.id,
        role: m.role,
        speaker: m.speaker,
        content: m.content,
        timestamp: m.timestamp,
      }));

      if (vars.channel === "boardroom") {
        const res = await callBoardChat({
          data: {
            core: empire.core,
            acquisitions: empire.acquisitions,
            spaceGroupRank: rankedResult.spaceGroupRank,
            spaceGroupMarketCapUsd: activeValuation.aiMarketCapUsd,
            reputationScore: empire.reputationScore,
            activeEvents,
            history: cleanHistory,
            userMessage: vars.messageText,
            divisionsSummary: divisionsPromptSummary,
            apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
          },
        });
        return { channel: vars.channel, res };
      }

      const res = await callDirectContactChat({
        data: {
          channel: vars.channel,
          core: empire.core,
          acquisitions: empire.acquisitions,
          spaceGroupRank: rankedResult.spaceGroupRank,
          spaceGroupMarketCapUsd: activeValuation.aiMarketCapUsd,
          reputationScore: empire.reputationScore,
          activeEvents,
          history: cleanHistory,
          userMessage: vars.messageText,
          divisionsSummary: divisionsPromptSummary,
          apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
        },
      });
      return { channel: vars.channel, res };
    },
    onSuccess: ({ channel, res }) => {
      setSendingChatChannel(null);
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
          return { ...prev, axionMessages: [...prev.axionMessages.slice(-30), replyMsg] };
        }
        if (channel === "sofia") {
          return { ...prev, sofiaMessages: [...prev.sofiaMessages.slice(-30), replyMsg] };
        }
        return { ...prev, boardMessages: [...prev.boardMessages.slice(-30), replyMsg] };
      });
    },
    onError: () => {
      setSendingChatChannel(null);
      toast.error("Falha ao enviar mensagem neste canal.");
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
          items: empire.acquisitions.map((a) => ({ id: a.id, symbol: a.symbol, name: a.name })),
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
    let nextAcquisitions: AcquiredCompany[] = [];

    setEmpire((prev) => {
      const idx = prev.acquisitions.findIndex(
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

      nextAcquisitions = [...prev.acquisitions];
      if (idx >= 0) {
        nextAcquisitions[idx] = newRecord;
      } else {
        nextAcquisitions.push(newRecord);
      }

      const nextQuant = computeQuantitativeValuation(
        prev.core,
        nextAcquisitions,
        rankingData.meta.totalTop100MarketCapUsd,
        prev.eventImpactPercent,
      );

      const nextHistory = [
        ...prev.history.slice(-24),
        {
          timestamp: now,
          label: `+${company.symbol !== "PRIVATE" ? company.symbol : company.name.slice(0, 10)}`,
          marketCapUsd: nextQuant.aiMarketCapUsd,
          sumOfPartsUsd: nextQuant.sumOfPartsUsd,
          companyCount: nextAcquisitions.length + 1,
        },
      ];

      return {
        ...prev,
        acquisitions: nextAcquisitions,
        lastValuation: null,
        history: nextHistory,
      };
    });

    toast.success(`${company.name} (${ownershipPercent}%) incorporada à ${empire.core.groupName}!`);

    setTimeout(() => {
      aiMutation.mutate({
        core: empire.core,
        acquisitions: nextAcquisitions,
        eventImpactPercent: empire.eventImpactPercent,
      });
      // Automatically trigger a realistic market crisis/opportunity if auto-events is active and < 3 open
      if (autoEventsEnabled && activeEvents.length < 3) {
        generateEventMutation.mutate();
      }
    }, 100);
  };

  const handleDivest = (id: string) => {
    const target = empire.acquisitions.find((a) => a.id === id);
    if (!target) return;
    const nextAcqs = empire.acquisitions.filter((a) => a.id !== id);
    const nextQuant = computeQuantitativeValuation(
      empire.core,
      nextAcqs,
      rankingData.meta.totalTop100MarketCapUsd,
      empire.eventImpactPercent,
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
    const nextQuant = computeQuantitativeValuation(
      nextCore,
      empire.acquisitions,
      rankingData.meta.totalTop100MarketCapUsd,
      empire.eventImpactPercent,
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
    const userMsg = {
      id: `ceo-${Date.now()}`,
      role: "user" as const,
      speaker: `CEO — ${empire.core.groupName}`,
      content: messageText,
      timestamp: new Date().toISOString(),
    };

    setEmpire((prev) => {
      if (channel === "axion") {
        return { ...prev, axionMessages: [...prev.axionMessages.slice(-30), userMsg] };
      }
      if (channel === "sofia") {
        return { ...prev, sofiaMessages: [...prev.sofiaMessages.slice(-30), userMsg] };
      }
      return { ...prev, boardMessages: [...prev.boardMessages.slice(-30), userMsg] };
    });

    chatMutation.mutate({ channel, messageText });
  };

  const handleResetChatChannel = (channel: ChatChannelId) => {
    const fresh = createInitialEmpireState();
    setEmpire((prev) => {
      if (channel === "axion") return { ...prev, axionMessages: fresh.axionMessages };
      if (channel === "sofia") return { ...prev, sofiaMessages: fresh.sofiaMessages };
      return { ...prev, boardMessages: fresh.boardMessages };
    });
    toast.info("Conversa reiniciada.");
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
    toast.info("Império restaurado para o portfólio oficial da Space Group (13 ativos).");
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
                  HOLDING GLOBAL • M&amp;A IA
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Space Esports (FF • LoL • CS • Dota • R6) → {empire.acquisitions.length} empresas
                &amp; marcas • Reputação {empire.reputationScore}/100
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                apiKeys.length > 0
                  ? "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
                  : "border-gold/40 bg-gold/10 text-gold hover:bg-gold/20"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {apiKeys.length > 0 ? `Chaves IA (${apiKeys.length})` : "Chaves IA"}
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
              title="Restaurar portfólio inicial da Space Group"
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
        {/* Hero Telemetry Cards */}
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
              Crises &amp; Eventos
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
              autoEventsEnabled={autoEventsEnabled}
              onToggleAutoEvents={setAutoEventsEnabled}
              isGenerating={generateEventMutation.isPending}
              resolvingEventId={resolvingEventId}
              onGenerateEvent={() => generateEventMutation.mutate()}
              onResolveEvent={(event, decisionText) =>
                resolveEventMutation.mutate({ event, decisionText })
              }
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

        {/* Footer attribution */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Space Group Monopoly Terminal • CompaniesMarketCap Live, Forbes 2026, Firecrawl &amp;
            Gemini Multi-Key Failover
          </span>
          <span className="font-mono">
            Rotação automática de chaves IA • Portfólio salvo no navegador + JSON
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
