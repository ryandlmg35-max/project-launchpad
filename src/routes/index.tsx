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
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Upload,
} from "lucide-react";

import { AcquireModal } from "@/components/space/AcquireModal";
import { AcquisitionTerminal } from "@/components/space/AcquisitionTerminal";
import { AiValuationPanel } from "@/components/space/AiValuationPanel";
import { EditSpaceCoreModal } from "@/components/space/EditSpaceCoreModal";
import { EmpirePortfolio } from "@/components/space/EmpirePortfolio";
import { GlobalRankingTable } from "@/components/space/GlobalRankingTable";
import { HeroTelemetry } from "@/components/space/HeroTelemetry";
import { SpaceLogo } from "@/components/space/SpaceLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRank, formatUsdCompact } from "@/lib/format";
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
import type { AcquiredCompany, EmpireState, GlobalCompany, SpaceCoreConfig } from "@/lib/types";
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
          "Compre qualquer empresa do mundo com valor de mercado real, gere o valuation consolidado da Space Group com IA e dispute o ranking mundial oficial.",
      },
      { property: "og:title", content: "Space Group — Holding Global & Monopólio Corporativo" },
      {
        property: "og:description",
        content:
          "Terminal global de M&A da Space Group com dados reais de mercado, valuation por IA e ranking oficial mundial.",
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
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("ranking");
  const [absorbFullAcquisitions, setAbsorbFullAcquisitions] = useState(false);

  const [selectedTarget, setSelectedTarget] = useState<GlobalCompany | null>(null);
  const [acquireOpen, setAcquireOpen] = useState(false);
  const [editCoreOpen, setEditCoreOpen] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const callEvaluateAi = useServerFn(evaluateSpaceGroup);
  const callRefreshRanking = useServerFn(getGlobalRanking);
  const callRefreshQuotes = useServerFn(refreshPortfolioQuotes);
  const callSearchCompany = useServerFn(searchGlobalCompanies);

  // Hydrate persisted empire state on client
  useEffect(() => {
    setEmpire(loadEmpireState());
    setHydrated(true);
  }, []);

  // Save empire state whenever it changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveEmpireState(empire);
  }, [empire, hydrated]);

  // Quantitative live baseline always stays synchronized immediately with portfolio edits
  const quantitativeValuation = useMemo(
    () =>
      computeQuantitativeValuation(
        empire.core,
        empire.acquisitions,
        rankingData.meta.totalTop100MarketCapUsd,
      ),
    [empire.core, empire.acquisitions, rankingData.meta.totalTop100MarketCapUsd],
  );

  // Use last AI valuation if it matches the current SOTP (otherwise use fresh quantitative until AI finishes)
  const activeValuation = useMemo(() => {
    if (
      empire.lastValuation &&
      Math.abs(empire.lastValuation.sumOfPartsUsd - quantitativeValuation.sumOfPartsUsd) < 1e6
    ) {
      return empire.lastValuation;
    }
    return quantitativeValuation;
  }, [empire.lastValuation, quantitativeValuation]);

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
    mutationFn: (vars: { core: SpaceCoreConfig; acquisitions: AcquiredCompany[] }) =>
      callEvaluateAi({
        data: {
          core: vars.core,
          acquisitions: vars.acquisitions,
          totalTop100MarketCapUsd: rankingData.meta.totalTop100MarketCapUsd,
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
        report.engine === "lovable-ai"
          ? `Valuation IA atualizado: ${formatUsdCompact(report.aiMarketCapUsd)}`
          : `Valuation recalculado: ${formatUsdCompact(report.aiMarketCapUsd)}`,
      );
    },
    onError: () => {
      toast.error("Não foi possível consultar a IA agora; mantendo cálculo quantitativo.");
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
      toast.success(`${updatedCount} empresas atualizadas com valores de mercado ao vivo.`);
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

    // Automatically request fresh AI Valuation on the updated portfolio
    setTimeout(() => {
      aiMutation.mutate({ core: empire.core, acquisitions: nextAcquisitions });
    }, 50);
  };

  const handleDivest = (id: string) => {
    const target = empire.acquisitions.find((a) => a.id === id);
    if (!target) return;
    const nextAcqs = empire.acquisitions.filter((a) => a.id !== id);
    const nextQuant = computeQuantitativeValuation(
      empire.core,
      nextAcqs,
      rankingData.meta.totalTop100MarketCapUsd,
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

  const handleSaveCore = (nextCore: SpaceCoreConfig) => {
    const nextQuant = computeQuantitativeValuation(
      nextCore,
      empire.acquisitions,
      rankingData.meta.totalTop100MarketCapUsd,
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
    toast.info("Império reiniciado para a fundação da Space.");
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <SpaceLogo className="h-9 w-9 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {empire.core.groupName.toUpperCase()}
                </h1>
                <Badge
                  variant="outline"
                  className="hidden sm:inline-flex border-primary/40 bg-primary/10 font-mono text-[10px] tracking-wider text-primary"
                >
                  HOLDING GLOBAL • M&A
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Núcleo {empire.core.name} → Monopólio Corporativo Mundial
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden md:flex items-center gap-3 rounded-lg border border-border bg-card/80 px-3 py-1.5 font-mono text-xs">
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

            <Button size="sm" onClick={() => setActiveTab("acquire")} className="gap-1.5 text-xs">
              <ShoppingBag className="h-3.5 w-3.5" />
              Comprar Empresa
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
              title="Reiniciar império"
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
            aiMutation.mutate({ core: empire.core, acquisitions: empire.acquisitions })
          }
          onEditCore={() => setEditCoreOpen(true)}
          onJumpToRanking={() => setActiveTab("ranking")}
        />

        {/* Workspace Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border bg-card/85 p-1.5 sm:grid-cols-4">
            <TabsTrigger value="ranking" className="gap-1.5 py-2.5 text-xs sm:text-sm">
              <Crown className="h-4 w-4 text-gold" />
              Ranking Mundial
            </TabsTrigger>
            <TabsTrigger value="acquire" className="gap-1.5 py-2.5 text-xs sm:text-sm">
              <ShoppingBag className="h-4 w-4 text-primary" />
              Comprar Empresas
            </TabsTrigger>
            <TabsTrigger value="portfolio" className="gap-1.5 py-2.5 text-xs sm:text-sm">
              <Building2 className="h-4 w-4 text-emerald" />
              Império ({empire.acquisitions.length + 1})
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5 py-2.5 text-xs sm:text-sm">
              <Brain className="h-4 w-4 text-primary" />
              Valuation IA
            </TabsTrigger>
          </TabsList>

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
              onSelectCompanyToBuy={handleOpenAcquire}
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
                aiMutation.mutate({ core: empire.core, acquisitions: empire.acquisitions })
              }
              onPickRecommendedTarget={handlePickRecommended}
            />
          </TabsContent>
        </Tabs>

        {/* Footer attribution */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Space Group Monopoly Terminal • Dados públicos via CompaniesMarketCap, Yahoo Finance,
            Firecrawl &amp; Lovable AI
          </span>
          <span className="font-mono">
            Portfólio salvo localmente no navegador + Exportação JSON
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
        onConfirm={handleConfirmAcquisition}
      />

      <EditSpaceCoreModal
        core={empire.core}
        open={editCoreOpen}
        onOpenChange={setEditCoreOpen}
        onSave={handleSaveCore}
      />
    </div>
  );
}
