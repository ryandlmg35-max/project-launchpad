import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSimMonthYear, startNextSimMonth } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import type { MonthlyClosingReport } from "@/lib/types";

interface MonthlyClosingModalProps {
  report: MonthlyClosingReport | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCashBalanceUsd: number;
  onApproveAndPay: (report: MonthlyClosingReport) => void;
}

export function MonthlyClosingModal({
  report,
  open,
  onOpenChange,
  currentCashBalanceUsd,
  onApproveAndPay,
}: MonthlyClosingModalProps) {
  if (!report) return null;

  const nextMonthDate = startNextSimMonth({
    year: report.year,
    month: report.month,
    day: 30,
  });
  const nextMonthLabel = formatSimMonthYear(nextMonthDate.year, nextMonthDate.month);
  const projectedCashAfter = currentCashBalanceUsd + report.netResultUsd;
  const isProfitable = report.netResultUsd >= 0;
  const targetsMetCount = report.divisions.filter((d) => d.targetMet).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto border-gold/40 bg-card text-foreground">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-gold/50 bg-gold/20 font-mono text-[10px] text-gold">
              <CalendarCheck2 className="mr-1 h-3 w-3" />
              FECHAMENTO MENSAL &amp; FOLHA SALARIAL
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px] text-primary">
              {targetsMetCount}/{report.divisions.length} divisões bateram a meta
            </Badge>
            {report.aiMeta.keySlotUsed && (
              <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
                Auditado por IA ({report.aiMeta.keySlotUsed})
              </Badge>
            )}
          </div>
          <DialogTitle className="mt-1 font-display text-2xl font-bold">
            Balanço de {report.monthLabel} — Space Group
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-foreground/85">
            {report.executiveVerdict}
          </DialogDescription>
        </DialogHeader>

        {/* Top Financial Summary Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-lg border border-border bg-background/70 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">Receita Bruta</p>
            <p className="mt-1 font-mono text-base font-bold text-emerald tabular-nums">
              +{formatUsdCompact(report.totalRevenueUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background/70 p-3">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Custos Operacionais
            </p>
            <p className="mt-1 font-mono text-base font-bold text-foreground tabular-nums">
              -{formatUsdCompact(report.totalOperatingExpensesUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-gold/35 bg-gold/10 p-3">
            <p className="font-mono text-[10px] uppercase text-gold">
              Folha ({report.totalEmployees.toLocaleString("pt-BR")} func.)
            </p>
            <p className="mt-1 font-mono text-base font-bold text-gold tabular-nums">
              -{formatUsdCompact(report.totalPayrollUsd)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-3 ${
              isProfitable
                ? "border-emerald/40 bg-emerald/10"
                : "border-destructive/40 bg-destructive/15"
            }`}
          >
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Resultado do Mês
            </p>
            <p
              className={`mt-1 flex items-center gap-1 font-mono text-base font-bold tabular-nums ${
                isProfitable ? "text-emerald" : "text-destructive"
              }`}
            >
              {isProfitable ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
              {isProfitable ? "+" : ""}
              {formatUsdCompact(report.netResultUsd)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-3 ${
              projectedCashAfter >= 0
                ? "border-primary/40 bg-primary/15"
                : "border-destructive/50 bg-destructive/20"
            }`}
          >
            <p className="font-mono text-[10px] uppercase text-muted-foreground">
              Caixa Pós-Pagamento
            </p>
            <p
              className={`mt-1 font-mono text-base font-bold tabular-nums ${
                projectedCashAfter >= 0 ? "text-primary" : "text-destructive"
              }`}
            >
              {formatUsdCompact(projectedCashAfter)}
            </p>
          </div>
        </div>

        {projectedCashAfter < 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/15 px-3.5 py-2.5 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Atenção:</strong> após pagar os salários e custos de {report.monthLabel}, a
              Space Group ficará com <strong>saldo negativo em caixa</strong>. Melhore a receita ou
              corte gastos no próximo mês.
            </span>
          </div>
        )}

        {/* Per-Division Audit Breakdown */}
        <div className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            Auditoria por Divisão — Lucro, Metas, Funcionários e Salários
          </h3>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {report.divisions.map((div) => {
              const divProfit = div.netProfitUsd >= 0;
              return (
                <div
                  key={div.divisionId}
                  className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-foreground">
                        {div.divisionName}
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        CEO: <strong className="text-foreground">{div.ceoName}</strong> •{" "}
                        {div.headquarters}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`shrink-0 font-mono text-[10px] ${
                        div.targetMet
                          ? "border-emerald/50 bg-emerald/15 text-emerald"
                          : "border-destructive/50 bg-destructive/15 text-destructive"
                      }`}
                    >
                      {div.targetMet ? (
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                      ) : (
                        <XCircle className="mr-1 h-3 w-3" />
                      )}
                      {div.targetMet ? "META BATIDA" : "ABAIXO DA META"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-card/70 p-2.5 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Users className="h-3 w-3 text-primary" />
                        Equipe
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {div.employeesCount.toLocaleString("pt-BR")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Salário CEO</span>
                      <span className="font-mono text-gold tabular-nums">
                        -{formatUsdCompact(div.ceoSalaryUsd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Folha Equipe</span>
                      <span className="font-mono text-gold tabular-nums">
                        -{formatUsdCompact(div.staffPayrollUsd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Meta Mês</span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {formatUsdCompact(div.monthlyTargetUsd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Receita</span>
                      <span className="font-mono text-emerald tabular-nums">
                        +{formatUsdCompact(div.monthlyRevenueUsd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Custos Op.</span>
                      <span className="font-mono text-foreground tabular-nums">
                        -{formatUsdCompact(div.operatingExpensesUsd)}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {div.performanceNote}
                  </p>

                  <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      Lucro / Prejuízo Líquido
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        divProfit ? "text-emerald" : "text-destructive"
                      }`}
                    >
                      {divProfit ? "+" : ""}
                      {formatUsdCompact(div.netProfitUsd)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <DialogFooter className="flex flex-col gap-2 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Wallet className="h-4 w-4 text-primary" />
            <span>
              Caixa atual:{" "}
              <strong className="font-mono text-foreground">
                {formatUsdCompact(currentCashBalanceUsd)}
              </strong>
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Revisar Depois
            </Button>
            <Button
              onClick={() => onApproveAndPay(report)}
              className="gap-2 bg-emerald font-semibold text-background hover:bg-emerald/90"
            >
              <DollarSign className="h-4 w-4" />
              Liberar Pagamentos &amp; Avançar para {nextMonthLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
