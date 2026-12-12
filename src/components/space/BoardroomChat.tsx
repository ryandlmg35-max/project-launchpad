import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, Sparkles, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BoardChatMessage } from "@/lib/types";

interface BoardroomChatProps {
  groupName: string;
  messages: BoardChatMessage[];
  isSending: boolean;
  onSendMessage: (message: string) => void;
}

const QUICK_PROMPTS = [
  "Como dominar os mundiais de Free Fire, LoL, CS, Dota 2 e R6 integrando Netflix, SBT Games, Canal Space e Space Drinks?",
  "Qual é o plano mais rápido para a Space Group passar a Apple e assumir o #1 mundial?",
  "Crie uma super campanha cruzando Space Esports, Golden State Warriors, Dallas Cowboys, Arsenal e Space Wear.",
  "Como blindar WhatsApp, Instagram e Netflix contra processos antitruste?",
  "Planeje o próximo lançamento de filme crossover Marvel + Blumhouse com estreia na Netflix.",
];

export function BoardroomChat({
  groupName,
  messages,
  isSending,
  onSendMessage,
}: BoardroomChatProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending]);

  const submit = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || isSending) return;
    onSendMessage(cleaned);
    setInput("");
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-primary/30 bg-card/90">
      {/* Header */}
      <div className="border-b border-border/80 bg-background/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
              Sala de Guerra • Conselho Executivo IA
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-foreground">
              Converse ao vivo com a diretoria da {groupName}
            </h2>
          </div>
          <Badge
            variant="outline"
            className="border-primary/40 bg-primary/10 font-mono text-[10px] text-primary"
          >
            <Sparkles className="mr-1 h-3 w-3" />
            CFO • VP M&amp;A • CMO • Esportes &amp; Mídia
          </Badge>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-border/60 bg-background/30 px-4 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending}
            onClick={() => submit(q)}
            className="rounded-full border border-border bg-card/80 px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-50"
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
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  isUser
                    ? "border-primary/40 bg-primary/20 text-primary"
                    : "border-gold/40 bg-gold/15 text-gold"
                }`}
              >
                {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div
                className={`max-w-[82%] rounded-xl border px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? "border-primary/35 bg-primary/15 text-foreground"
                    : "border-border bg-background/70 text-foreground/90"
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-primary">{msg.speaker}</span>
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
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Conselho Executivo da {groupName} debatendo sua ordem...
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
          placeholder={`Converse com o Conselho da ${groupName} (negociações, lançamentos, crises, estratégia)...`}
          className="flex-1"
        />
        <Button type="submit" disabled={isSending || !input.trim()} className="gap-1.5">
          <Send className="h-4 w-4" />
          Enviar
        </Button>
      </form>
    </div>
  );
}
