import { useState } from "react";
import {
  Activity,
  Bot,
  Flame,
  Loader2,
  Newspaper,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPercent, formatUsdCompact } from "@/lib/format";
import type { CorporateEvent } from "@/lib/types";

export type WorldClockSpeed = "paused" | "normal" | "fast";

interface EventsCenterProps {
  events: CorporateEvent[];
  reputationScore: number;
  eventImpactPercent: number;
  clockSpeed: WorldClockSpeed;
  secondsToNextPulse: number | null;
  aiAvailable: boolean;
  onChangeClockSpeed: (speed: WorldClockSpeed) => void;
  isPulsing: boolean;
  resolvingEventId: string | null;
  onManualPulse: () => void;
  onResolveEvent: (event: CorporateEvent, decisionText: string) => void;
  onOpenKeysModal: () => void;
}

const SEVERITY_STYLE: Record<
  CorporateEvent["severity"],
  { label: string; badgeClass: string; borderClass: string }
> = {
  critico: {
    label: "CRISE CRÍTICA",
    badgeClass: "border-destructive/50 bg-destructive/20 text-destructive",
    borderClass: "border-destructive/40",
  },
  alto: {
    label: "ALTO IMPACTO",
    badgeClass: "border-gold/50 bg-gold/20 text-gold",
    borderClass: "border-gold/35",
  },
  regulatorio: {
    label: "REGULATÓRIO / ANTITRUSTE",
    badgeClass: "border-primary/50 bg-primary/20 text-primary",
    borderClass: "border-primary/40",
  },
  oportunidade: {
    label: "OPORTUNIDADE DE MERCADO",
    badgeClass: "border-emerald/50 bg-emerald/20 text-emerald",
    borderClass: "border-emerald/40",
  },
};

