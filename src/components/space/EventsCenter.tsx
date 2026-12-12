import { useState } from "react";
import {
  AlertTriangle,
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatPercent } from "@/lib/format";
import type { CorporateEvent } from "@/lib/types";

interface EventsCenterProps {
  events: CorporateEvent[];
  reputationScore: number;
  eventImpactPercent: number;
  autoEventsEnabled: boolean;
  onToggleAutoEvents: (enabled: boolean) => void;
  isGenerating: boolean;
  resolvingEventId: string | null;
  onGenerateEvent: () => void;
  onResolveEvent: (event: CorporateEvent, decisionText: string) => void;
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
    label: "DESAFIO ALTO",
    badgeClass: "border-gold/50 bg-gold/20 text-gold",
    borderClass: "border-gold/35",
  },
  regulatorio: {
    label: "ANTITRUSTE / REGULATÓRIO",
    badgeClass: "border-primary/50 bg-primary/20 text-primary",
    borderClass: "border-primary/40",
  },
  oportunidade: {
    label: "OPORTUNIDADE RELÂMPAGO",
    badgeClass: "border-emerald/50 bg-emerald/20 text-emerald",
    borderClass: "border-emerald/40",
  },
};

export function EventsCenter({
  events,
  reputationScore,
  eventImpactPercent,
  autoEventsEnabled,
  onToggleAutoEvents,
  isGenerating,
  resolvingEventId,
  onGenerateEvent,
  onResolveEvent,
}: EventsCenterProps) {
  const [customDecisions, setCustomDecisions] = useState<Record<string, string>>({});

  const activeEvents = events.filter((e) => e.status === "active");
  const resolvedEvents = events.filter((e) => e.status === "resolved");

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-primary/30 bg-card/90 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
            Central de Crises &amp; Eventos Aleatórios (IA)
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
            Desafios Reais na Space Group
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Eventos dinâmicos gerados pela IA com base nas suas empresas (Netflix, Marvel,
            Blumhouse, WhatsApp, Instagram, Warriors, Cowboys, Arsenal, marcas próprias). Suas
            decisões alteram o valuation e o ranking mundial ao vivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 font-mono text-xs">
            <div>
              <span className="text-muted-foreground">REPUTAÇÃO </span>
              <span className="font-bold text-foreground">{reputationScore}/100</span>
            </div>
            <span className="text-border">|</span>
            <div>
              <span className="text-muted-foreground">IMPACTO EVENTOS </span>
              <span
                className={`font-bold ${
                  eventImpactPercent >= 0 ? "text-emerald" : "text-destructive"
                }`}
              >
                {formatPercent(eventImpactPercent, true)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="auto-events-switch"
              checked={autoEventsEnabled}
              onCheckedChange={onToggleAutoEvents}
            />
            <Label
              htmlFor="auto-events-switch"
              className="cursor-pointer text-xs text-muted-foreground"
            >
              Auto-Eventos
            </Label>
          </div>

          <Button onClick={onGenerateEvent} disabled={isGenerating} className="gap-1.5 text-xs">
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            {isGenerating ? "Gerando Desafio IA..." : "Gerar Evento Aleatório"}
          </Button>
        </div>
      </div>

      {/* Active Crises / Challenges */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-gold" />
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Desafios Aguardando Decisão do CEO ({activeEvents.length})
          </h3>
        </div>

        {activeEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <Sparkles className="mx-auto h-7 w-7 text-primary/70" />
            <p className="mt-2 font-display text-base font-semibold text-foreground">
              Nenhuma crise pendente no momento
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Clique em &ldquo;Gerar Evento Aleatório&rdquo; para disparar um novo desafio real na
              Space Group.
            </p>
          </div>
        ) : (
          activeEvents.map((ev) => {
            const style = SEVERITY_STYLE[ev.severity];
            const isBusy = resolvingEventId === ev.id;
            const customVal = customDecisions[ev.id] ?? "";

            return (
              <div
                key={ev.id}
                className={`rounded-xl border ${style.borderClass} bg-card/90 p-5 space-y-4`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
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
                        Ativo: {ev.affectedAsset}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {ev.category}
                      </span>
                    </div>
                    <h4 className="font-display text-lg font-bold text-foreground">{ev.title}</h4>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-foreground/85">{ev.briefing}</p>

                {/* Strategic Option Cards */}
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
                        <div className="flex items-center justify-between gap-2">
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
                        </div>
                        <p className="mt-2 text-xs font-semibold text-foreground">{opt.label}</p>
                      </div>
                      <p className="mt-2 text-[11px] text-muted-foreground">{opt.hint}</p>
                    </button>
                  ))}
                </div>

                {/* Custom CEO Order */}
                <form
                  className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customVal.trim().length < 3 || isBusy) return;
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
                    placeholder="Ou digite SUA PRÓPRIA ordem executiva como CEO (a IA julgará o impacto real)..."
                    className="flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isBusy || customVal.trim().length < 3}
                    className="gap-1.5"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {isBusy ? "IA Processando..." : "Executar Ordem"}
                  </Button>
                </form>
              </div>
            );
          })
        )}
      </div>

      {/* Resolved News Wire */}
      {resolvedEvents.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-primary" />
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Space Market Wire — Histórico de Decisões ({resolvedEvents.length})
            </h3>
          </div>

          <div className="space-y-3">
            {resolvedEvents.map((ev) => {
              const out = ev.outcome;
              if (!out) return null;
              const positive = out.valuationDeltaPercent >= 0;

              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-border/80 bg-card/75 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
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
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {ev.affectedAsset}
                      </span>
                    </div>
                    {out.aiMeta.keySlotUsed && (
                      <span className="font-mono text-[10px] text-primary">
                        {out.aiMeta.keySlotUsed}
                      </span>
                    )}
                  </div>

                  <h4 className="font-display text-sm font-bold text-foreground">{out.headline}</h4>
                  <p className="text-xs leading-relaxed text-muted-foreground">{out.narrative}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-foreground/75">
                    <AlertTriangle className="h-3 w-3 text-gold" />
                    <span>
                      <strong>Sua decisão:</strong> {out.decisionTaken}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
