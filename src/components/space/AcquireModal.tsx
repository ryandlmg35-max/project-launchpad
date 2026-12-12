import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Globe2,
  Handshake,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  ShoppingBag,
  TrendingUp,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { negotiateAcquisition } from "@/lib/ai-simulation.functions";
import { formatRank, formatUsdCompact, translateCountry } from "@/lib/format";
import { simulateAcquisitionImpact } from "@/lib/valuation-math";
import type {
  AcquiredCompany,
  GlobalCompany,
  NegotiationMessage,
  NegotiationTurnResult,
  SpaceCoreConfig,
} from "@/lib/types";

interface AcquireModalProps {
  company: GlobalCompany | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  core: SpaceCoreConfig;
  currentAcquisitions: AcquiredCompany[];
  globalCompanies: GlobalCompany[];
  totalTop100MarketCapUsd: number;
  absorbFullAcquisitions: boolean;
  spaceGroupRank: number;
  spaceGroupMarketCapUsd: number;
  reputationScore: number;
  eventImpactPercent: number;
  apiKeys: string[];
  onConfirm: (company: GlobalCompany, ownershipPercent: number, dealMarketCapUsd: number) => void;
}

const PRESET_STAKES = [
  { label: "10%", value: 10 },
  { label: "25%", value: 25 },
  { label: "51% Controle", value: 51 },
  { label: "75%", value: 75 },
  { label: "100% Monopólio", value: 100 },
];

const MOOD_BADGE: Record<NegotiationTurnResult["mood"], { label: string; cls: string }> = {
  receptivo: { label: "Receptivo", cls: "border-emerald/40 bg-emerald/15 text-emerald" },
  cauteloso: { label: "Cauteloso", cls: "border-primary/40 bg-primary/15 text-primary" },
  duro: { label: "Negociação Dura", cls: "border-gold/40 bg-gold/15 text-gold" },
  hostil: {
    label: "Resistência Hostil",
    cls: "border-destructive/40 bg-destructive/15 text-destructive",
  },
  acordo_fechado: {
    label: "ACORDO APROVADO!",
    cls: "border-emerald/60 bg-emerald/25 text-emerald",
  },
};

