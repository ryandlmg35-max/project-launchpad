import {
  BookOpen,
  Bot,
  FileCheck2,
  Heart,
  Pin,
  Repeat,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatSimDate } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import { moodLabel, WORLD_FACT_LABELS } from "@/lib/primitives";
import type {
  ActiveDirective,
  RecurringCashflow,
  RelationshipMeters,
  WorldFact,
} from "@/lib/types";

interface DecreesMemorySectionProps {
  directives: ActiveDirective[];
  recurringFlows: RecurringCashflow[];
  worldFacts: WorldFact[];
  relationships: RelationshipMeters;
  onRevokeDirective: (id: string) => void;
  onCancelFlow: (id: string) => void;
  onTogglePinFact: (id: string) => void;
  onRemoveFact: (id: string) => void;
}

export function DecreesMemorySection({
  directives,
  recurringFlows,
  worldFacts,
  relationships,
  onRevokeDirective,
  onCancelFlow,
  onTogglePinFact,
  onRemoveFact,
}: DecreesMemorySectionProps) {
  const activeDirectives = directives.filter((d) => d.active);
  const inactiveDirectives = directives.filter((d) => !d.active);
  const activeFlows = recurringFlows.filter((f) => f.active);
  const netMonthlyGroup = activeFlows
    .filter((f) => f.account === "group")
    .reduce((sum, f) => sum + f.monthlyAmountUsd, 0);

  const sortedFacts = [...worldFacts].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="space-y-5">
      {/* Relationships Bar */}
      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-rose-300">
              <Heart className="h-3.5 w-3.5" /> Sofia (Esposa & Co-CEO)
            </span>
            <span className="font-mono font-bold text-foreground">
              {relationships.sofiaMood}/100
            </span>
          </div>
          <Progress value={relationships.sofiaMood} className="mt-2 h-1.5" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Clima atual:{" "}
            <span className="text-foreground">{moodLabel(relationships.sofiaMood)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-gold/35 bg-gold/10 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-gold">
              <ShieldAlert className="h-3.5 w-3.5" /> Axion (Braço Direito)
            </span>
            <span className="font-mono font-bold text-foreground">
              {relationships.axionLoyalty}/100
            </span>
          </div>
          <Progress value={relationships.axionLoyalty} className="mt-2 h-1.5" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Lealdade:{" "}
            <span className="text-foreground">{moodLabel(relationships.axionLoyalty)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-primary/35 bg-primary/10 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-primary">
              <Bot className="h-3.5 w-3.5" /> Conselho & Mercado
            </span>
            <span className="font-mono font-bold text-foreground">
              {relationships.boardConfidence}/100
            </span>
          </div>
          <Progress value={relationships.boardConfidence} className="mt-2 h-1.5" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Confiança:{" "}
            <span className="text-foreground">{moodLabel(relationships.boardConfidence)}</span>
          </p>
        </div>
      </section>

      {/* Active Directives */}
      <section className="rounded-xl border border-border bg-card/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
              <FileCheck2 className="h-3.5 w-3.5" /> Diretrizes & Políticas Ativas (
              {activeDirectives.length})
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Qualquer ordem livre dada no chat (ex.: aumentar salários, cortar custos, política de
              bônus) entra aqui e modifica automaticamente o fechamento mensal.
            </p>
          </div>
        </div>

        {activeDirectives.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Nenhuma diretriz decretada ainda. Peça pro Axion, Sofia ou Conselho mudar salários,
            políticas ou metas de qualquer divisão.
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border/50">
            {activeDirectives.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-foreground">
                      {d.title}
                    </span>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {d.scope === "all" ? "Toda Space Group" : d.scope}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="font-mono text-[10px] text-muted-foreground"
                    >
                      {d.remainingMonths !== null ? `${d.remainingMonths} mês(es)` : "Permanente"}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{d.description}</p>
                  <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                    {d.payrollModifierPercent !== 0 && (
                      <span className={d.payrollModifierPercent > 0 ? "text-gold" : "text-emerald"}>
                        Folha {d.payrollModifierPercent > 0 ? "+" : ""}
                        {d.payrollModifierPercent}%
                      </span>
                    )}
                    {d.revenueModifierPercent !== 0 && (
                      <span
                        className={
                          d.revenueModifierPercent > 0 ? "text-emerald" : "text-destructive"
                        }
                      >
                        Receita {d.revenueModifierPercent > 0 ? "+" : ""}
                        {d.revenueModifierPercent}%
                      </span>
                    )}
                    {d.expensesModifierPercent !== 0 && (
                      <span
                        className={
                          d.expensesModifierPercent > 0 ? "text-destructive" : "text-emerald"
                        }
                      >
                        Custos {d.expensesModifierPercent > 0 ? "+" : ""}
                        {d.expensesModifierPercent}%
                      </span>
                    )}
                    {d.monthlyReputationDelta !== 0 && (
                      <span
                        className={
                          d.monthlyReputationDelta > 0 ? "text-emerald" : "text-destructive"
                        }
                      >
                        Reputação {d.monthlyReputationDelta > 0 ? "+" : ""}
                        {d.monthlyReputationDelta}/mês
                      </span>
                    )}
                    <span className="text-muted-foreground">
                      • via {d.createdBy} em {formatSimDate(d.startedAt)}
                    </span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => onRevokeDirective(d.id)}
                >
                  <XCircle className="h-3.5 w-3.5" /> Revogar
                </Button>
              </li>
            ))}
          </ul>
        )}

        {inactiveDirectives.length > 0 && (
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
            {inactiveDirectives.length} diretriz(es) já revogada(s) ou expirada(s).
          </p>
        )}
      </section>

      {/* Recurring Flows + World Memory */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald">
              <Repeat className="h-3.5 w-3.5" /> Contratos Mensais ({activeFlows.length})
            </h3>
            {activeFlows.length > 0 && (
              <span
                className={`font-mono text-xs font-bold ${
                  netMonthlyGroup >= 0 ? "text-emerald" : "text-destructive"
                }`}
              >
                Space: {netMonthlyGroup >= 0 ? "+" : ""}
                {formatUsdCompact(netMonthlyGroup)}/mês
              </span>
            )}
          </div>
          {activeFlows.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Nenhum contrato recorrente ativo. Feche patrocínios, acordos mensais ou despesas fixas
              diretamente pelos chats.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border/50">
              {activeFlows.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{f.title}</p>
                    <p className="text-muted-foreground">{f.description}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      {f.account === "personal" ? "Caixa pessoal" : "Caixa Space"} •{" "}
                      {f.remainingMonths !== null
                        ? `${f.remainingMonths} mês(es) restantes`
                        : "Indeterminado"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`font-mono font-bold ${
                        f.monthlyAmountUsd >= 0 ? "text-emerald" : "text-destructive"
                      }`}
                    >
                      {f.monthlyAmountUsd >= 0 ? "+" : ""}
                      {formatUsdCompact(f.monthlyAmountUsd)}/m
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-destructive"
                      onClick={() => onCancelFlow(f.id)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card/80 p-4">
          <h3 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-gold">
            <BookOpen className="h-3.5 w-3.5" /> Memória Viva do Universo ({sortedFacts.length})
          </h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Tudo aqui é lido por Axion, Sofia, Conselho, eventos e consequências para manter a
            história coerente.
          </p>
          {sortedFacts.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Ainda sem fatos permanentes registrados. Alianças, rivalidades, segredos e marcos
              criados no jogo aparecem aqui.
            </p>
          ) : (
            <ul className="mt-3 max-h-80 divide-y divide-border/50 overflow-y-auto">
              {sortedFacts.map((fact) => (
                <li key={fact.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px]">
                        {WORLD_FACT_LABELS[fact.category]}
                      </Badge>
                      <span className="font-semibold text-foreground">{fact.title}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{fact.detail}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      {formatSimDate(fact.simDate)} • {fact.createdBy}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className={`h-6 w-6 ${fact.pinned ? "text-gold" : "text-muted-foreground"}`}
                      title={fact.pinned ? "Desafixar" : "Fixar no topo da memória"}
                      onClick={() => onTogglePinFact(fact.id)}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      title="Apagar da memória"
                      onClick={() => onRemoveFact(fact.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
