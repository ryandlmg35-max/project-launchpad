import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  ExternalLink,
  Globe2,
  Loader2,
  PlusCircle,
  Search,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { normalizeCompanyId } from "@/lib/csv";
import {
  countryBadgeCode,
  formatPriceUsd,
  formatRank,
  formatUsdCompact,
  translateCountry,
} from "@/lib/format";
import { deepLookupCompany, searchGlobalCompanies } from "@/lib/market.functions";
import type { AcquiredCompany, GlobalCompany } from "@/lib/types";

interface AcquisitionTerminalProps {
  initialTopCompanies: GlobalCompany[];
  totalCatalogCompanies: number;
  acquisitions: AcquiredCompany[];
  apiKeys: string[];
  onSelectCompanyToBuy: (company: GlobalCompany) => void;
}

const QUICK_FILTERS = [
  { label: "Top Globais", query: "", country: "all" },
  { label: "Brasil", query: "", country: "Brazil" },
  { label: "Estados Unidos", query: "", country: "United States" },
  { label: "China", query: "", country: "China" },
  { label: "Japão", query: "", country: "Japan" },
  { label: "Alemanha", query: "", country: "Germany" },
  { label: "França", query: "", country: "France" },
];

const SECTORS = [
  "Tecnologia & IA",
  "Semicondutores & Hardware",
  "Aeroespacial & Defesa",
  "Energia & Petróleo",
  "Finanças & Pagamentos",
  "E-Commerce & Varejo",
  "Saúde & Biotecnologia",
  "Automotivo & Mobilidade",
  "Consumo, Luxo & Mídia",
  "Telecomunicações",
  "Indústria & Mineração",
  "Corporativo Global",
];

