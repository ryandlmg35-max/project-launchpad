import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Crown, Globe2, ShieldAlert, ShoppingBag, TrendingUp } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { formatRank, formatUsdCompact, translateCountry } from "@/lib/format";
import { simulateAcquisitionImpact } from "@/lib/valuation-math";
import type { AcquiredCompany, GlobalCompany, SpaceCoreConfig } from "@/lib/types";

interface AcquireModalProps {
  company: GlobalCompany | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  core: SpaceCoreConfig;
  currentAcquisitions: AcquiredCompany[];
  globalCompanies: GlobalCompany[];
  totalTop100MarketCapUsd: number;
  absorbFullAcquisitions: boolean;
  onConfirm: (company: GlobalCompany, ownershipPercent: number, dealMarketCapUsd: number) => void;
}

const PRESET_STAKES = [
  { label: "10% Estratégica", value: 10 },
  { label: "25% Bloco", value: 25 },
  { label: "51% Controle", value: 51 },
  { label: "75% Domínio", value: 75 },
  { label: "100% Monopólio", value: 100 },
];

export function AcquireModal({
  company,
  open,
  onOpenChange,
  core,
  currentAcquisitions,
  globalCompanies,
  totalTop100MarketCapUsd,
  absorbFullAcquisitions,
  onConfirm,
}: AcquireModalProps) {
  const existing = useMemo(() => {
    if (!company) return null;
    return (
      currentAcquisitions.find(
        (a) =>
          a.id === company.id ||
          (a.symbol !== "N/A" && a.symbol.toUpperCase() === company.symbol.toUpperCase()),
      ) ?? null
    );
  }, [company, currentAcquisitions]);

  const minStake = existing ? Math.min(100, existing.ownershipPercent + 1) : 1;
  const [stakePercent, setStakePercent] = useState<number>(100);
  const [customBillions, setCustomBillions] = useState<string>("");

  useEffect(() => {
    if (!company) return;
    const defaultStake = existing ? 100 : 100;
    setStakePercent(Math.max(minStake, defaultStake));
    setCustomBillions((company.marketCapUsd / 1e9).toFixed(2));
  }, [company, existing, minStake]);

  const effectiveMarketCapUsd = useMemo(() => {
    if (!company) return 0;
    const parsed = Number(customBillions.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed * 1e9);
    }
    return company.marketCapUsd;
  }, [company, customBillions]);

  const effectiveTarget = useMemo(() => {
    if (!company) return null;
    return { ...company, marketCapUsd: effectiveMarketCapUsd };
  }, [company, effectiveMarketCapUsd]);

  const simulation = useMemo(() => {
    if (!effectiveTarget) return null;
    return simulateAcquisitionImpact(
      core,
      currentAcquisitions,
      effectiveTarget,
      stakePercent,
      globalCompanies,
      totalTop100MarketCapUsd,
      absorbFullAcquisitions,
    );
  }, [
    core,
    currentAcquisitions,
    effectiveTarget,
    stakePercent,
    globalCompanies,
    totalTop100MarketCapUsd,
    absorbFullAcquisitions,
  ]);

  if (!company || !effectiveTarget || !simulation) return null;

  const controlLabel =
    stakePercent >= 100
      ? "Monopólio Total (100%)"
      : stakePercent >= 51
        ? "Controle Majoritário (≥51%)"
        : "Participação Minoritária";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl border-primary/30 bg-card text-foreground">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-primary/40 bg-primary/15 font-mono text-[10px] text-primary">
              ORDEM DE M&A • {core.groupName.toUpperCase()}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
              {company.symbol}
            </Badge>
            {company.rank && (
              <Badge variant="outline" className="font-mono text-[10px] text-gold">
                Global {formatRank(company.rank)}
              </Badge>
            )}
          </div>
          <DialogTitle className="mt-2 font-display text-2xl font-bold">
            Adquirir {company.name}
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>{company.sector}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Globe2 className="h-3 w-3" />
              {translateCountry(company.country)}
            </span>
            {existing && (
              <>
                <span>•</span>
                <span className="text-emerald font-medium">
                  Você já detém {existing.ownershipPercent}%
                </span>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Deal Valuation */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-background/60 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Valor de Mercado Oficial
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                {formatUsdCompact(company.marketCapUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Fonte:{" "}
                {company.source === "companiesmarketcap-live" ? "API ao vivo" : company.source}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-3">
              <Label
                htmlFor="deal-val"
                className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground"
              >
                Valuation do Deal (US$ Bilhões)
              </Label>
              <Input
                id="deal-val"
                type="number"
                step="0.01"
                min="0.01"
                value={customBillions}
                onChange={(e) => setCustomBillions(e.target.value)}
                className="mt-1 h-8 font-mono text-sm"
              />
            </div>
          </div>

          {/* Stake Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-foreground">
                Participação a deter após a operação
              </Label>
              <span className="font-mono text-lg font-bold text-primary tabular-nums">
                {stakePercent}%
              </span>
            </div>

            <Slider
              min={minStake}
              max={100}
              step={1}
              value={[stakePercent]}
              onValueChange={([v]) => {
                if (typeof v === "number") setStakePercent(v);
              }}
            />

            <div className="flex flex-wrap gap-1.5">
              {PRESET_STAKES.map((preset) => {
                const disabled = preset.value < minStake;
                return (
                  <Button
                    key={preset.value}
                    type="button"
                    size="sm"
                    disabled={disabled}
                    variant={stakePercent === preset.value ? "default" : "outline"}
                    onClick={() => setStakePercent(preset.value)}
                    className="h-7 px-2.5 text-[11px]"
                  >
                    {preset.label}
                  </Button>
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Estrutura societária:</span>
              <span className="font-medium text-foreground">{controlLabel}</span>
            </div>
          </div>

          {/* Pre-Deal Simulation Box */}
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                Simulação de Impacto na Space Group
              </p>
              <Badge
                variant="outline"
                className="border-primary/40 font-mono text-[11px] text-primary"
              >
                +{formatUsdCompact(simulation.addedStakeUsd)} em ativos
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border/60 bg-background/70 p-3">
                <p className="text-[11px] text-muted-foreground">Novo Valuation Consolidado</p>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-foreground tabular-nums">
                  <span className="text-muted-foreground">
                    {formatUsdCompact(simulation.currentMarketCapUsd)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-primary" />
                  <span className="text-primary">
                    {formatUsdCompact(simulation.projectedMarketCapUsd)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-background/70 p-3">
                <p className="text-[11px] text-muted-foreground">Nova Posição Mundial</p>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
                  <span className="text-muted-foreground">
                    {formatRank(simulation.currentRank)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-gold" />
                  <span className="inline-flex items-center gap-1 text-gold">
                    {simulation.projectedRank === 1 && <Crown className="h-3.5 w-3.5" />}
                    {formatRank(simulation.projectedRank)}
                  </span>
                </div>
                {simulation.rankGain > 0 && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald">
                    <TrendingUp className="h-3 w-3" />
                    Sobe {simulation.rankGain} {simulation.rankGain === 1 ? "posição" : "posições"}
                  </p>
                )}
              </div>
            </div>

            {stakePercent >= 100 && (
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-gold" />
                Aquisição de 100% destrava prêmio máximo de controle (+8,5%) e integra a empresa
                como subsidiária integral da Space Group.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              onConfirm(effectiveTarget, stakePercent, effectiveMarketCapUsd);
              onOpenChange(false);
            }}
            className="gap-1.5"
          >
            <ShoppingBag className="h-4 w-4" />
            Confirmar Aquisição ({stakePercent}%)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
