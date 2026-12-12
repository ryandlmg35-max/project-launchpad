import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPercent, formatUsdCompact } from "@/lib/format";
import type { AIValuationReport } from "@/lib/types";

interface AiValuationPanelProps {
  groupName: string;
  valuation: AIValuationReport;
  isEvaluating: boolean;
  onRecalculate: () => void;
  onPickRecommendedTarget: (nameOrSymbol: string) => void;
}

export function AiValuationPanel({
  groupName,
  valuation,
  isEvaluating,
  onRecalculate,
  onPickRecommendedTarget,
}: AiValuationPanelProps) {
  return (
    <div className="space-y-5">
      {/* Top AI Committee Header */}
      <div className="space-glow-card rounded-xl border border-primary/35 bg-card/90 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-primary/40 bg-primary/20 font-mono text-[10px] text-primary">
                <Brain className="mr-1 h-3 w-3" />
                COMITÊ DE VALUATION IA • {valuation.modelLabel}
              </Badge>
              <Badge
                variant="outline"
                className="border-emerald/40 bg-emerald/10 font-mono text-[10px] text-emerald"
              >
                Rating {valuation.creditRating}
              </Badge>
              <Badge
                variant="outline"
                className="border-gold/40 bg-gold/10 font-mono text-[10px] text-gold"
              >
                Monopólio {valuation.monopolyIndex}/100
              </Badge>
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Valor de Mercado Estabelecido para a {groupName}:{" "}
              <span className="font-mono text-primary">
                {formatUsdCompact(valuation.aiMarketCapUsd)}
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-foreground/85">
              {valuation.executiveSummary ||
                "Sem textos pré-programados — clique em 'Recalcular Valuation IA' (ou conecte suas chaves Gemini) para a IA analisar ao vivo todo o portfólio da Space Group e estabelecer sinergias, riscos e alvos sob medida."}
            </p>
            {valuation.fallbackReason && (
              <p className="text-xs text-gold/90">Status IA: {valuation.fallbackReason}</p>
            )}
          </div>

          <Button onClick={onRecalculate} disabled={isEvaluating} className="shrink-0 gap-2">
            {isEvaluating ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isEvaluating ? "Consultando IA..." : "Recalcular Valuation IA"}
          </Button>
        </div>

        {/* Math Breakdown Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border/70 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Base Space (Mãe)
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
              {formatUsdCompact(valuation.spaceCoreValueUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Participações (NAV)
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
              {formatUsdCompact(valuation.acquiredStakesValueUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Eventos do Mundo
            </p>
            <p
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                valuation.eventImpactPercent >= 0 ? "text-emerald" : "text-destructive"
              }`}
            >
              {formatPercent(valuation.eventImpactPercent, true)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Sinergia IA ({formatPercent(valuation.synergyPremiumPercent, true)})
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-gold tabular-nums">
              {valuation.synergyPremiumUsd >= 0 ? "+" : ""}
              {formatUsdCompact(valuation.synergyPremiumUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-primary/40 bg-primary/15 p-3">
            <p className="font-mono text-[10px] uppercase text-primary">Market Cap Consolidado</p>
            <p className="mt-1 font-mono text-lg font-bold text-primary tabular-nums">
              {formatUsdCompact(valuation.aiMarketCapUsd)}
            </p>
          </div>
        </div>
      </div>

      {/* Synergies & Risks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Synergy Drivers */}
        <div className="rounded-xl border border-border bg-card/85 p-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald" />
            <h3 className="font-display text-base font-bold text-foreground">
              Sinergias Identificadas pela IA
            </h3>
          </div>
          {valuation.synergyDrivers.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Aguardando leitura ao vivo da IA para mapear sinergias reais entre as empresas do seu
              portfólio.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {valuation.synergyDrivers.map((driver, idx) => (
                <li
                  key={`${driver.title}-${idx}`}
                  className="rounded-lg border border-border/70 bg-background/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{driver.title}</span>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-emerald/40 bg-emerald/10 font-mono text-[11px] text-emerald"
                    >
                      +{driver.impactPercent.toFixed(1)}%
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{driver.explanation}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {driver.companies.map((c) => (
                      <span
                        key={c}
                        className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] text-foreground/90"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Risks + Next M&A Targets */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card/85 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-gold" />
              <h3 className="font-display text-base font-bold text-foreground">
                Riscos Auditados pela IA
              </h3>
            </div>
            <ul className="mt-3 space-y-2.5">
              {valuation.riskFactors.length === 0 ? (
                <li className="text-xs text-muted-foreground">
                  Sem riscos pré-escritos — rode o Valuation IA para a IA auditar seus riscos reais
                  atuais.
                </li>
              ) : (
                valuation.riskFactors.map((risk, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                    <span>{risk}</span>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-primary/25 bg-card/85 p-5">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              <h3 className="font-display text-base font-bold text-foreground">
                Alvos Estratégicos Sugeridos pela IA
              </h3>
            </div>
            <div className="mt-3 space-y-2.5">
              {valuation.recommendedTargets.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Sem alvos pré-programados — a IA selecionará alvos reais de M&amp;A sob medida
                  para o seu momento atual ao rodar o Valuation IA.
                </p>
              ) : (
                valuation.recommendedTargets.map((target) => (
                  <div
                    key={target.symbol}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-border/70 bg-background/50 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{target.name}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-primary">
                          {target.symbol}
                        </span>
                        <span className="font-mono text-[10px] text-emerald">
                          {target.expectedSynergy}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{target.rationale}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onPickRecommendedTarget(target.symbol || target.name)}
                      className="shrink-0 text-xs"
                    >
                      Avaliar &amp; Comprar
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
