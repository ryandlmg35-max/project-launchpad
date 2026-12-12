import {
  Brain,
  Building2,
  Crown,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatPercent, formatRank, formatUsdCompact } from "@/lib/format";
import type { AIValuationReport, RankingEntry, SpaceCoreConfig } from "@/lib/types";

interface HeroTelemetryProps {
  core: SpaceCoreConfig;
  valuation: AIValuationReport;
  spaceGroupRank: number;
  companyAbove: RankingEntry | null;
  gapToNextUsd: number;
  gapToFirstUsd: number;
  acquisitionsCount: number;
  sectorsCount: number;
  countriesCount: number;
  isEvaluatingAi: boolean;
  onRunAiValuation: () => void;
  onEditCore: () => void;
  onJumpToRanking: () => void;
}

export function HeroTelemetry({
  core,
  valuation,
  spaceGroupRank,
  companyAbove,
  gapToNextUsd,
  gapToFirstUsd,
  acquisitionsCount,
  sectorsCount,
  countriesCount,
  isEvaluatingAi,
  onRunAiValuation,
  onEditCore,
  onJumpToRanking,
}: HeroTelemetryProps) {
  const progressToNext = companyAbove
    ? Math.min(
        100,
        Math.max(4, (valuation.aiMarketCapUsd / Math.max(companyAbove.marketCapUsd, 1)) * 100),
      )
    : 100;

  const isWorldNumberOne = spaceGroupRank === 1;

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {/* Card 1: AI Valuation */}
      <div className="space-glow-card relative overflow-hidden rounded-xl border border-primary/30 bg-card/90 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Valuation Oficial (IA)
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {formatUsdCompact(valuation.aiMarketCapUsd)}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={onRunAiValuation}
            disabled={isEvaluatingAi}
            className="h-8 gap-1.5 border border-primary/30 bg-primary/15 px-2.5 text-xs text-primary hover:bg-primary/25"
          >
            {isEvaluatingAi ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isEvaluatingAi ? "Avaliando..." : "Avaliar IA"}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className="border-emerald/40 bg-emerald/10 font-mono text-[11px] text-emerald"
          >
            <TrendingUp className="mr-1 h-3 w-3" />
            {formatPercent(valuation.synergyPremiumPercent, true)} sinergia
          </Badge>
          <Badge
            variant="outline"
            className="border-border bg-muted/60 font-mono text-[11px] text-muted-foreground"
          >
            <Brain className="mr-1 h-3 w-3 text-primary" />
            {valuation.engine === "gemini-ai"
              ? "Gemini IA"
              : valuation.engine === "lovable-ai"
                ? "Lovable AI"
                : "Motor Quantitativo"}
          </Badge>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span>Soma das Partes (NAV)</span>
          <span className="font-mono font-medium text-foreground tabular-nums">
            {formatUsdCompact(valuation.sumOfPartsUsd)}
          </span>
        </div>
      </div>

      {/* Card 2: Global Rank */}
      <div className="relative overflow-hidden rounded-xl border border-gold/30 bg-card/90 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold">
              Ranking Mundial Oficial
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-bold tracking-tight text-gold tabular-nums">
                {formatRank(spaceGroupRank)}
              </span>
              <span className="text-xs text-muted-foreground">no planeta</span>
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={onJumpToRanking}
            className="h-8 gap-1 px-2 text-xs text-gold hover:bg-gold/10 hover:text-gold"
          >
            <Crown className="h-3.5 w-3.5" />
            Ver posição
          </Button>
        </div>

        {isWorldNumberOne ? (
          <div className="mt-3 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs font-medium text-gold">
            Monopólio Supremo alcançado — {core.groupName} é a empresa #1 mais valiosa do mundo.
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate text-muted-foreground">
                Próximo alvo:{" "}
                <strong className="text-foreground">{companyAbove?.name ?? "—"}</strong>
              </span>
              <span className="ml-2 shrink-0 font-mono text-gold tabular-nums">
                +{formatUsdCompact(gapToNextUsd)}
              </span>
            </div>
            <Progress value={progressToNext} className="h-1.5 bg-muted" />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Distância para o #1 mundial</span>
              <span className="font-mono tabular-nums">{formatUsdCompact(gapToFirstUsd)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Card 3: Monopoly Index */}
      <div className="rounded-xl border border-border bg-card/90 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Índice de Monopólio
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
                {valuation.monopolyIndex}
              </span>
              <span className="font-mono text-sm text-muted-foreground">/ 100</span>
            </div>
          </div>
          <Badge className="border border-emerald/40 bg-emerald/15 font-mono text-xs font-bold text-emerald">
            <ShieldCheck className="mr-1 h-3.5 w-3.5" />
            {valuation.creditRating}
          </Badge>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-2.5 text-center">
          <div>
            <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {acquisitionsCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Aquisições</p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {sectorsCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Setores</p>
          </div>
          <div>
            <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {countriesCount}
            </p>
            <p className="text-[11px] text-muted-foreground">Países</p>
          </div>
        </div>
      </div>

      {/* Card 4: Space Founding Company */}
      <div className="rounded-xl border border-border bg-card/90 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Empresa-Mãe ({core.name})
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {formatUsdCompact(core.baseValuationUsd)}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={onEditCore}
            className="h-8 gap-1.5 px-2.5 text-xs"
          >
            <Pencil className="h-3.5 w-3.5" />
            Configurar
          </Button>
        </div>

        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{core.tagline}</p>

        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            {core.sector}
          </span>
          <span className="font-mono text-[11px] text-foreground tabular-nums">
            {valuation.globalDominanceSharePercent}% Top 100
          </span>
        </div>
      </div>
    </section>
  );
}
