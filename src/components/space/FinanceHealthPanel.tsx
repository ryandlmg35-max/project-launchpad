import { AlertTriangle, ShieldAlert, TrendingDown, TrendingUp } from "lucide-react";
import { DecreesMemorySection } from "@/components/space/DecreesMemorySection";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatSimDate } from "@/lib/calendar";
import { FORCED_SALE_EVERY_DAYS, spendingPowerUsd } from "@/lib/finance";
import { formatUsdCompact } from "@/lib/format";
import type { ConsequenceRecord, EmpireState } from "@/lib/types";

interface FinanceHealthPanelProps {
  empire: Pick<
    EmpireState,
    | "cashBalanceUsd"
    | "finance"
    | "pendingConsequences"
    | "consequenceLog"
    | "projects"
    | "directives"
    | "recurringFlows"
    | "worldFacts"
    | "relationships"
  >;
  isEvaluating: boolean;
  onRevokeDirective: (id: string) => void;
  onCancelFlow: (id: string) => void;
  onTogglePinFact: (id: string) => void;
  onRemoveFact: (id: string) => void;
}

const RATING_STYLE: Record<string, string> = {
  AAA: "border-emerald/50 bg-emerald/15 text-emerald",
  AA: "border-emerald/50 bg-emerald/15 text-emerald",
  A: "border-emerald/40 bg-emerald/10 text-emerald",
  BBB: "border-gold/50 bg-gold/15 text-gold",
  BB: "border-gold/50 bg-gold/15 text-gold",
  B: "border-orange-400/50 bg-orange-500/15 text-orange-300",
  CCC: "border-destructive/50 bg-destructive/15 text-destructive",
  D: "border-destructive/60 bg-destructive/25 text-destructive",
};

function RecordRow({ r }: { r: ConsequenceRecord }) {
  return (
    <li className="space-y-1 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-foreground">{r.headline}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            {formatSimDate(r.simDate)} • causa: {r.title}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5 font-mono text-[11px]">
          {r.cashDeltaUsd !== 0 && (
            <span className={r.cashDeltaUsd > 0 ? "text-emerald" : "text-destructive"}>
              {r.cashDeltaUsd > 0 ? "+" : ""}
              {formatUsdCompact(r.cashDeltaUsd)}
            </span>
          )}
          {r.reputationDelta !== 0 && (
            <span className={r.reputationDelta > 0 ? "text-emerald" : "text-destructive"}>
              rep {r.reputationDelta > 0 ? "+" : ""}
              {r.reputationDelta}
            </span>
          )}
          {r.valuationDeltaPercent !== 0 && (
            <span className={r.valuationDeltaPercent > 0 ? "text-emerald" : "text-destructive"}>
              valor {r.valuationDeltaPercent > 0 ? "+" : ""}
              {r.valuationDeltaPercent}%
            </span>
          )}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{r.narrative}</p>
    </li>
  );
}

