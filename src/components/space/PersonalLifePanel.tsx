import { useState } from "react";
import { Gem, Heart, Loader2, Plane, Sparkles, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { formatSimDate } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import type { PersonalCategory, PersonalIdea, PersonalLife } from "@/lib/types";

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
  aiAvailable: boolean;
  onGenerateIdeas: (focus: string) => void;
  onBuyIdea: (idea: PersonalIdea, payFrom: "personal" | "group") => void;
  onTransfer: (amountUsd: number) => void;
}

export function PersonalLifePanel({
  personal,
  groupCashUsd,
  generating,
  aiAvailable,
  onGenerateIdeas,
  onBuyIdea,
  onTransfer,
}: PersonalLifePanelProps) {
  const [transferInput, setTransferInput] = useState("");
  const ongoing = personal.activities.filter((a) => a.status === "ongoing");
  const doneActs = personal.activities.filter((a) => a.status === "done");

  return (
    <div className="space-y-5">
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

        <div className="rounded-xl border border-border bg-card/80 p-4 md:col-span-2">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Concierge IA
          </p>
          <h2 className="font-display text-lg font-bold text-foreground">
            O que fazer com a grana hoje?
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            A IA inventa ideias na hora, com preços coerentes com o seu patrimônio e o clima com a
            Sofia. Também dá pra combinar direto no chat com ela ou com o Axion.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {FOCUS_OPTIONS.map((f) => (
              <Button
                key={f.label}
                size="sm"
                variant="outline"
                disabled={generating || !aiAvailable}
                onClick={() => onGenerateIdeas(f.focus)}
                className="h-8 gap-1.5 text-xs"
              >
                {generating ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {f.label}
              </Button>
            ))}
          </div>
          {!aiAvailable && (
            <p className="mt-2 text-[11px] text-gold">Conecte uma chave de IA para gerar ideias.</p>
          )}
        </div>
      </div>

      {personal.ideas.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Ideias da IA ({personal.ideas.length})
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {personal.ideas.map((idea) => (
              <div key={idea.id} className="rounded-xl border border-border bg-card/80 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="mb-1 text-[10px]">
                      {CATEGORY_LABEL[idea.category]}
                      {idea.withSofia ? " • com a Sofia" : ""}
                    </Badge>
                    <h4 className="font-display text-sm font-bold text-foreground">{idea.title}</h4>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-bold text-foreground">
                    {formatUsdCompact(idea.priceUsd)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{idea.description}</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                  {idea.durationDays > 0 ? `${idea.durationDays} dia(s)` : "Compra imediata"}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    disabled={personal.cashUsd < idea.priceUsd}
                    onClick={() => onBuyIdea(idea, "personal")}
                  >
                    {personal.cashUsd < idea.priceUsd ? "Saldo insuficiente" : "Pagar do pessoal"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => onBuyIdea(idea, "group")}
                  >
                    Pagar pela Space
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {ongoing.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Rolando agora ({ongoing.length})
          </h3>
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
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card/80 p-4">
          <h3 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <Gem className="h-3.5 w-3.5 text-gold" /> Patrimônio pessoal ({personal.assets.length})
          </h3>
          {personal.assets.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nada comprado ainda.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {personal.assets.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-2 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{a.name}</p>
                    <p className="text-muted-foreground">{formatSimDate(a.acquiredAt)}</p>
                  </div>
                  <span className="font-mono text-foreground">{formatUsdCompact(a.priceUsd)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card/80 p-4">
          <h3 className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Extrato pessoal & memórias
          </h3>
          {personal.ledger.length === 0 && doneActs.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sem movimentações pessoais ainda.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-border/50 overflow-y-auto">
              {personal.ledger.slice(0, 25).map((t) => (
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
      </div>
    </div>
  );
}
