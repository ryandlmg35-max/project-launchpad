import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Building2, Crown, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRank, formatUsdCompact, translateCountry } from "@/lib/format";
import type {
  AIValuationReport,
  AcquiredCompany,
  GlobalCompany,
  SpaceCoreConfig,
  ValuationHistoryPoint,
} from "@/lib/types";

interface EmpirePortfolioProps {
  core: SpaceCoreConfig;
  acquisitions: AcquiredCompany[];
  valuation: AIValuationReport;
  history: ValuationHistoryPoint[];
  onRefreshQuotes: () => void;
  isRefreshingQuotes: boolean;
  onIncreaseStake: (company: GlobalCompany) => void;
  onDivest: (id: string) => void;
  onGoToTerminal: () => void;
}

const CHART_COLORS = [
  "oklch(0.76 0.155 196)",
  "oklch(0.74 0.175 156)",
  "oklch(0.83 0.155 84)",
  "oklch(0.68 0.185 292)",
  "oklch(0.71 0.19 32)",
  "oklch(0.70 0.14 235)",
];

export function EmpirePortfolio({
  core,
  acquisitions,
  valuation,
  history,
  onRefreshQuotes,
  isRefreshingQuotes,
  onIncreaseStake,
  onDivest,
  onGoToTerminal,
}: EmpirePortfolioProps) {
  const sectorData = useMemo(() => {
    const map = new Map<string, number>();
    map.set(core.sector, (map.get(core.sector) ?? 0) + core.baseValuationUsd);
    for (const a of acquisitions) {
      const stakeVal = a.marketCapUsd * (a.ownershipPercent / 100);
      map.set(a.sector, (map.get(a.sector) ?? 0) + stakeVal);
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [core, acquisitions]);

  const sortedAcquisitions = useMemo(
    () =>
      [...acquisitions].sort(
        (a, b) =>
          b.marketCapUsd * (b.ownershipPercent / 100) - a.marketCapUsd * (a.ownershipPercent / 100),
      ),
    [acquisitions],
  );

  return (
    <div className="space-y-6">
      {/* Holding Structure Header */}
      <div className="rounded-xl border border-primary/30 bg-card/90 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Estrutura do Conglomerado
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
              {core.groupName}{" "}
              <span className="text-muted-foreground font-normal">/ Organograma Global</span>
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Núcleo fundador <strong className="text-foreground">{core.name}</strong> +{" "}
              <strong className="text-foreground">{acquisitions.length}</strong>{" "}
              {acquisitions.length === 1 ? "empresa adquirida" : "empresas adquiridas"} consolidando{" "}
              <strong className="text-primary">{formatUsdCompact(valuation.aiMarketCapUsd)}</strong>
              .
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {acquisitions.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefreshQuotes}
                disabled={isRefreshingQuotes}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingQuotes ? "animate-spin" : ""}`} />
                Atualizar Cotações Live
              </Button>
            )}
            <Button size="sm" onClick={onGoToTerminal} className="gap-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Comprar Nova Empresa
            </Button>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Sector Allocation Pie */}
        <div className="rounded-xl border border-border bg-card/85 p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Distribuição de Capital por Setor
          </p>
          <h3 className="mt-1 font-display text-base font-semibold text-foreground">
            Domínio Setorial do Império
          </h3>
          <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sectorData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {sectorData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        stroke="none"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatUsdCompact(val)}
                    contentStyle={{
                      backgroundColor: "oklch(0.16 0.022 258)",
                      border: "1px solid oklch(0.27 0.024 256)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-xs">
              {sectorData.slice(0, 6).map((item, idx) => {
                const total = Math.max(1, valuation.sumOfPartsUsd);
                const share = (item.value / total) * 100;
                return (
                  <li key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate text-foreground/90">{item.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                      {share.toFixed(1)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Valuation Evolution Area Chart */}
        <div className="rounded-xl border border-border bg-card/85 p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Trajetória de Expansão M&A
          </p>
          <h3 className="mt-1 font-display text-base font-semibold text-foreground">
            Evolução do Valuation Consolidado (IA vs NAV)
          </h3>
          <div className="mt-4 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="spaceMcapGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="oklch(0.76 0.155 196)" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="oklch(0.76 0.155 196)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.27 0.024 256 / 50%)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "oklch(0.68 0.025 250)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatUsdCompact(v)}
                  tick={{ fill: "oklch(0.68 0.025 250)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  formatter={(val: number, name: string) => [
                    formatUsdCompact(val),
                    name === "marketCapUsd" ? "Valuation IA" : "Soma das Partes (NAV)",
                  ]}
                  contentStyle={{
                    backgroundColor: "oklch(0.16 0.022 258)",
                    border: "1px solid oklch(0.27 0.024 256)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="marketCapUsd"
                  stroke="oklch(0.76 0.155 196)"
                  strokeWidth={2}
                  fill="url(#spaceMcapGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="sumOfPartsUsd"
                  stroke="oklch(0.83 0.155 84)"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Subsidiaries List */}
      <div className="space-y-3">
        <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Ativos sob Controle da {core.groupName} ({acquisitions.length + 1})
        </h3>

        {/* Founding Core Card */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-gold/35 bg-gold/5 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gold/40 bg-gold/15 text-gold">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base font-bold text-foreground">
                  {core.name}
                </span>
                <Badge className="border-gold/50 bg-gold/20 font-mono text-[10px] text-gold">
                  EMPRESA-MÃE • ESPORTS • 100%
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {core.sector} • Sede: {translateCountry(core.headquarters)}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {["Free Fire", "LoL", "CS", "Dota 2", "Rainbow Six"].map((game) => (
                  <span
                    key={game}
                    className="rounded border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-medium text-primary"
                  >
                    {game}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Valor Base Standalone
            </p>
            <p className="font-mono text-lg font-bold text-gold tabular-nums">
              {formatUsdCompact(core.baseValuationUsd)}
            </p>
          </div>
        </div>

        {/* Acquired Subsidiaries */}
        {sortedAcquisitions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <Building2 className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <h4 className="mt-3 font-display text-base font-semibold text-foreground">
              Nenhuma empresa adquirida ainda
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              A {core.name} está pronta para iniciar o monopólio global. Vá ao Terminal M&A ou
              clique em &ldquo;Comprar&rdquo; diretamente no Ranking Mundial.
            </p>
            <Button onClick={onGoToTerminal} className="mt-4 gap-1.5" size="sm">
              <Plus className="h-4 w-4" />
              Abrir Terminal M&A Global
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sortedAcquisitions.map((item) => {
              const stakeValue = item.marketCapUsd * (item.ownershipPercent / 100);
              const tierLabel =
                item.ownershipPercent >= 100
                  ? "MONOPÓLIO 100%"
                  : item.ownershipPercent >= 51
                    ? `CONTROLE ${item.ownershipPercent}%`
                    : `PARTICIPAÇÃO ${item.ownershipPercent}%`;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card/90 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-display text-base font-bold text-foreground">
                          {item.name}
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-primary">
                          {item.symbol}
                        </span>
                        {item.isProprietaryBrand && (
                          <Badge
                            variant="outline"
                            className="border-gold/40 bg-gold/10 font-mono text-[10px] text-gold"
                          >
                            MARCA PRÓPRIA
                          </Badge>
                        )}
                        {item.category === "sports" && (
                          <Badge
                            variant="outline"
                            className="border-primary/40 bg-primary/10 font-mono text-[10px] text-primary"
                          >
                            ESPORTES
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.sector} • {translateCountry(item.country)}
                        {item.originalGlobalRank
                          ? ` • Rank ${formatRank(item.originalGlobalRank)}`
                          : ""}
                      </p>
                      {item.notes && (
                        <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground/80">
                          {item.notes}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={`shrink-0 font-mono text-[10px] ${
                        item.ownershipPercent >= 100
                          ? "border-emerald/50 bg-emerald/15 text-emerald"
                          : item.ownershipPercent >= 51
                            ? "border-primary/50 bg-primary/15 text-primary"
                            : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {tierLabel}
                    </Badge>
                  </div>

                  <div className="flex items-end justify-between border-t border-border/60 pt-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-muted-foreground">
                        Fatia da Space Group
                      </p>
                      <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                        {formatUsdCompact(stakeValue)}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Market Cap Total: {formatUsdCompact(item.marketCapUsd)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.ownershipPercent < 100 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            onIncreaseStake({
                              id: item.id,
                              rank: item.originalGlobalRank,
                              name: item.name,
                              symbol: item.symbol,
                              marketCapUsd: item.marketCapUsd,
                              priceUsd: item.priceUsd,
                              country: item.country,
                              sector: item.sector,
                              isPrivate: item.isPrivate,
                              source: item.source,
                              sourceUrl: item.sourceUrl,
                            })
                          }
                          className="h-8 px-2.5 text-xs"
                        >
                          +Comprar %
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDivest(item.id)}
                        className="h-8 px-2 text-xs text-destructive hover:bg-destructive/15 hover:text-destructive"
                        title="Vender participação"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
