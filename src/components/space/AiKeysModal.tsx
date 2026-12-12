import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { maskApiKey, parseApiKeysInput } from "@/lib/ai-keys";
import { testAiKeyPool } from "@/lib/ai-simulation.functions";

interface AiKeysModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apiKeys: string[];
  onSaveKeys: (nextKeys: string[]) => void;
}

export function AiKeysModal({ open, onOpenChange, apiKeys, onSaveKeys }: AiKeysModalProps) {
  const [rawInput, setRawInput] = useState("");
  const callTestPool = useServerFn(testAiKeyPool);

  const probeMutation = useMutation({
    mutationFn: (keysToTest: string[]) => callTestPool({ data: { apiKeys: keysToTest } }),
  });

  const handleAddKeys = () => {
    const parsed = parseApiKeysInput(rawInput);
    if (parsed.length === 0) {
      toast.error("Cole uma ou mais chaves válidas (ex: AQ.... ou AIza...).");
      return;
    }
    const merged = [...new Set([...apiKeys, ...parsed])];
    onSaveKeys(merged);
    setRawInput("");
    toast.success(
      `${parsed.length} ${parsed.length === 1 ? "chave adicionada" : "chaves adicionadas"} ao pool de rotação automática.`,
    );
    probeMutation.mutate(merged);
  };

  const handleRemove = (idx: number) => {
    const next = apiKeys.filter((_, i) => i !== idx);
    onSaveKeys(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl border-primary/30 bg-card text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge className="border-primary/40 bg-primary/20 font-mono text-[10px] text-primary">
              <RefreshCw className="mr-1 h-3 w-3" />
              FAILOVER AUTOMÁTICO DE CHAVES
            </Badge>
          </div>
          <DialogTitle className="mt-1 font-display text-xl font-bold">
            Chaves da API de IA (Rotação Automática)
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Adicione suas chaves Gemini (`AQ....` ou `AIza...`). Quando a Chave #1 atingir o limite
            de cota (HTTP 429), o servidor alterna instantaneamente para a Chave #2 na mesma
            requisição, e depois para a próxima.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Input area */}
          <div className="space-y-2">
            <Label className="text-xs">
              Colar chaves API (uma por linha, separadas por vírgula ou até coladas juntas)
            </Label>
            <Textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Cole aqui suas chaves AQ.... (o sistema separa automaticamente Chave #1, Chave #2, etc.)"
              rows={3}
              className="font-mono text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">
                Ficam salvas apenas no seu navegador (nunca expostas no GitHub público).
              </p>
              <Button size="sm" onClick={handleAddKeys} className="gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Adicionar &amp; Testar
              </Button>
            </div>
          </div>

          {/* Active Keys List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Pool de Rotação Local ({apiKeys.length} {apiKeys.length === 1 ? "chave" : "chaves"})
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => probeMutation.mutate(apiKeys)}
                disabled={probeMutation.isPending}
                className="h-7 gap-1.5 text-xs"
              >
                {probeMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Activity className="h-3.5 w-3.5 text-primary" />
                )}
                Testar Conexão &amp; Rotação
              </Button>
            </div>

            {apiKeys.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-background/50 p-4 text-center text-xs text-muted-foreground">
                Nenhuma chave local adicionada ainda. Você também pode configurar{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                  GEMINI_API_KEYS
                </code>{" "}
                nos Secrets do Lovable Cloud.
              </div>
            ) : (
              <ul className="space-y-2">
                {apiKeys.map((k, idx) => (
                  <li
                    key={k}
                    className="flex items-center justify-between rounded-lg border border-border bg-background/60 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-3.5 w-3.5 text-primary" />
                      <span className="font-mono font-semibold text-foreground">
                        Chave #{idx + 1}
                      </span>
                      <span className="font-mono text-muted-foreground">{maskApiKey(k)}</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemove(idx)}
                      title="Remover chave"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Live Probe Results */}
          {probeMutation.data && (
            <div className="space-y-2 rounded-lg border border-border bg-background/70 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Resultado do Teste ao Vivo (gemini-3-flash-preview • baixa latência)
              </p>
              {probeMutation.data.keys.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhuma chave Gemini detectada no pool local ou no ambiente do servidor.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {probeMutation.data.keys.map((item) => (
                    <li
                      key={item.slotLabel}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5 font-mono">
                        {item.status === "online" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-destructive" />
                        )}
                        <span>{item.slotLabel}</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.status === "online" ? `ONLINE • ${item.latencyMs}ms` : item.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center gap-1.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Fallback Lovable AI Gateway:{" "}
                <strong className="text-foreground">
                  {probeMutation.data.lovableGatewayConfigured
                    ? "Ativo na nuvem"
                    : "Offline localmente"}
                </strong>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Concluir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
