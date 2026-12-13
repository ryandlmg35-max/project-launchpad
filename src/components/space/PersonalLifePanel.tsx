import { useState } from "react";
import {
  Camera,
  DollarSign,
  Expand,
  Gem,
  Heart,
  ImageOff,
  Loader2,
  Plane,
  RefreshCw,
  Search,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { formatSimDate } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import type { PersonalAsset, PersonalCategory, PersonalIdea, PersonalLife } from "@/lib/types";

const CATEGORY_LABEL: Record<PersonalCategory, string> = {
  casal: "Casal",
  sensual: "Sensual",
  compras: "Compras",
  viagem: "Viagem",
  experiencia: "Experiência",
  outro: "Outro",
};

const FOCUS_OPTIONS: Array<{ label: string; focus: string }> = [
  { label: "Surpreenda-me", focus: "Mix variado de tudo" },
  { label: "Com a Sofia", focus: "Programas românticos e surpresas a dois com a Sofia" },
  {
    label: "Sensual",
    focus: "Coisas sensuais, quentes e ousadas de casal (adulto, sem explícito)",
  },
  { label: "Comprar", focus: "Compras de luxo: carros, relógios, joias, imóveis, iates, jatos" },
  { label: "Viajar", focus: "Viagens e destinos exclusivos" },
];

interface PersonalLifePanelProps {
  personal: PersonalLife;
  groupCashUsd: number;
  generating: boolean;
  searching: boolean;
  resolvingPhotos: boolean;
  searchResults: PersonalIdea[];
  lastSearchQuery: string;
  aiAvailable: boolean;
  onGenerateIdeas: (focus: string) => void;
  onSearchMarket: (query: string) => void;
  onClearSearch: () => void;
  onBuyIdea: (idea: PersonalIdea, payFrom: "personal" | "group") => void;
  onSellAsset: (assetId: string) => void;
  onRefreshPhotos: () => void;
  onUpdateAssetPhoto: (assetId: string, imageUrl: string) => void;
  onTransfer: (amountUsd: number) => void;
}

function ItemPhoto({
  src,
  alt,
  loading,
  className = "h-44 w-full",
}: {
  src?: string | undefined;
  alt: string;
  loading?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-muted/80 via-card to-background text-muted-foreground ${className}`}
      >
        {loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-mono text-[10px]">Buscando foto real...</span>
          </>
        ) : (
          <>
            <ImageOff className="h-5 w-5 opacity-50" />
            <span className="font-mono text-[10px] opacity-60">Sem foto carregada</span>
          </>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

function PurchaseCard({
  idea,
  personalCashUsd,
  onBuy,
}: {
  idea: PersonalIdea;
  personalCashUsd: number;
  onBuy: (idea: PersonalIdea, payFrom: "personal" | "group") => void;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card/85 transition-colors hover:border-primary/40">
      <div className="relative">
        <ItemPhoto src={idea.imageUrl} alt={idea.title} className="h-44 w-full" />
        <Badge
          variant="outline"
          className="absolute left-2.5 top-2.5 border-border/70 bg-background/85 text-[10px] backdrop-blur-sm"
        >
          {CATEGORY_LABEL[idea.category]}
          {idea.withSofia ? " • com a Sofia" : ""}
        </Badge>
        <span className="absolute right-2.5 top-2.5 rounded-md border border-border/70 bg-background/85 px-2 py-0.5 font-mono text-xs font-bold text-foreground backdrop-blur-sm">
          {formatUsdCompact(idea.priceUsd)}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h4 className="font-display text-sm font-bold text-foreground">{idea.title}</h4>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{idea.description}</p>
          <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">
            {idea.durationDays > 0
              ? `${idea.durationDays} dia(s)`
              : "Compra imediata • vai pro Patrimônio"}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            className="h-7 flex-1 text-xs"
            disabled={personalCashUsd < idea.priceUsd}
            onClick={() => onBuy(idea, "personal")}
          >
            {personalCashUsd < idea.priceUsd ? "Saldo insuficiente" : "Pagar do pessoal"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 flex-1 text-xs"
            onClick={() => onBuy(idea, "group")}
          >
            Pagar pela Space
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PersonalLifePanel({
  personal,
  groupCashUsd,
  generating,
  searching,
  resolvingPhotos,
  searchResults,
  lastSearchQuery,
  aiAvailable,
  onGenerateIdeas,
  onSearchMarket,
  onClearSearch,
  onBuyIdea,
  onSellAsset,
  onRefreshPhotos,
  onUpdateAssetPhoto,
  onTransfer,
}: PersonalLifePanelProps) {
  const [transferInput, setTransferInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [viewingAsset, setViewingAsset] = useState<PersonalAsset | null>(null);
  const [customPhotoUrl, setCustomPhotoUrl] = useState("");

  const ongoing = personal.activities.filter((a) => a.status === "ongoing");
  const doneActs = personal.activities.filter((a) => a.status === "done");
  const totalAssetsUsd = personal.assets.reduce((sum, a) => sum + a.priceUsd, 0);
  const missingPhotosCount = personal.assets.filter((a) => !a.imageUrl).length;

  const submitSearch = () => {
    const q = searchInput.trim();
    if (q.length < 2 || searching || !aiAvailable) return;
    onSearchMarket(q);
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Personal Cash + Universal Open-World Search */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 md:col-span-1">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-rose-300">
            <Wallet className="h-3.5 w-3.5" /> Caixa Pessoal do Ryan
          </p>
          <p
            className={`mt-1 font-display text-3xl font-bold ${
              personal.cashUsd < 0 ? "text-destructive" : "text-foreground"
            }`}
          >
            {formatUsdCompact(personal.cashUsd)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Separado do caixa da Space Group ({formatUsdCompact(groupCashUsd)}).
          </p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(transferInput.replace(/[^0-9.]/g, ""));
              if (Number.isFinite(n) && n > 0) {
                onTransfer(n);
                setTransferInput("");
              }
            }}
          >
            <Input
              value={transferInput}
              onChange={(e) => setTransferInput(e.target.value)}
              placeholder="Retirar da Space (US$)"
              inputMode="decimal"
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-8 text-xs">
              Retirar
            </Button>
          </form>
        </div>

        <div className="rounded-xl border border-border bg-card/85 p-4 md:col-span-2">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            <Search className="h-3.5 w-3.5" /> Mercado Livre Global • Sem Limites
          </p>
          <h2 className="font-display text-lg font-bold text-foreground">
            Pesquise qualquer coisa do mundo e compre
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Carros, mansões, ilhas, relógios, jatinhos, iates, obras de arte, motos, viagens ou
            qualquer programa com a Sofia — a IA traz preço real e foto real na hora.
          </p>

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch();
            }}
          >
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              disabled={searching || !aiAvailable}
              placeholder="Ex.: Ferrari LaFerrari, Rolex Daytona, mansão em Miami, ilha nas Maldivas, Boeing 747 VIP..."
              className="h-9 flex-1 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              disabled={searching || !aiAvailable || searchInput.trim().length < 2}
              className="h-9 gap-1.5 px-4 text-xs"
            >
              {searching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              {searching ? "Buscando..." : "Pesquisar"}
            </Button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3 w-3 text-primary" /> Ou peça ideias:
            </span>
            {FOCUS_OPTIONS.map((f) => (
              <Button
                key={f.label}
                size="sm"
                variant="outline"
                disabled={generating || !aiAvailable}
                onClick={() => onGenerateIdeas(f.focus)}
                className="h-7 gap-1 px-2.5 text-[11px]"
              >
                {generating ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {f.label}
              </Button>
            ))}
          </div>
          {!aiAvailable && (
            <p className="mt-2 text-[11px] text-gold">
              Conecte uma chave de IA em &quot;Chaves IA&quot; para pesquisar e gerar ideias.
            </p>
          )}
        </div>
      </div>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
              Resultados para &quot;{lastSearchQuery}&quot; ({searchResults.length})
            </h3>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 text-xs text-muted-foreground"
              onClick={onClearSearch}
            >
              <X className="h-3.5 w-3.5" /> Limpar busca
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {searchResults.map((item) => (
              <PurchaseCard
                key={item.id}
                idea={item}
                personalCashUsd={personal.cashUsd}
                onBuy={onBuyIdea}
              />
            ))}
          </div>
        </section>
      )}

      {/* AI Concierge Ideas */}
      {personal.ideas.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Sugestões do Concierge IA ({personal.ideas.length})
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {personal.ideas.map((idea) => (
              <PurchaseCard
                key={idea.id}
                idea={idea}
                personalCashUsd={personal.cashUsd}
                onBuy={onBuyIdea}
              />
            ))}
          </div>
        </section>
      )}

      {/* Ongoing Trips & Activities */}
      {ongoing.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Rolando agora ({ongoing.length})
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {ongoing.map((a) => (
              <div key={a.id} className="rounded-xl border border-rose-400/30 bg-card/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
                    {a.category === "viagem" ? (
                      <Plane className="h-4 w-4 text-primary" />
                    ) : (
                      <Heart className="h-4 w-4 text-rose-300" />
                    )}
                    {a.title}
                  </h4>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatUsdCompact(a.priceUsd)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>
                      Dia {a.progressDays} de {a.durationDays}
                    </span>
                    <span className="font-mono">
                      {Math.floor((a.progressDays / a.durationDays) * 100)}%
                    </span>
                  </div>
                  <Progress value={(a.progressDays / a.durationDays) * 100} className="h-1.5" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Owned Luxury Assets Visual Gallery */}
      <section className="rounded-xl border border-border bg-card/85 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-gold">
              <Gem className="h-3.5 w-3.5" /> Patrimônio Pessoal ({personal.assets.length})
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Valor total da coleção:{" "}
              <span className="font-mono font-bold text-foreground">
                {formatUsdCompact(totalAssetsUsd)}
              </span>
            </p>
          </div>
          {personal.assets.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={resolvingPhotos}
              onClick={onRefreshPhotos}
              className="h-8 gap-1.5 text-xs"
            >
              {resolvingPhotos ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {resolvingPhotos
                ? "Buscando fotos..."
                : missingPhotosCount > 0
                  ? `Buscar fotos (${missingPhotosCount})`
                  : "Atualizar fotos"}
            </Button>
          )}
        </div>

        {personal.assets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            Nada comprado ainda. Pesquise qualquer carro, mansão, relógio, iate ou jatinho acima
            para montar sua coleção com fotos reais.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {personal.assets.map((asset) => (
              <div
                key={asset.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-background/60 transition-all hover:border-gold/50"
              >
                <button
                  type="button"
                  onClick={() => {
                    setViewingAsset(asset);
                    setCustomPhotoUrl(asset.imageUrl ?? "");
                  }}
                  className="relative block w-full overflow-hidden text-left"
                >
                  <ItemPhoto
                    src={asset.imageUrl}
                    alt={asset.name}
                    loading={resolvingPhotos && !asset.imageUrl}
                    className="h-44 w-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-2.5 top-2.5 rounded-md border border-border/70 bg-background/85 px-2 py-0.5 font-mono text-xs font-bold text-foreground backdrop-blur-sm">
                    {formatUsdCompact(asset.priceUsd)}
                  </span>
                  <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                    <Expand className="h-3 w-3" /> Ampliar
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <h4 className="font-display text-sm font-bold text-foreground">{asset.name}</h4>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      Adquirido em {formatSimDate(asset.acquiredAt)}
                    </p>
                    {asset.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                        {asset.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/50 pt-2.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setViewingAsset(asset);
                        setCustomPhotoUrl(asset.imageUrl ?? "");
                      }}
                    >
                      <Camera className="h-3 w-3" /> Foto
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-emerald"
                      onClick={() => onSellAsset(asset.id)}
                      title={`Vender por 78% (${formatUsdCompact(Math.round(asset.priceUsd * 0.78))})`}
                    >
                      <DollarSign className="h-3 w-3" /> Vender (
                      {formatUsdCompact(Math.round(asset.priceUsd * 0.78))})
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personal Ledger & Memories */}
      <section className="rounded-xl border border-border bg-card/80 p-4">
        <h3 className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Extrato pessoal & memórias
        </h3>
        {personal.ledger.length === 0 && doneActs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Sem movimentações pessoais ainda.</p>
        ) : (
          <ul className="max-h-64 divide-y divide-border/50 overflow-y-auto">
            {personal.ledger.slice(0, 30).map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{t.title}</p>
                  <p className="text-muted-foreground">{formatSimDate(t.simDate)}</p>
                </div>
                <span
                  className={`shrink-0 font-mono ${
                    t.amountUsd >= 0 ? "text-emerald" : "text-destructive"
                  }`}
                >
                  {t.amountUsd >= 0 ? "+" : ""}
                  {formatUsdCompact(t.amountUsd)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Fullscreen Photo & Custom URL Modal */}
      <Dialog open={viewingAsset !== null} onOpenChange={(open) => !open && setViewingAsset(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">{viewingAsset?.name}</DialogTitle>
            <DialogDescription>
              {viewingAsset
                ? `${formatUsdCompact(viewingAsset.priceUsd)} • adquirido em ${formatSimDate(viewingAsset.acquiredAt)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {viewingAsset && (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-lg border border-border">
                <ItemPhoto
                  src={viewingAsset.imageUrl}
                  alt={viewingAsset.name}
                  className="max-h-[420px] w-full"
                />
              </div>
              {viewingAsset.description && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {viewingAsset.description}
                </p>
              )}
              <form
                className="flex gap-2 border-t border-border/60 pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = customPhotoUrl.trim();
                  if (!trimmed.startsWith("https://")) return;
                  onUpdateAssetPhoto(viewingAsset.id, trimmed);
                  setViewingAsset({ ...viewingAsset, imageUrl: trimmed });
                }}
              >
                <Input
                  value={customPhotoUrl}
                  onChange={(e) => setCustomPhotoUrl(e.target.value)}
                  placeholder="Colar URL HTTPS de outra foto (opcional)..."
                  className="h-8 flex-1 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={!customPhotoUrl.trim().startsWith("https://")}
                  className="h-8 text-xs"
                >
                  Salvar foto
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
