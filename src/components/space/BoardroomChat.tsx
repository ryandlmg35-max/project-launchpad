import { useEffect, useRef, useState } from "react";
import { Bot, Heart, Loader2, Lock, Send, ShieldAlert, Sparkles, Trash2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BoardChatMessage, ChatChannelId } from "@/lib/types";

interface BoardroomChatProps {
  groupName: string;
  activeChannel: ChatChannelId;
  onSelectChannel: (channel: ChatChannelId) => void;
  threads: Record<ChatChannelId, BoardChatMessage[]>;
  sendingChannel: ChatChannelId | null;
  onSendMessage: (channel: ChatChannelId, message: string) => void;
  onResetChannel: (channel: ChatChannelId) => void;
}

interface ChannelMeta {
  id: ChatChannelId;
  name: string;
  roleLabel: string;
  badgeText: string;
  description: string;
  placeholder: string;
  quickPrompts: string[];
  accentBorder: string;
  accentBg: string;
  accentText: string;
}

const CHANNELS: readonly ChannelMeta[] = [
  {
    id: "axion",
    name: "Axion",
    roleLabel: "Braço Direito & Fixer",
    badgeText: "LINHA CRIPTOGRAFADA • BASTIDORES",
    description:
      "Operações pesadas de bastidores, dossiês de concorrentes, pressão hostil em M&A e contenção de crises.",
    placeholder: "Dê uma ordem direta ao Axion (bastidores, rivais, lobby, pressão em M&A)...",
    quickPrompts: [
      "Axion, monta um dossiê sobre a Disney e a Meta pra derrubar o valor delas antes da nossa oferta.",
      "Preciso abafar a investigação antitruste sem sujar o nome da Space Group. Qual é o plano?",
      "Vaza uma pauta estratégica na imprensa para pressionar o CEO da Apple a sentar na mesa comigo.",
      "Quero neutralizar o maior rival da Space Esports no mundial de Free Fire e CS.",
    ],
    accentBorder: "border-gold/45",
    accentBg: "bg-gold/15",
    accentText: "text-gold",
  },
  {
    id: "sofia",
    name: "Sofia",
    roleLabel: "Esposa & Co-CEO",
    badgeText: "PRIVADO • CO-CEO DA SPACE GROUP",
    description:
      "Sua esposa, parceira no império e Co-CEO da holding — negócios bilionários ou conversa a sós.",
    placeholder: "Fale qualquer coisa com a Sofia (império, divisões ou clima a sós)...",
    quickPrompts: [
      "Amor, fecha a porta da sala — esquece as reuniões por 10 minutos e vem conversar comigo.",
      "Sofia, qual divisão você acha que a gente deve escalar primeiro pra passar a Apple?",
      "Hoje a noite é nossa na cobertura pra comemorar o crescimento da Space Group. O que você planejou?",
      "Como estão os números da Space Moda e da Space Bebidas sob o seu olhar de Co-CEO?",
    ],
    accentBorder: "border-rose-400/45",
    accentBg: "bg-rose-500/15",
    accentText: "text-rose-300",
  },
  {
    id: "boardroom",
    name: "Conselho Executivo",
    roleLabel: "CFO • M&A • CEOs de Divisão",
    badgeText: "SALA DE GUERRA • DIRETORIA",
    description:
      "Reunião formal com o CFO, VP de M&A e os CEOs das suas divisões para estratégia consolidada.",
    placeholder: "Converse com toda a diretoria executiva da Space Group...",
    quickPrompts: [
      "Como dominar os mundiais de Free Fire, LoL, CS, Dota 2 e R6 integrando Netflix, SBT Games e Space Drinks?",
      "Qual é o plano mais rápido para a Space Group passar a Apple e assumir o #1 mundial?",
      "Crie uma campanha cruzando Space Esports, Warriors, Cowboys, Arsenal e Space Wear.",
      "Qual empresa global devemos negociar agora para multiplicar nossas sinergias?",
    ],
    accentBorder: "border-primary/45",
    accentBg: "bg-primary/15",
    accentText: "text-primary",
  },
];

