import { useState, type ComponentType } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  Coffee,
  Cpu,
  Crown,
  Film,
  Gamepad2,
  Globe2,
  Landmark,
  Layers,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Shirt,
  Trash2,
  Trophy,
  UserCheck,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { DivisionId, SpaceDivisionSummary } from "@/lib/divisions";
import { formatUsdCompact, translateCountry } from "@/lib/format";
import type { GlobalCompany } from "@/lib/types";

interface DivisionsPanelProps {
  groupName: string;
  divisions: SpaceDivisionSummary[];
  onEditDivision: (division: SpaceDivisionSummary) => void;
  onIncreaseStake: (company: GlobalCompany) => void;
  onDivest: (companyId: string) => void;
  onGoToAcquire: () => void;
  onViewHq: (title: string, address: string) => void;
}

const DIVISION_ICONS: Record<DivisionId, ComponentType<{ className?: string }>> = {
  esports: Gamepad2,
  sports: Trophy,
  entertainment: Film,
  "digital-social": MessageCircle,
  fashion: Shirt,
  "food-beverage": Coffee,
  "tech-ai": Cpu,
  finance: Landmark,
  "energy-mobility": Zap,
  "global-commerce": Globe2,
};

export function DivisionsPanel({
  groupName,
  divisions,
  onEditDivision,
  onIncreaseStake,
  onDivest,
  onGoToAcquire,
  onViewHq,
}: DivisionsPanelProps) {
  const [selectedId, setSelectedId] = useState<string>("all");

  const visibleDivisions =
    selectedId === "all" ? divisions : divisions.filter((d) => d.id === selectedId);

  const topDivision = divisions[0];
  const totalDivisionsNav = divisions.reduce((sum, d) => sum + d.totalMarketCapUsd, 0);
  const totalAssets = divisions.reduce((sum, d) => sum + d.assets.length, 0);

  const chartData = divisions.map((d) => ({
    name: d.shortName,
    value: d.totalMarketCapUsd,
    color: d.accentColor,
  }));

  return (
    <div className="space-y-6">
      {/* Top Executive Overview + Comparison Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-primary/30 bg-card/90 p-5 lg:col-span-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Arquitetura Corporativa • {groupName}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
              Painel de Divisões Separadas
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Cada vertical do império opera com sede própria, CEO dedicado e valuation consolidado.
              Novas empresas adquiridas no Terminal M&amp;A são alocadas automaticamente na divisão
              correspondente.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-border/60 pt-4">
            <div className="rounded-lg border border-border/70 bg-background/60 p-2.5">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Divisões</p>
              <p className="mt-0.5 font-mono text-xl font-bold text-foreground tabular-nums">
                {divisions.length}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-background/60 p-2.5">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Empresas</p>
              <p className="mt-0.5 font-mono text-xl font-bold text-primary tabular-nums">
                {totalAssets}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-background/60 p-2.5">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Soma NAV</p>
              <p className="mt-0.5 font-mono text-base font-bold text-emerald tabular-nums">
                {formatUsdCompact(totalDivisionsNav)}
              </p>
            </div>
          </div>

          {topDivision && (
            <div className="mt-3 flex items-center justify-between rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-gold">
                <Crown className="h-3.5 w-3.5" />
                Maior divisão: <strong>{topDivision.name}</strong>
              </span>
              <span className="font-mono font-bold text-gold tabular-nums">
                {formatUsdCompact(topDivision.totalMarketCapUsd)}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card/90 p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Comparativo de Market Cap por Vertical
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
                Valor de Mercado de Cada Divisão da {groupName}
              </h3>
            </div>
            <Button size="sm" onClick={onGoToAcquire} className="gap-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Expandir Divisões
            </Button>
          </div>

          <div className="mt-3 h-[215px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="oklch(0.27 0.024 256 / 45%)"
                />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => formatUsdCompact(v)}
                  tick={{ fill: "oklch(0.68 0.025 250)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={118}
                  tick={{ fill: "oklch(0.92 0.01 245)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val: number) => [formatUsdCompact(val), "Market Cap da Divisão"]}
                  contentStyle={{
                    backgroundColor: "oklch(0.16 0.022 258)",
                    border: "1px solid oklch(0.27 0.024 256)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={24}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Division Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedId("all")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
            selectedId === "all"
              ? "border-primary bg-primary/20 text-primary"
              : "border-border bg-card/80 text-muted-foreground hover:text-foreground"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Todas as Divisões ({divisions.length})
        </button>

        {divisions.map((div) => {
          const Icon = DIVISION_ICONS[div.id];
          const active = selectedId === div.id;
          return (
            <button
              key={div.id}
              type="button"
              onClick={() => setSelectedId(div.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition-colors ${
                active
                  ? "border-primary bg-primary/20 font-semibold text-primary"
                  : "border-border bg-card/80 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {div.shortName}
              <span className="font-mono text-[10px] opacity-80">({div.assets.length})</span>
            </button>
          );
        })}
      </div>

      {/* Separate Division Cards Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {visibleDivisions.map((div) => {
          const Icon = DIVISION_ICONS[div.id];
          const ceoUnset = div.ceoName.startsWith("A definir");

          return (
            <section
              key={div.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card/90 shadow-sm transition-colors hover:border-primary/40"
              style={{ borderTopWidth: "3px", borderTopColor: div.accentColor }}
            >
              <div>
                {/* Division Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: `color-mix(in oklch, ${div.accentColor} 16%, transparent)`,
                        borderColor: `color-mix(in oklch, ${div.accentColor} 42%, transparent)`,
                        color: div.accentColor,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-foreground">
                          {div.name}
                        </h3>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px] text-muted-foreground"
                        >
                          {div.assets.length} {div.assets.length === 1 ? "empresa" : "empresas"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {div.description}
                      </p>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditDivision(div)}
                    className="h-8 shrink-0 gap-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar CEO / Sede
                  </Button>
                </div>

                {/* Valuation + CEO + HQ Telemetry Row */}
                <div className="grid grid-cols-1 gap-3 border-b border-border/60 bg-background/40 p-4 sm:grid-cols-3">
                  {/* Market Cap */}
                  <div className="rounded-lg border border-border/70 bg-card/80 p-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Market Cap da Divisão
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                      {formatUsdCompact(div.totalMarketCapUsd)}
                    </p>
                    <div className="mt-1.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Peso no Império</span>
                        <span className="font-mono font-semibold text-primary">
                          {div.shareOfEmpirePercent}%
                        </span>
                      </div>
                      <Progress
                        value={Math.min(100, Math.max(2, div.shareOfEmpirePercent))}
                        className="h-1"
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[10px] text-emerald">
                      c/ Sinergia IA: {formatUsdCompact(div.estimatedSynergyValueUsd)}
                    </p>
                  </div>

                  {/* Division CEO */}
                  <button
                    type="button"
                    onClick={() => onEditDivision(div)}
                    className="rounded-lg border border-border/70 bg-card/80 p-3 text-left transition-colors hover:border-primary/40"
                  >
                    <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      <UserCheck className="h-3 w-3 text-primary" />
                      CEO da Divisão
                    </p>
                    <p
                      className={`mt-1.5 text-sm font-bold ${
                        ceoUnset ? "text-gold" : "text-foreground"
                      }`}
                    >
                      {div.ceoName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{div.ceoTitle}</p>
                  </button>

                  {/* Division HQ */}
                  <button
                    type="button"
                    onClick={() => onViewHq(`Sede — ${div.name}`, div.headquarters)}
                    className="rounded-lg border border-border/70 bg-card/80 p-3 text-left transition-colors hover:border-primary/40"
                  >
                    <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      <MapPin className="h-3 w-3 text-emerald" />
                      Sede da Divisão
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-foreground">
                      {div.headquarters}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Clique para ver no mapa
                    </p>
                  </button>
                </div>

                {/* Companies Inside This Division */}
                <div className="p-4">
                  <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5 text-primary" />
                    Empresas &amp; Marcas da Divisão ({div.assets.length})
                  </p>

                  {div.assets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Nenhuma empresa nesta divisão ainda.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/50 rounded-lg border border-border/70 bg-background/40">
                      {div.assets.map((asset) => (
                        <li
                          key={asset.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-foreground">{asset.name}</span>
                              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-primary">
                                {asset.symbol}
                              </span>
                              {asset.isCore && (
                                <Badge className="border-gold/40 bg-gold/20 font-mono text-[9px] text-gold">
                                  NÚCLEO FUNDADOR
                                </Badge>
                              )}
                              {asset.isProprietaryBrand && (
                                <Badge
                                  variant="outline"
                                  className="border-gold/40 bg-gold/10 font-mono text-[9px] text-gold"
                                >
                                  MARCA PRÓPRIA
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {translateCountry(asset.country)} • Controle {asset.ownershipPercent}%
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className="font-mono text-sm font-bold text-foreground tabular-nums">
                                {formatUsdCompact(asset.stakeValueUsd)}
                              </p>
                              {asset.ownershipPercent < 100 && (
                                <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                                  Total: {formatUsdCompact(asset.marketCapUsd)}
                                </p>
                              )}
                            </div>

                            {!asset.isCore && asset.originalCompany && (
                              <div className="flex items-center gap-1">
                                {asset.ownershipPercent < 100 && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[10px]"
                                    onClick={() => {
                                      const orig = asset.originalCompany;
                                      if (!orig) return;
                                      onIncreaseStake({
                                        id: orig.id,
                                        rank: orig.originalGlobalRank,
                                        name: orig.name,
                                        symbol: orig.symbol,
                                        marketCapUsd: orig.marketCapUsd,
                                        priceUsd: orig.priceUsd,
                                        country: orig.country,
                                        sector: orig.sector,
                                        isPrivate: orig.isPrivate,
                                        source: orig.source,
                                        sourceUrl: orig.sourceUrl,
                                      });
                                    }}
                                  >
                                    +%
                                  </Button>
                                )}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                                  onClick={() => onDivest(asset.id)}
                                  title="Vender participação"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