export function AcquisitionTerminal({
  initialTopCompanies,
  totalCatalogCompanies,
  acquisitions,
  apiKeys,
  onSelectCompanyToBuy,
}: AcquisitionTerminalProps) {
  const [query, setQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [results, setResults] = useState<GlobalCompany[]>(initialTopCompanies.slice(0, 24));
  const [totalMatches, setTotalMatches] = useState<number>(totalCatalogCompanies);
  const [showManualForm, setShowManualForm] = useState(false);

  // Manual private company state
  const [manualName, setManualName] = useState("");
  const [manualBillions, setManualBillions] = useState("10");
  const [manualCountry, setManualCountry] = useState("Brazil");
  const [manualSector, setManualSector] = useState("Tecnologia & IA");

  const runCatalogSearch = useServerFn(searchGlobalCompanies);
  const runDeepLookup = useServerFn(deepLookupCompany);

  const searchMutation = useMutation({
    mutationFn: (vars: { query: string; country: string }) =>
      runCatalogSearch({
        data: {
          query: vars.query,
          country: vars.country,
          limit: 36,
        },
      }),
    onSuccess: (res) => {
      setResults(res.results);
      setTotalMatches(res.totalMatches);
    },
  });

  const deepMutation = useMutation({
    mutationFn: (q: string) =>
      runDeepLookup({
        data: { query: q, apiKeys: apiKeys.length > 0 ? apiKeys : undefined },
      }),
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!query.trim() && selectedCountry === "all") {
        setResults(initialTopCompanies.slice(0, 24));
        setTotalMatches(totalCatalogCompanies);
        return;
      }
      searchMutation.mutate({ query, country: selectedCountry });
    }, 220);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, selectedCountry]);

  const ownedMap = new Map<string, number>();
  for (const a of acquisitions) {
    ownedMap.set(a.id, a.ownershipPercent);
    if (a.symbol && a.symbol !== "N/A") {
      ownedMap.set(a.symbol.toUpperCase(), a.ownershipPercent);
    }
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = manualName.trim();
    const valBillions = Number(manualBillions.replace(",", "."));
    if (!cleanedName || !Number.isFinite(valBillions) || valBillions <= 0) return;

    const company: GlobalCompany = {
      id: normalizeCompanyId(cleanedName, cleanedName),
      rank: null,
      name: cleanedName,
      symbol: "PRIVATE",
      marketCapUsd: Math.round(valBillions * 1e9),
      priceUsd: null,
      country: manualCountry,
      sector: manualSector,
      isPrivate: true,
      source: "manual",
      summary: "Empresa privada adicionada manualmente ao terminal de M&A.",
    };

    onSelectCompanyToBuy(company);
    setShowManualForm(false);
    setManualName("");
  };

  return (
    <div className="space-y-5">
      {/* Main Global Search Card */}
      <div className="rounded-xl border border-primary/25 bg-card/90 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Terminal Global de Aquisições (M&A)
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-foreground">
              Compre qualquer empresa do mundo
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Busca instantânea em{" "}
              <strong className="text-foreground">
                {totalCatalogCompanies.toLocaleString("pt-BR")} empresas listadas
              </strong>{" "}
              + busca profunda na internet (Firecrawl + IA) para empresas privadas como OpenAI,
              Stripe, ByteDance ou qualquer empresa local.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowManualForm((v) => !v)}
            className="shrink-0 gap-1.5 text-xs"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            {showManualForm ? "Fechar Cadastro Manual" : "Cadastrar Empresa Privada"}
          </Button>
        </div>

        {/* Search Input + Deep Search Trigger */}
        <form
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim().length >= 2) {
              searchMutation.mutate({ query: query.trim(), country: selectedCountry });
            }
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite qualquer empresa ou ticker (ex: Apple, Petrobras, Nubank, OpenAI, Toyota, LVMH, NVDA)..."
              className="h-11 pl-10 text-sm"
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={query.trim().length < 2 || deepMutation.isPending}
            onClick={() => deepMutation.mutate(query.trim())}
            className="h-11 gap-2 border border-gold/40 bg-gold/15 px-4 text-xs font-semibold text-gold hover:bg-gold/25"
          >
            {deepMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Busca Profunda Web (Privadas / IA)
          </Button>
        </form>

        {/* Quick Country Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {QUICK_FILTERS.map((chip) => {
            const active = selectedCountry === chip.country && !query;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setSelectedCountry(chip.country);
                  if (chip.query) setQuery(chip.query);
                }}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  selectedCountry === chip.country
                    ? "border-primary/50 bg-primary/20 font-medium text-primary"
                    : "border-border bg-muted/50 text-muted-foreground hover:border-border hover:text-foreground"
                } ${active ? "ring-1 ring-primary/30" : ""}`}
              >
                {chip.label}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            {searchMutation.isPending
              ? "Consultando base global..."
              : `${totalMatches.toLocaleString("pt-BR")} empresas encontradas`}
          </span>
        </div>

        {/* Manual Private Company Form */}
        {showManualForm && (
          <form
            onSubmit={handleManualSubmit}
            className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-border bg-background/70 p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="lg:col-span-2">
              <Label className="text-xs">Nome da Empresa</Label>
              <Input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Ex: OpenAI, Stripe, Minha Startup..."
                className="mt-1"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Valuation (US$ Bilhões)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={manualBillions}
                onChange={(e) => setManualBillions(e.target.value)}
                className="mt-1 font-mono"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Setor</Label>
              <Select value={manualSector} onValueChange={setManualSector}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SECTORS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Label className="text-xs">País</Label>
                <Input
                  value={manualCountry}
                  onChange={(e) => setManualCountry(e.target.value)}
                  className="mt-1"
                />
              </div>
              <Button type="submit" className="shrink-0">
                Avaliar
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Deep Search AI Result Banner */}
      {deepMutation.data && (
        <div className="rounded-xl border border-gold/40 bg-gold/10 p-4">
          {deepMutation.data.error ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gold">{deepMutation.data.error}</p>
              <Button size="sm" variant="outline" onClick={() => setShowManualForm(true)}>
                Cadastrar manualmente
              </Button>
            </div>
          ) : deepMutation.data.company ? (
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-gold/50 bg-gold/20 font-mono text-[10px] text-gold">
                    <Sparkles className="mr-1 h-3 w-3" />
                    BUSCA PROFUNDA VERIFICADA
                  </Badge>
                  <span className="font-display text-lg font-bold text-foreground">
                    {deepMutation.data.company.name}
                  </span>
                  <span className="rounded bg-background/70 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {deepMutation.data.company.symbol}
                  </span>
                </div>
                {deepMutation.data.company.summary && (
                  <p className="max-w-2xl text-xs text-foreground/85">
                    {deepMutation.data.company.summary}
                  </p>
                )}
                {deepMutation.data.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {deepMutation.data.sources.slice(0, 3).map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {src.title.slice(0, 42)}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-mono text-[11px] uppercase text-muted-foreground">
                    Valuation Encontrado
                  </p>
                  <p className="font-mono text-2xl font-bold text-gold tabular-nums">
                    {formatUsdCompact(deepMutation.data.company.marketCapUsd)}
                  </p>
                </div>
                <Button
                  onClick={() =>
                    deepMutation.data?.company && onSelectCompanyToBuy(deepMutation.data.company)
                  }
                  className="gap-1.5"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Comprar Empresa
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Results Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {results.map((company) => {
          const ownedPct =
            ownedMap.get(company.id) ?? ownedMap.get(company.symbol.toUpperCase()) ?? 0;
          const isFull = ownedPct >= 100;

          return (
            <div
              key={company.id}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card/85 p-4 transition-all hover:border-primary/40 hover:bg-card"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-base font-bold text-foreground">
                        {company.name}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                        {company.symbol}
                      </span>
                      {company.rank && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Global {formatRank(company.rank)}
                        </span>
                      )}
                      {ownedPct > 0 && (
                        <Badge
                          variant="outline"
                          className="border-emerald/40 bg-emerald/15 font-mono text-[10px] text-emerald"
                        >
                          SPACE {ownedPct}%
                        </Badge>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {countryBadgeCode(company.country)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1 truncate">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{company.sector}</span>
                  </span>
                  <span className="ml-2 flex shrink-0 items-center gap-1">
                    <Globe2 className="h-3 w-3" />
                    {translateCountry(company.country)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between border-t border-border/60 pt-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Market Cap
                  </p>
                  <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                    {formatUsdCompact(company.marketCapUsd)}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    Ação: {formatPriceUsd(company.priceUsd)}
                  </p>
                </div>

                <Button
                  size="sm"
                  disabled={isFull}
                  variant={isFull ? "ghost" : "default"}
                  onClick={() => onSelectCompanyToBuy(company)}
                  className="gap-1.5"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {isFull ? "Monopólio 100%" : ownedPct > 0 ? "Aumentar %" : "Adquirir"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {results.length === 0 && !searchMutation.isPending && (
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
          <p className="font-display text-lg font-semibold text-foreground">
            Nenhuma empresa listada encontrada para "{query}"
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Se for uma empresa privada ou fora de bolsa, use o botão{" "}
            <strong className="text-gold">Busca Profunda Web (Privadas / IA)</strong> acima para
            pesquisar o valuation real na internet.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button
              variant="secondary"
              disabled={query.trim().length < 2 || deepMutation.isPending}
              onClick={() => deepMutation.mutate(query.trim())}
              className="gap-1.5 border border-gold/40 bg-gold/15 text-gold hover:bg-gold/25"
            >
              <Sparkles className="h-4 w-4" />
              Buscar "{query}" na Internet
            </Button>
            <Button variant="outline" onClick={() => setShowManualForm(true)}>
              Cadastrar Manualmente
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
