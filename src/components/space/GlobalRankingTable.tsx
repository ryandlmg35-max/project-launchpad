import { useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Crown,
  Globe2,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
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
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  countryBadgeCode,
  formatPriceUsd,
  formatRank,
  formatUsdCompact,
  translateCountry,
} from "@/lib/format";
import type { GlobalCompany, RankingDatasetMeta, RankingEntry } from "@/lib/types";

interface GlobalRankingTableProps {
  entries: RankingEntry[];
  rawGlobalCompanies: GlobalCompany[];
  countries: string[];
  meta: RankingDatasetMeta;
  spaceGroupRank: number;
  absorbFullAcquisitions: boolean;
  onToggleAbsorb: (value: boolean) => void;
  onRefreshLive: () => void;
  isRefreshing: boolean;
  onSelectCompanyToBuy: (company: GlobalCompany) => void;
}

export function GlobalRankingTable({
  entries,
  rawGlobalCompanies,
  countries,
  meta,
  spaceGroupRank,
  absorbFullAcquisitions,
  onToggleAbsorb,
  onRefreshLive,
  isRefreshing,
  onSelectCompanyToBuy,
}: GlobalRankingTableProps) {
  const [filterText, setFilterText] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const spaceRowRef = useRef<HTMLTableRowElement | null>(null);

  const rawById = useMemo(() => {
    const map = new Map<string, GlobalCompany>();
    for (const c of rawGlobalCompanies) {
      map.set(c.id, c);
    }
    return map;
  }, [rawGlobalCompanies]);

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return entries.filter((entry) => {
      if (entry.isSpaceGroup) return true;
      if (countryFilter !== "all" && entry.country !== countryFilter) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.symbol.toLowerCase().includes(q) ||
        entry.sector.toLowerCase().includes(q) ||
        translateCountry(entry.country).toLowerCase().includes(q)
      );
    });
  }, [entries, filterText, countryFilter]);

  const scrollToSpaceGroup = () => {
    spaceRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/85 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filtrar no ranking (nome, ticker, setor)..."
              className="pl-9"
            />
          </div>

          <Select value={countryFilter} onValueChange={setCountryFilter}>
            <SelectTrigger className="w-[180px]">
              <Globe2 className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="Todos os países" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os países</SelectItem>
              {countries.map((c) => (
                <SelectItem key={c} value={c}>
                  {translateCountry(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={scrollToSpaceGroup}
            className="gap-1.5 border-primary/40 text-primary hover:bg-primary/15"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Ir para Space Group ({formatRank(spaceGroupRank)})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="absorb-mode"
              checked={absorbFullAcquisitions}
              onCheckedChange={onToggleAbsorb}
            />
            <Label htmlFor="absorb-mode" className="cursor-pointer text-xs text-muted-foreground">
              Modo Monopólio (absorver 100%)
            </Label>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onRefreshLive}
            disabled={isRefreshing}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Atualizar API
          </Button>
        </div>
      </div>

      {/* Dataset source notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              meta.source === "companiesmarketcap-live" ? "bg-emerald" : "bg-gold"
            }`}
          />
          <span>
            Fonte:{" "}
            <strong className="text-foreground">
              {meta.source === "companiesmarketcap-live"
                ? "CompaniesMarketCap (API Global ao Vivo)"
                : "Snapshot de Contingência"}
            </strong>{" "}
            • {meta.totalCompanies.toLocaleString("pt-BR")} empresas indexadas no mundo
          </span>
        </div>
        <span className="font-mono text-[11px]">
          Atualizado em {new Date(meta.fetchedAt).toLocaleString("pt-BR")}
        </span>
      </div>

      {meta.warning && (
        <div className="rounded-lg border border-gold/40 bg-gold/10 px-3.5 py-2 text-xs text-gold">
          {meta.warning}
        </div>
      )}

      {/* Ranking Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card/90">
        <div className="max-h-[650px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur-md">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-[84px] font-mono text-xs uppercase tracking-wider">
                  Rank
                </TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">
                  Empresa
                </TableHead>
                <TableHead className="hidden md:table-cell font-mono text-xs uppercase tracking-wider">
                  Setor
                </TableHead>
                <TableHead className="hidden sm:table-cell font-mono text-xs uppercase tracking-wider">
                  País
                </TableHead>
                <TableHead className="text-right font-mono text-xs uppercase tracking-wider">
                  Valor de Mercado
                </TableHead>
                <TableHead className="hidden lg:table-cell text-right font-mono text-xs uppercase tracking-wider">
                  Ação (USD)
                </TableHead>
                <TableHead className="w-[140px] text-right font-mono text-xs uppercase tracking-wider">
                  Ação M&A
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEntries.map((entry) => {
                if (entry.isSpaceGroup) {
                  return (
                    <TableRow
                      key={entry.id}
                      ref={spaceRowRef}
                      className="space-rank-row border-primary/40 hover:bg-primary/20"
                    >
                      <TableCell className="font-mono text-base font-bold text-gold tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {entry.rank === 1 && <Crown className="h-4 w-4 text-gold" />}
                          {formatRank(entry.rank)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-foreground">
                            {entry.name}
                          </span>
                          <Badge className="border-primary/50 bg-primary/25 font-mono text-[10px] font-bold text-primary">
                            <Sparkles className="mr-1 h-3 w-3" />
                            SEU IMPÉRIO
                          </Badge>
                        </div>
                        <p className="font-mono text-[11px] text-primary/90">
                          HOLDING GLOBAL • VALUATION ESTABELECIDO POR IA
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-foreground/90">
                        {entry.sector}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge
                          variant="outline"
                          className="border-primary/40 font-mono text-[11px] text-primary"
                        >
                          GLOBAL
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-base font-bold text-primary tabular-nums">
                        {formatUsdCompact(entry.marketCapUsd)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-right font-mono text-xs text-muted-foreground">
                        Holding Privada
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className="border-gold/40 bg-gold/10 font-mono text-[11px] text-gold"
                        >
                          Posição Atual
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                }

                const rawCompany = rawById.get(entry.id);
                const isFullyOwned = entry.ownedPercent >= 100;
                const isOwned = entry.ownedPercent > 0;

                return (
                  <TableRow key={entry.id} className="border-border/60 hover:bg-muted/40">
                    <TableCell className="font-mono text-sm font-medium text-muted-foreground tabular-nums">
                      <span className={entry.rank <= 3 ? "font-bold text-gold" : ""}>
                        {formatRank(entry.rank)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{entry.name}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {entry.symbol}
                        </span>
                        {isOwned && (
                          <Badge
                            variant="outline"
                            className="border-emerald/40 bg-emerald/10 font-mono text-[10px] text-emerald"
                          >
                            SPACE {entry.ownedPercent}%
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {entry.sector}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="rounded border border-border bg-muted/80 px-1 py-0.5 font-mono text-[10px] text-foreground">
                          {countryBadgeCode(entry.country)}
                        </span>
                        <span className="truncate max-w-[115px]">
                          {translateCountry(entry.country)}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold text-foreground tabular-nums">
                      {formatUsdCompact(entry.marketCapUsd)}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatPriceUsd(entry.priceUsd)}
                    </TableCell>
                    <TableCell className="text-right">
                      {rawCompany && (
                        <Button
                          size="sm"
                          variant={isFullyOwned ? "ghost" : isOwned ? "outline" : "secondary"}
                          disabled={isFullyOwned}
                          onClick={() => onSelectCompanyToBuy(rawCompany)}
                          className={`h-7 gap-1 px-2.5 text-xs ${
                            !isOwned
                              ? "border border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
                              : ""
                          }`}
                        >
                          <ShoppingBag className="h-3 w-3" />
                          {isFullyOwned ? "100% Sua" : isOwned ? "Aumentar" : "Comprar"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