export function FinanceHealthPanel({
  empire,
  isEvaluating,
  onRevokeDirective,
  onCancelFlow,
  onTogglePinFact,
  onRemoveFact,
}: FinanceHealthPanelProps) {
  const { finance, cashBalanceUsd } = empire;
  const limit = Math.max(1, finance.creditLimitUsd);
  const usedPct = cashBalanceUsd >= 0 ? 0 : Math.min(100, (-cashBalanceUsd / limit) * 100);
  const power = spendingPowerUsd(empire);
  const daysToSale =
    finance.insolventDays > 0
      ? FORCED_SALE_EVERY_DAYS - (finance.insolventDays % FORCED_SALE_EVERY_DAYS)
      : null;

  return (
    <div className="space-y-5">
      <DecreesMemorySection
        directives={empire.directives}
        recurringFlows={empire.recurringFlows}
        worldFacts={empire.worldFacts}
        relationships={empire.relationships}
        onRevokeDirective={onRevokeDirective}
        onCancelFlow={onCancelFlow}
        onTogglePinFact={onTogglePinFact}
        onRemoveFact={onRemoveFact}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-border bg-card/80 p-4">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            <ShieldAlert className="h-3.5 w-3.5" /> Nota de crédito
          </p>
          <div className="mt-2 flex items-center gap-3">
            <Badge
              variant="outline"
              className={`px-3 py-1 font-display text-2xl font-bold ${RATING_STYLE[finance.rating] ?? ""}`}
            >
              {finance.rating}
            </Badge>
            <div className="text-xs text-muted-foreground">
              {finance.rating === "D"
                ? "Insolvente"
                : cashBalanceUsd < 0
                  ? "Em dívida"
                  : "Saudável"}
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            A nota cai quando o caixa afunda e sobe quando você se recupera. Rebaixamentos geram
            consequências reais.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/80 p-4 md:col-span-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Caixa x limite de crédito
          </p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`font-display text-2xl font-bold ${
                cashBalanceUsd < 0 ? "text-destructive" : "text-foreground"
              }`}
            >
              {formatUsdCompact(cashBalanceUsd)}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              limite {formatUsdCompact(finance.creditLimitUsd)} • poder de compra{" "}
              <span className="text-foreground">{formatUsdCompact(power)}</span>
            </p>
          </div>
          <div className="mt-2 space-y-1">
            <Progress value={usedPct} className="h-2" />
            <p className="text-[11px] text-muted-foreground">
              {cashBalanceUsd >= 0
                ? "Sem dívida. Obras, compras e aquisições são bloqueadas se passarem do poder de compra."
                : `${usedPct.toFixed(0)}% do limite de crédito consumido. Passou de 200% = insolvência e liquidação forçada.`}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Dias em dívida</p>
              <p className="font-mono font-bold text-foreground">{finance.daysInDebt}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Juros pagos</p>
              <p className="font-mono font-bold text-foreground">
                {formatUsdCompact(finance.totalInterestPaidUsd)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Dias de insolvência</p>
              <p className="font-mono font-bold text-foreground">{finance.insolventDays}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Vendas forçadas</p>
              <p className="font-mono font-bold text-foreground">{finance.forcedSales}</p>
            </div>
          </div>
        </div>
      </div>

      {daysToSale !== null && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            A Space está insolvente. Em {daysToSale} dia(s) os credores tomam o maior ativo numa
            venda forçada por 55% do valor. Sem ativos para vender, a empresa fecha.
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card/80 p-4">
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <TrendingDown className="h-3.5 w-3.5 text-gold" /> Vem por aí (
            {empire.pendingConsequences.length})
          </h3>
          {empire.pendingConsequences.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhum desdobramento agendado. Suas ações novas podem criar processos, auditorias,
              propostas e outras reações futuras.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {empire.pendingConsequences.map((p) => (
                <li key={p.id} className="py-2 text-xs">
                  <p className="font-medium text-foreground">{p.description}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    previsto {formatSimDate(p.dueDate)} • origem: {p.sourceTitle}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card/80 p-4">
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5 text-emerald" /> Regras que sempre valem
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>Dívida paga juros (≈ 0,06% ao dia) e corrói a reputação.</li>
            <li>Obras entregues e patrimônio pessoal custam manutenção todo mês.</li>
            <li>Crise ignorada por 12 dias explode sozinha e dá prejuízo.</li>
            <li>Cancelar obra perde o que já foi pago e abala a reputação.</li>
            <li>Gastar com luxo enquanto a empresa está no vermelho vira escândalo.</li>
            <li>Toda ação ainda passa pela IA, que decide os efeitos indiretos.</li>
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-card/80 p-4">
        <h3 className="mb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Consequências ({empire.consequenceLog.length}){isEvaluating ? " • avaliando..." : ""}
        </h3>
        {empire.consequenceLog.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">
            Ainda nada. Faça algo (ordene uma obra, venda uma empresa, troque um CEO, gaste) e veja
            o mundo reagir aqui.
          </p>
        ) : (
          <ul className="divide-y divide-border/50">
            {empire.consequenceLog.map((r) => (
              <RecordRow key={r.id} r={r} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