function ChannelAvatar({ id, size = "md" }: { id: ChatChannelId; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  if (id === "axion") {
    return (
      <div
        className={`flex ${dim} shrink-0 items-center justify-center rounded-xl border border-gold/50 bg-gold/15 text-gold`}
      >
        <ShieldAlert className="h-4 w-4" />
      </div>
    );
  }
  if (id === "sofia") {
    return (
      <div
        className={`flex ${dim} shrink-0 items-center justify-center rounded-xl border border-rose-400/50 bg-rose-500/15 text-rose-300`}
      >
        <Heart className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div
      className={`flex ${dim} shrink-0 items-center justify-center rounded-xl border border-primary/50 bg-primary/15 text-primary`}
    >
      <Bot className="h-4 w-4" />
    </div>
  );
}

export function BoardroomChat({
  groupName,
  activeChannel,
  onSelectChannel,
  threads,
  sendingChannel,
  onSendMessage,
  onResetChannel,
}: BoardroomChatProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const currentMeta = CHANNELS.find((c) => c.id === activeChannel) ?? CHANNELS[0]!;
  const messages = threads[activeChannel] ?? [];
  const isSending = sendingChannel === activeChannel;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChannel, messages.length, isSending]);

  const submit = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || isSending) return;
    onSendMessage(activeChannel, cleaned);
    setInput("");
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Contacts Rail */}
      <aside className="space-y-2.5 rounded-xl border border-border bg-card/90 p-3.5 lg:col-span-4">
        <div className="flex items-center justify-between px-1 pb-1">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
              Space Direct • Canais IA
            </p>
            <h2 className="font-display text-base font-bold text-foreground">
              Contatos de Confiança
            </h2>
          </div>
          <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
            <Lock className="mr-1 h-3 w-3 text-emerald" />3 canais
          </Badge>
        </div>

        <div className="space-y-2">
          {CHANNELS.map((ch) => {
            const active = ch.id === activeChannel;
            const chMessages = threads[ch.id] ?? [];
            const lastMsg = chMessages[chMessages.length - 1];

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChannel(ch.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? `${ch.accentBorder} ${ch.accentBg}`
                    : "border-border/70 bg-background/50 hover:border-border hover:bg-muted/40"
                }`}
              >
                <ChannelAvatar id={ch.id} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-display text-sm font-bold text-foreground">
                      {ch.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {chMessages.length} msg
                    </span>
                  </div>
                  <p className={`font-mono text-[10px] font-medium ${ch.accentText}`}>
                    {ch.roleLabel}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {lastMsg?.content ?? ch.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Todos os canais conhecem em tempo real suas <strong>divisões</strong>,{" "}
          <strong>CEOs</strong>, <strong>empresas adquiridas</strong>,{" "}
          <strong>posição no ranking mundial</strong> e <strong>crises ativas</strong> da{" "}
          {groupName}.
        </div>
      </aside>

      {/* Right Active Conversation Window */}
      <div
        className={`flex flex-col overflow-hidden rounded-xl border ${currentMeta.accentBorder} bg-card/90 lg:col-span-8`}
      >
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-background/60 p-4">
          <div className="flex items-center gap-3">
            <ChannelAvatar id={currentMeta.id} size="md" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-foreground">
                  {currentMeta.name}
                </h3>
                <Badge
                  variant="outline"
                  className={`${currentMeta.accentBorder} ${currentMeta.accentBg} font-mono text-[10px] ${currentMeta.accentText}`}
                >
                  <Sparkles className="mr-1 h-3 w-3" />
                  {currentMeta.badgeText}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{currentMeta.description}</p>
            </div>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => onResetChannel(currentMeta.id)}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
            title="Limpar conversa deste canal"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar
          </Button>
        </div>

        {/* Quick Prompts */}
        <div className="flex flex-wrap gap-1.5 border-b border-border/60 bg-background/30 px-4 py-2.5">
          {currentMeta.quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isSending}
              onClick={() => submit(q)}
              className="rounded-full border border-border bg-card/85 px-3 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="h-[440px] space-y-4 overflow-y-auto p-4">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : ""}`}
              >
                {isUser ? (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/20 text-primary">
                    <User className="h-4 w-4" />
                  </div>
                ) : (
                  <ChannelAvatar id={currentMeta.id} size="sm" />
                )}

                <div
                  className={`max-w-[82%] rounded-xl border px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? "border-primary/35 bg-primary/15 text-foreground"
                      : `${currentMeta.accentBorder} bg-background/75 text-foreground/95`
                  }`}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-mono font-semibold ${
                        isUser ? "text-primary" : currentMeta.accentText
                      }`}
                    >
                      {msg.speaker}
                    </span>
                    {msg.aiMeta?.keySlotUsed && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {msg.aiMeta.keySlotUsed}
                        {msg.aiMeta.rotationsTriggered > 0 ? " (Failover)" : ""}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className={`h-4 w-4 animate-spin ${currentMeta.accentText}`} />
              {currentMeta.name} está digitando...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          className="flex gap-2 border-t border-border/80 bg-background/60 p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            placeholder={currentMeta.placeholder}
            className="flex-1"
          />
          <Button type="submit" disabled={isSending || !input.trim()} className="gap-1.5">
            <Send className="h-4 w-4" />
            Enviar
          </Button>
        </form>
      </div>
    </div>
  );
}
