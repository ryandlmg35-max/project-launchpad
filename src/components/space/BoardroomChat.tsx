import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Bot,
  Heart,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatUsdCompact } from "@/lib/format";
import { moodLabel } from "@/lib/primitives";
import type { BoardChatMessage, ChatChannelId, RelationshipMeters } from "@/lib/types";

interface BoardroomChatProps {
  groupName: string;
  activeChannel: ChatChannelId;
  onSelectChannel: (channel: ChatChannelId) => void;
  threads: Record<ChatChannelId, BoardChatMessage[]>;
  sendingChannel: ChatChannelId | null;
  onSendMessage: (channel: ChatChannelId, message: string) => void;
  onResetChannel: (channel: ChatChannelId) => void;
  unread?: Partial<Record<ChatChannelId, number>> | undefined;
  relationships?: RelationshipMeters | undefined;
  allowProactive?: Record<ChatChannelId, boolean> | undefined;
  onToggleProactive?: ((channel: ChatChannelId) => void) | undefined;
}

interface ChannelMeta {
  id: ChatChannelId;
  name: string;
  roleLabel: string;
  badgeText: string;
  description: string;
  placeholder: string;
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
    placeholder: "Escreva livremente para o Axion...",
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
    placeholder: "Escreva livremente para a Sofia...",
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
      "Reunião direta com o CFO, VP de M&A e os CEOs das divisões sobre a situação atual da holding.",
    placeholder: "Escreva livremente para o Conselho Executivo...",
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
  unread,
  relationships,
  allowProactive,
  onToggleProactive,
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
            const relScore = relationships
              ? ch.id === "sofia"
                ? relationships.sofiaMood
                : ch.id === "axion"
                  ? relationships.axionLoyalty
                  : relationships.boardConfidence
              : null;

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
                      {(unread?.[ch.id] ?? 0) > 0 ? (
                        <span className="rounded-full bg-primary px-1.5 py-0.5 font-bold text-primary-foreground">
                          {unread?.[ch.id]} nova(s)
                        </span>
                      ) : (
                        `${chMessages.length} msg`
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-mono text-[10px] font-medium ${ch.accentText}`}>
                      {ch.roleLabel}
                    </p>
                    {relScore !== null && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {relScore}% • {moodLabel(relScore)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {lastMsg?.content ?? ch.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Sem falas pré-programadas: <strong>Axion</strong>, <strong>Sofia</strong> e o{" "}
          <strong>Conselho</strong> reagem ao vivo ao que você conversa e também podem mandar
          mensagens espontâneas quando algo acontece no mundo da {groupName}.
        </div>
      </aside>

      {/* Right Active Conversation Window */}
      <div
        className={`flex flex-col overflow-hidden rounded-xl border ${currentMeta.accentBorder} bg-card/90 lg:col-span-8`}
      >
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

          <div className="flex items-center gap-1.5">
            {allowProactive && onToggleProactive && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onToggleProactive(currentMeta.id)}
                className={`h-8 gap-1.5 text-xs ${
                  allowProactive[currentMeta.id]
                    ? "border-emerald/40 bg-emerald/10 text-emerald hover:bg-emerald/20"
                    : "text-muted-foreground"
                }`}
                title={
                  allowProactive[currentMeta.id]
                    ? "Clique para silenciar mensagens espontâneas neste canal"
                    : "Silenciado: só fala quando você chama (ou emergência crítica)"
                }
              >
                {allowProactive[currentMeta.id] ? (
                  <>
                    <Bell className="h-3.5 w-3.5" />
                    Espontâneas: ON
                  </>
                ) : (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    Só quando chamar
                  </>
                )}
              </Button>
            )}
            {messages.length > 0 && (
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
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="h-[480px] space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && !isSending && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <ChannelAvatar id={currentMeta.id} size="md" />
              <p className="mt-3 font-display text-base font-semibold text-foreground">
                Canal aberto com {currentMeta.name}
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Digite qualquer coisa abaixo para iniciar a conversa ao vivo — a IA responde 100% no
                contexto real da {groupName} neste momento.
              </p>
            </div>
          )}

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
                      {msg.proactive ? " • mandou por conta própria" : ""}
                    </span>
                    {msg.aiMeta?.keySlotUsed && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {msg.aiMeta.keySlotUsed}
                        {msg.aiMeta.rotationsTriggered > 0 ? " (Failover)" : ""}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.actionNotes && msg.actionNotes.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {msg.actionNotes.map((note) => (
                        <div
                          key={note}
                          className="rounded-md border border-primary/40 bg-primary/10 px-2 py-1 font-mono text-[11px] text-primary"
                        >
                          ⚙ {note}
                        </div>
                      ))}
                    </div>
                  )}
                  {typeof msg.cashDeltaUsd === "number" && msg.cashDeltaUsd !== 0 && (
                    <div
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        msg.cashDeltaUsd > 0
                          ? "border-emerald/40 bg-emerald/15 text-emerald"
                          : "border-destructive/40 bg-destructive/15 text-destructive"
                      }`}
                    >
                      <span>
                        {msg.cashDeltaUsd > 0 ? "+" : ""}
                        {formatUsdCompact(msg.cashDeltaUsd)}
                      </span>
                      {msg.cashReason && (
                        <span className="font-sans text-[10px] font-normal opacity-90">
                          • {msg.cashReason}
                        </span>
                      )}
                    </div>
                  )}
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