export function EventsCenter({
  events,
  reputationScore,
  eventImpactPercent,
  clockSpeed,
  secondsToNextPulse,
  aiAvailable,
  onChangeClockSpeed,
  isPulsing,
  resolvingEventId,
  onManualPulse,
  onResolveEvent,
  onOpenKeysModal,
}: EventsCenterProps) {
  const [customDecisions, setCustomDecisions] = useState<Record<string, string>>({});

  const activeChallenges = events.filter((e) => e.status === "active");
  const liveFeed = events.filter((e) => e.status === "resolved");

  return (
    <div className="space-y-6">
      {/* Autonomous World Clock Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-primary/30 bg-card/90 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Motor Vivo do Mundo • 100% IA Autônoma
            </p>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] ${
                aiAvailable && clockSpeed !== "paused"
                  ? "border-emerald/50 bg-emerald/15 text-emerald"
                  : "border-gold/40 bg-gold/10 text-gold"
              }`}
            >
              <Activity className="mr-1 h-3 w-3" />
              {!aiAvailable
                ? "Aguardando Chave IA"
                : clockSpeed === "paused"
                  ? "Relógio Pausado"
                  : isPulsing
                    ? "IA Analisando o Mundo..."
                    : secondsToNextPulse !== null
                      ? `Próximo pulso em ~${secondsToNextPulse}s`
                      : "Ativo"}
            </Badge>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
            Mundo Vivo &amp; Acontecimentos Dinâmicos
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Nada aqui é pré-programado: a IA observa suas empresas, divisões, CEOs, posição mundial
            e suas conversas com Axion e Sofia para disparar acontecimentos orgânicos sozinha — sem
            você precisar clicar ou aprovar nada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 font-mono text-xs">
            <div>
              <span className="text-muted-foreground">REPUTAÇÃO </span>
              <span className="font-bold text-foreground">{reputationScore}/100</span>
            </div>
            <span className="text-border">|</span>
            <div>
              <span className="text-muted-foreground">MERCADO </span>
              <span
                className={`font-bold ${
                  eventImpactPercent >= 0 ? "text-emerald" : "text-destructive"
                }`}
              >
                {formatPercent(eventImpactPercent, true)}
              </span>
            </div>
          </div>

          <Select
            value={clockSpeed}
            onValueChange={(v) => onChangeClockSpeed(v as WorldClockSpeed)}
          >
            <SelectTrigger className="h-9 w-[155px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Ritmo Normal (~55s)</SelectItem>
              <SelectItem value="fast">Ritmo Rápido (~25s)</SelectItem>
              <SelectItem value="paused">Pausar Relógio</SelectItem>
            </SelectContent>
          </Select>

          <Button onClick={onManualPulse} disabled={isPulsing} className="gap-1.5 text-xs">
            {isPulsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            {isPulsing ? "IA Gerando..." : "Pulso Agora"}
          </Button>
        </div>
      </div>

      {!aiAvailable && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-gold/40 bg-gold/10 p-4 sm:flex-row sm:items-center">
          <p className="text-xs text-gold">
            Conecte suas chaves Gemini para o Motor Vivo começar a gerar eventos, notícias e reações
            espontâneas 100% por IA.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={onOpenKeysModal}
            className="shrink-0 text-xs"
          >
            Configurar Chaves IA
          </Button>
        </div>
      )}

      {/* Optional Executive Challenges (CEO can answer freely OR delegate automatically) */}
      {activeChallenges.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-gold" />
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Situações Abertas para Intervenção Opcional do CEO ({activeChallenges.length})
            </h3>
          </div>

          {activeChallenges.map((ev) => {
            const style = SEVERITY_STYLE[ev.severity];
            const isBusy = resolvingEventId === ev.id;
            const customVal = customDecisions[ev.id] ?? "";

            return (
              <div
                key={ev.id}
                className={`rounded-xl border ${style.borderClass} bg-card/90 p-5 space-y-4`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`font-mono text-[10px] ${style.badgeClass}`}
                      >
                        <ShieldAlert className="mr-1 h-3 w-3" />
                        {style.label}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[10px] text-foreground">
                        {ev.affectedAsset}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {ev.category}
                      </span>
                    </div>
                    <h4 className="font-display text-lg font-bold text-foreground">{ev.title}</h4>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() =>
                      onResolveEvent(
                        ev,
                        "Delegado automaticamente à liderança da divisão afetada e ao Axion para conduzir sem intervenção direta do CEO.",
                      )
                    }
                    className="shrink-0 gap-1.5 text-xs"
                  >
                    <Bot className="h-3.5 w-3.5 text-primary" />
                    Delegar à Diretoria
                  </Button>
                </div>

                <p className="text-sm leading-relaxed text-foreground/85">{ev.briefing}</p>

                {ev.options.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {ev.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => onResolveEvent(ev, opt.label)}
                        className="flex flex-col justify-between rounded-lg border border-border bg-background/60 p-3.5 text-left transition-all hover:border-primary/50 hover:bg-primary/10 disabled:opacity-50"
                      >
                        <div>
                          <Badge
                            variant="outline"
                            className={`font-mono text-[10px] uppercase ${
                              opt.riskLevel === "alto"
                                ? "border-destructive/40 text-destructive"
                                : opt.riskLevel === "medio"
                                  ? "border-gold/40 text-gold"
                                  : "border-emerald/40 text-emerald"
                            }`}
                          >
                            Risco {opt.riskLevel}
                          </Badge>
                          <p className="mt-2 text-xs font-semibold text-foreground">{opt.label}</p>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">{opt.hint}</p>
                      </button>
                    ))}
                  </div>
                )}

                <form
                  className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customVal.trim().length < 2 || isBusy) return;
                    onResolveEvent(ev, customVal.trim());
                    setCustomDecisions((prev) => ({ ...prev, [ev.id]: "" }));
                  }}
                >
                  <Input
                    value={customVal}
                    onChange={(e) =>
                      setCustomDecisions((prev) => ({ ...prev, [ev.id]: e.target.value }))
                    }
                    disabled={isBusy}
                    placeholder="Escreva qualquer ordem livre sua como CEO (a IA analisa e executa as consequências reais)..."
                    className="flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isBusy || customVal.trim().length < 2}
                    className="gap-1.5"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {isBusy ? "Processando..." : "Executar"}
                  </Button>
                </form>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Autonomous Market Wire */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Newspaper className="h-4 w-4 text-primary" />
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Space Market Wire — Acontecimentos Ao Vivo ({liveFeed.length})
          </h3>
        </div>

        {liveFeed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-primary/70" />
            <p className="mt-2 font-display text-base font-semibold text-foreground">
              {isPulsing
                ? "A IA está analisando o cenário global da Space Group..."
                : "Aguardando o próximo pulso autônomo do mundo"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Os acontecimentos surgem automaticamente em tempo real sem nenhum roteiro
              pré-programado.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {liveFeed.map((ev) => {
              const out = ev.outcome;
              if (!out) return null;
              const positive = out.valuationDeltaPercent >= 0;

              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-border/80 bg-card/80 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`font-mono text-[10px] ${
                          ev.mode === "autonomous"
                            ? "border-primary/40 bg-primary/15 text-primary"
                            : "border-gold/40 bg-gold/10 text-gold"
                        }`}
                      >
                        {ev.mode === "autonomous" ? "AUTÔNOMO" : "DECISÃO CEO"}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`font-mono text-[11px] ${
                          positive
                            ? "border-emerald/40 bg-emerald/15 text-emerald"
                            : "border-destructive/40 bg-destructive/15 text-destructive"
                        }`}
                      >
                        {positive ? (
                          <TrendingUp className="mr-1 h-3 w-3" />
                        ) : (
                          <TrendingDown className="mr-1 h-3 w-3" />
                        )}
                        Valuation {formatPercent(out.valuationDeltaPercent, true)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px] text-muted-foreground"
                      >
                        Reputação {out.reputationDelta >= 0 ? "+" : ""}
                        {out.reputationDelta}
                      </Badge>
                      {typeof out.cashDeltaUsd === "number" && out.cashDeltaUsd !== 0 && (
                        <Badge
                          variant="outline"
                          className={`font-mono text-[10px] ${
                            out.cashDeltaUsd > 0
                              ? "border-emerald/40 bg-emerald/15 text-emerald"
                              : "border-destructive/40 bg-destructive/15 text-destructive"
                          }`}
                        >
                          Caixa {out.cashDeltaUsd > 0 ? "+" : ""}
                          {formatUsdCompact(out.cashDeltaUsd)}
                        </Badge>
                      )}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {ev.affectedAsset}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {new Date(out.resolvedAt).toLocaleTimeString("pt-BR")}
                      {out.aiMeta.keySlotUsed ? ` • ${out.aiMeta.keySlotUsed}` : ""}
                    </span>
                  </div>

                  <h4 className="font-display text-sm font-bold text-foreground">{out.headline}</h4>
                  <p className="text-xs leading-relaxed text-muted-foreground">{out.narrative}</p>
                  {ev.mode !== "autonomous" && (
                    <p className="text-[11px] text-foreground/75">
                      <strong>Ação executada:</strong> {out.decisionTaken}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
