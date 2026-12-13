import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Loader2,
  Receipt,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DAYS_PER_SIM_MONTH, formatSimDate, formatSimMonthYear } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import type {
  FinancialTransaction,
  MonthlyClosingReport,
  SimCalendarDate,
  TransactionSource,
} from "@/lib/types";

export type CalendarSpeed = "paused" | "normal" | "fast";

interface TreasuryPanelProps {
  cashBalanceUsd: number;
  calendar: SimCalendarDate;
  calendarSpeed: CalendarSpeed;
  onChangeCalendarSpeed: (speed: CalendarSpeed) => void;
  ledger: FinancialTransaction[];
  pendingClosing: MonthlyClosingReport | null;
  closedMonths: MonthlyClosingReport[];
  isGeneratingClosing: boolean;
  onTriggerMonthCloseNow: () => void;
  onOpenPendingClosing: () => void;
}

const SOURCE_LABELS: Record<TransactionSource, string> = {
  axion: "Axion",
  sofia: "Sofia",
  boardroom: "Conselho",
  "world-event": "Mundo IA",
  acquisition: "Aquisição M&A",
  divestment: "Venda Ativo",
  "monthly-closing": "Fechamento Mês",
  project: "Obras & Projetos",
  personal: "Vida do Ryan",
  initiative: "Iniciativa IA",
  consequence: "Consequência",
  interest: "Juros da dívida",
  liquidation: "Liquidação forçada",
  recurring: "Contrato Mensal",
  "asset-launch": "Nova Marca/Empresa",
};