export function AcquireModal({
  company,
  open,
  onOpenChange,
  core,
  currentAcquisitions,
  globalCompanies,
  totalTop100MarketCapUsd,
  absorbFullAcquisitions,
  spaceGroupRank,
  spaceGroupMarketCapUsd,
  reputationScore,
  eventImpactPercent,
  apiKeys,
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
  const [mode, setMode] = useState<"negotiate" | "direct">("negotiate");
  const [stakePercent, setStakePercent] = useState<number>(100);
  const [customBillions, setCustomBillions] = useState<string>("");

  // AI Negotiation state
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<NegotiationMessage[]>([]);
  const [lastTurn, setLastTurn] = useState<NegotiationTurnResult | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const callNegotiate = useServerFn(negotiateAcquisition);

  useEffect(() => {
    if (!company || !open) return;
    setStakePercent(Math.max(minStake, 100));
    setCustomBillions((company.marketCapUsd / 1e9).toFixed(2));
    setMode("negotiate");
    setChatInput("");
    setLastTurn(null);
    setMessages([
      {
        id: "neg-init",
        role: "system",
        speaker: "Mesa Confidencial de M&A",
        content: `Sala de negociação aberta com o Conselho da ${company.name} (Market Cap oficial: ${formatUsdCompact(company.marketCapUsd)}). Defina sua oferta abaixo e faça seu pitch ao CEO/Conselho — ou use a aba "Compra Direta" para fechar imediatamente a valor de mercado.`,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, [company, open, minStake]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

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
      eventImpactPercent,
    );
  }, [
    core,
    currentAcquisitions,
    effectiveTarget,
    stakePercent,
    globalCompanies,
    totalTop100MarketCapUsd,
    absorbFullAcquisitions,
    eventImpactPercent,
  ]);

  const negotiateMutation = useMutation({
    mutationFn: (pitch: string) => {
      if (!company) throw new Error("No company selected");
      return callNegotiate({
        data: {
          core,
          acquisitions: currentAcquisitions,
          target: company,
          spaceGroupRank,
          spaceGroupMarketCapUsd,
          reputationScore,
          offerValuationUsd: effectiveMarketCapUsd,
          offerPercent: stakePercent,
          userMessage: pitch,
          history: messages,
          apiKeys: apiKeys.length > 0 ? apiKeys : undefined,
        },
      });
    },
    onSuccess: (res) => {
      setLastTurn(res);
      setMessages((prev) => [
        ...prev,
        {
          id: `cp-${Date.now()}`,
          role: "counterparty",
          speaker: res.counterpartyName,
          content: res.reply,
          timestamp: new Date().toISOString(),
          offerValuationUsd: res.counterValuationUsd,
          offerPercent: res.counterPercent,
        },
      ]);
    },
  });

  if (!company || !effectiveTarget || !simulation) return null;

  const sendPitch = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || negotiateMutation.isPending) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        role: "user",
        speaker: `CEO — ${core.groupName}`,
        content: cleaned,
        timestamp: new Date().toISOString(),
        offerValuationUsd: effectiveMarketCapUsd,
        offerPercent: stakePercent,
      },
    ]);
    setChatInput("");
    negotiateMutation.mutate(cleaned);
  };

  const quickPitches = [
    `Queremos comprar ${stakePercent}% por ${formatUsdCompact(effectiveMarketCapUsd)} integrando vocês ao ecossistema Netflix, Marvel, Instagram, WhatsApp e nossos times (Warriors, Cowboys, Arsenal).`,
    "Podemos fechar com desconto estratégico garantindo distribuição global gratuita no Instagram, WhatsApp e estádios da Space Group.",
    "Se o Conselho recusar, vamos lançar uma oferta hostil direto aos acionistas hoje mesmo.",
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto border-primary/30 bg-card text-foreground">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-primary/40 bg-primary/15 font-mono text-[10px] text-primary">
              MESA DE M&amp;A • {core.groupName.toUpperCase()}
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
          <DialogTitle className="mt-1 font-display text-2xl font-bold">
            Adquirir {company.name}
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
            <span>{company.sector}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Globe2 className="h-3 w-3" />
              {translateCountry(company.country)}
            </span>
            <span>•</span>
            <span className="font-mono text-foreground">
              Market Cap: {formatUsdCompact(company.marketCapUsd)}
            </span>
          </DialogDescription>
        </DialogHeader>

        {/* Shared Offer Terms Controls */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background/50 p-3.5 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Participação Desejada</Label>
              <span className="font-mono text-sm font-bold text-primary tabular-nums">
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
            <div className="flex flex-wrap gap-1">
              {PRESET_STAKES.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  disabled={preset.value < minStake}
                  onClick={() => setStakePercent(preset.value)}
                  className={`rounded border px-2 py-0.5 text-[10px] transition-colors ${
                    stakePercent === preset.value
                      ? "border-primary bg-primary/20 font-semibold text-primary"
                      : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deal-val" className="text-xs">
              Valuation da Oferta (US$ Bilhões)
            </Label>
            <Input
              id="deal-val"
              type="number"
              step="0.1"
              min="0.01"
              value={customBillions}
              onChange={(e) => setCustomBillions(e.target.value)}
              className="h-9 font-mono text-sm"
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Projeção de Rank:</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-gold">
                {formatRank(simulation.currentRank)}
                <ArrowRight className="h-3 w-3" />
                {simulation.projectedRank === 1 && <Crown className="h-3 w-3" />}
                {formatRank(simulation.projectedRank)}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Switcher: Live AI Negotiation vs Direct Buy */}
        <Tabs value={mode} onValueChange={(v) => setMode(v as "negotiate" | "direct")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="negotiate" className="gap-1.5 text-xs">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              Negociar com CEO / Conselho (IA)
            </TabsTrigger>
            <TabsTrigger value="direct" className="gap-1.5 text-xs">
              <ShoppingBag className="h-3.5 w-3.5 text-gold" />
              Compra Direta a Mercado
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: LIVE AI NEGOTIATION */}
          <TabsContent value="negotiate" className="mt-3 space-y-3">
            {lastTurn && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`font-mono text-[10px] ${MOOD_BADGE[lastTurn.mood].cls}`}
                  >
                    {MOOD_BADGE[lastTurn.mood].label}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">{lastTurn.keyObjection}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Acordo {lastTurn.dealProgress}%
                  </span>
                  <div className="w-20">
                    <Progress value={lastTurn.dealProgress} className="h-1.5" />
                  </div>
                </div>
              </div>
            )}

            {/* Chat Feed */}
            <div className="h-[220px] space-y-2.5 overflow-y-auto rounded-lg border border-border bg-background/50 p-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border p-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-8 border-primary/35 bg-primary/15 text-foreground"
                      : m.role === "counterparty"
                        ? "mr-8 border-gold/30 bg-card text-foreground"
                        : "border-border/60 bg-muted/40 text-muted-foreground"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-primary">{m.speaker}</span>
                    {m.offerValuationUsd && (
                      <span className="text-muted-foreground">
                        {m.offerPercent}% @ {formatUsdCompact(m.offerValuationUsd)}
                      </span>
                    )}
                  </div>
                  <p>{m.content}</p>
                </div>
              ))}
              {negotiateMutation.isPending && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Conselho da {company.name} deliberando sua proposta...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Persuasion Chips */}
            <div className="flex flex-wrap gap-1.5">
              {quickPitches.map((pitch, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={negotiateMutation.isPending}
                  onClick={() => sendPitch(pitch)}
                  className="rounded-md border border-border bg-muted/40 px-2.5 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {idx === 0
                    ? "Pitch: Sinergia Ecossistema Space"
                    : idx === 1
                      ? "Pitch: Desconto por Mídia Global"
                      : "Pressão: Oferta Hostil"}
                </button>
              ))}
            </div>

            {/* Pitch Input */}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                sendPitch(chatInput);
              }}
            >
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={negotiateMutation.isPending}
                placeholder={`Fale com o CEO da ${company.name} para negociar preço e controle...`}
                className="flex-1 text-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={negotiateMutation.isPending || !chatInput.trim()}
                className="gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                Propor
              </Button>
            </form>

            {/* Counter-offer / Sign Deal Bar */}
            {lastTurn && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald/40 bg-emerald/10 p-3">
                <div className="text-xs">
                  <p className="font-mono text-[10px] uppercase text-emerald">
                    {lastTurn.dealApproved
                      ? "TERMOS APROVADOS PELO CONSELHO"
                      : "CONTRAPROPOSTA NA MESA"}
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-foreground">
                    {lastTurn.counterPercent}% por {formatUsdCompact(lastTurn.counterValuationUsd)}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    const finalPct = lastTurn.counterPercent;
                    const finalVal = lastTurn.counterValuationUsd;
                    onConfirm({ ...company, marketCapUsd: finalVal }, finalPct, finalVal);
                    onOpenChange(false);
                  }}
                  className="gap-1.5 bg-emerald text-background hover:bg-emerald/90"
                >
                  {lastTurn.dealApproved ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Handshake className="h-4 w-4" />
                  )}
                  {lastTurn.dealApproved
                    ? "Assinar Contrato & Incorporar"
                    : "Aceitar Contraproposta"}
                </Button>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: DIRECT MARKET BUY */}
          <TabsContent value="direct" className="mt-3 space-y-3">
            <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                  Impacto na Space Group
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
                      Sobe {simulation.rankGain}{" "}
                      {simulation.rankGain === 1 ? "posição" : "posições"}
                    </p>
                  )}
                </div>
              </div>

              {stakePercent >= 100 && (
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-gold" />
                  Aquisição de 100% destrava prêmio máximo de controle (+8,5%) e absorve a empresa
                  como subsidiária integral.
                </p>
              )}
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
                Comprar Agora ({stakePercent}%)
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