export function TreasuryPanel({
  cashBalanceUsd,
  calendar,
  calendarSpeed,
  onChangeCalendarSpeed,
  ledger,
  pendingClosing,
  closedMonths,
  isGeneratingClosing,
  onTriggerMonthCloseNow,
  onOpenPendingClosing,
}: TreasuryPanelProps) {
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");

  const currentMonthTx = useMemo(
    () =>
      ledger.filter((t) => t.simDate.year === calendar.year && t.simDate.month === calendar.month),
    [ledger, calendar.year, calendar.month],
  );

  const monthIncome = useMemo(
    () => currentMonthTx.filter((t) => t.amountUsd > 0).reduce((s, t) => s + t.amountUsd, 0),
    [currentMonthTx],
  );
  const monthExpense = useMemo(
    () =>
      currentMonthTx.filter((t) => t.amountUsd < 0).reduce((s, t) => s + Math.abs(t.amountUsd), 0),
    [currentMonthTx],
  );

  const filteredLedger = useMemo(() => {
    if (filter === "income") return ledger.filter((t) => t.amountUsd > 0);
    if (filter === "expense") return ledger.filter((t) => t.amountUsd < 0);
    return ledger;
  }, [ledger, filter]);

  const monthProgress = Math.min(100, Math.round((calendar.day / DAYS_PER_SIM_MONTH) * 100));
  const isNegative = cashBalanceUsd < 0;

  return (
    <div className="space-y-6">
      {/* Pending Monthly Closing Alert Banner */}
      {pendingClosing && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-gold/50 bg-gold/15 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
            <div>
              <p className="font-display text-sm font-bold text-gold">
                Fechamento de {pendingClosing.monthLabel} pronto para liberação!
              </p>
              <p className="text-xs text-foreground/85">
                A IA auditou todas as {pendingClosing.divisions.length} divisões (
                {pendingClosing.totalEmployees.toLocaleString("pt-BR")} funcionários). Revise os
                salários e libere o pagamento para avançar ao próximo mês.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={onOpenPendingClosing}
            className="shrink-0 gap-1.5 bg-gold font-semibold text-background hover:bg-gold/90"
          >
            Abrir Folha &amp; Liberar
          </Button>
        </div>
      )}

      {/* Top Treasury & Calendar Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cash Balance Hero */}
        <div
          className={`rounded-xl border p-5 lg:col-span-5 ${
            isNegative ? "border-destructive/50 bg-destructive/10" : "border-emerald/35 bg-card/90"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                Tesouraria • Caixa Líquido
              </p>
              <p
                className={`mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums ${
                  isNegative ? "text-destructive" : "text-emerald"
                }`}
              >
                {formatUsdCompact(cashBalanceUsd)}
              </p>
            </div>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] ${
                isNegative
                  ? "border-destructive/50 bg-destructive/20 text-destructive"
                  : "border-emerald/40 bg-emerald/15 text-emerald"
              }`}
            >
              {isNegative ? (
                <>
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  SALDO NEGATIVO
                </>
              ) : (
                <>
                  <Wallet className="mr-1 h-3 w-3" />
                  CAIXA POSITIVO
                </>
              )}
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-3 text-xs">
            <div>
              <p className="text-[11px] text-muted-foreground">
                Entradas em {formatSimMonthYear(calendar.year, calendar.month)}
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-emerald tabular-nums">
                +{formatUsdCompact(monthIncome)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Saídas / Gastos do mês</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-destructive tabular-nums">
                -{formatUsdCompact(monthExpense)}
              </p>
            </div>
          </div>
        </div>

        {/* Autonomous Living Calendar Card */}
        <div className="flex flex-col justify-between rounded-xl border border-primary/30 bg-card/90 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                Calendário Corporativo Autônomo
              </p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <Calendar className="h-5 w-5 text-primary" />
                <span className="font-display text-2xl font-bold text-foreground">
                  {formatSimDate(calendar)}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  (Dia {calendar.day} / {DAYS_PER_SIM_MONTH})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={calendarSpeed}
                onValueChange={(v) => onChangeCalendarSpeed(v as CalendarSpeed)}
              >
                <SelectTrigger className="h-9 w-[165px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal (1 dia / 6s)</SelectItem>
                  <SelectItem value="fast">Rápido (1 dia / 2,5s)</SelectItem>
                  <SelectItem value="paused">Pausar Calendário</SelectItem>
                </SelectContent>
              </Select>

              <Button
                size="sm"
                variant="secondary"
                disabled={isGeneratingClosing || Boolean(pendingClosing)}
                onClick={onTriggerMonthCloseNow}
                className="h-9 gap-1.5 border border-gold/40 bg-gold/15 text-xs text-gold hover:bg-gold/25"
              >
                {isGeneratingClosing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                )}
                {isGeneratingClosing ? "Auditando Mês..." : "Fechar Mês Agora"}
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Progresso até a Folha Salarial de{" "}
                {formatSimMonthYear(calendar.year, calendar.month)}
              </span>
              <span className="font-mono font-semibold text-primary">{monthProgress}%</span>
            </div>
            <Progress value={monthProgress} className="h-2" />
            <p className="text-[11px] text-muted-foreground">
              O calendário corre sozinho. Qualquer gasto ou receita nos chats (Axion, Sofia,
              Conselho), eventos do mundo ou M&amp;A entra automaticamente no extrato abaixo. No dia
              30, a IA fecha todas as divisões para você liberar o pagamento dos salários.
            </p>
          </div>
        </div>
      </div>

      {/* Live Financial Ledger + Closed Months */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Real-time Transaction Ledger */}
        <div className="rounded-xl border border-border bg-card/90 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              <h3 className="font-display text-base font-bold text-foreground">
                Extrato em Tempo Real ({filteredLedger.length})
              </h3>
            </div>
            <div className="flex gap-1.5">
              {(["all", "income", "expense"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    filter === key
                      ? "border-primary bg-primary/20 font-semibold text-primary"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {key === "all" ? "Todos" : key === "income" ? "Rendas (+)" : "Gastos (-)"}
                </button>
              ))}
            </div>
          </div>

          {filteredLedger.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background/40 p-8 text-center text-xs text-muted-foreground">
              Nenhuma movimentação registrada ainda. Converse com o Axion ou a Sofia, compre/venda
              empresas ou aguarde o próximo pulso do mundo — toda consequência financeira aparecerá
              aqui automaticamente.
            </div>
          ) : (
            <ul className="max-h-[440px] divide-y divide-border/50 overflow-y-auto rounded-lg border border-border/70 bg-background/40">
              {filteredLedger.map((tx) => {
                const isCredit = tx.amountUsd >= 0;
                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                          isCredit
                            ? "border-emerald/40 bg-emerald/15 text-emerald"
                            : "border-destructive/40 bg-destructive/15 text-destructive"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{tx.title}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                          <span className="font-mono">{formatSimDate(tx.simDate)}</span>
                          <span>•</span>
                          <span className="rounded bg-muted px-1.5 py-0.2 font-mono text-foreground/80">
                            {SOURCE_LABELS[tx.source]}
                          </span>
                          {tx.divisionOrAsset && (
                            <>
                              <span>•</span>
                              <span className="truncate">{tx.divisionOrAsset}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isCredit ? "text-emerald" : "text-destructive"
                        }`}
                      >
                        {isCredit ? "+" : ""}
                        {formatUsdCompact(tx.amountUsd)}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        Saldo: {formatUsdCompact(tx.balanceAfterUsd)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Closed Months Archive */}
        <div className="rounded-xl border border-border bg-card/90 p-5 lg:col-span-5">
          <div className="flex items-center gap-2 pb-4">
            <CheckCircle2 className="h-4 w-4 text-emerald" />
            <h3 className="font-display text-base font-bold text-foreground">
              Histórico de Fechamentos ({closedMonths.length})
            </h3>
          </div>

          {closedMonths.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background/40 p-8 text-center text-xs text-muted-foreground">
              Quando o calendário chegar ao dia 30 (ou você clicar em &ldquo;Fechar Mês
              Agora&rdquo;), a auditoria completa de todas as divisões ficará arquivada aqui.
            </div>
          ) : (
            <div className="max-h-[440px] space-y-3 overflow-y-auto">
              {closedMonths.map((m) => {
                const prof = m.netResultUsd >= 0;
                const met = m.divisions.filter((d) => d.targetMet).length;
                return (
                  <div
                    key={m.id}
                    className="rounded-lg border border-border/70 bg-background/50 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-foreground">
                        {m.monthLabel}
                      </span>
                      <Badge
                        variant="outline"
                        className={`font-mono text-[10px] ${
                          prof
                            ? "border-emerald/40 bg-emerald/15 text-emerald"
                            : "border-destructive/40 bg-destructive/15 text-destructive"
                        }`}
                      >
                        {prof ? "+" : ""}
                        {formatUsdCompact(m.netResultUsd)}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-muted-foreground">
                      <div>
                        Receita:{" "}
                        <strong className="text-emerald">
                          +{formatUsdCompact(m.totalRevenueUsd)}
                        </strong>
                      </div>
                      <div>
                        Folha:{" "}
                        <strong className="text-gold">
                          -{formatUsdCompact(m.totalPayrollUsd)}
                        </strong>
                      </div>
                      <div>
                        Metas:{" "}
                        <strong className="text-foreground">
                          {met}/{m.divisions.length}
                        </strong>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{m.executiveVerdict}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
