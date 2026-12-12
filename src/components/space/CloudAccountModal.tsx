import { useState } from "react";
import { Cloud, CloudDownload, CloudUpload, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import type { Session } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CloudStatus } from "@/lib/use-cloud-sync";

interface CloudAccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: Session | null;
  status: CloudStatus;
  lastSavedAt: string | null;
  lastError: string | null;
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  onSignInWithGoogle: () => Promise<string | null>;
  onSignOut: () => Promise<void>;
  onUploadNow: () => Promise<boolean>;
  onRestoreNow: () => Promise<"restored" | "empty" | "error">;
}

export function CloudAccountModal(props: CloudAccountModalProps) {
  const { open, onOpenChange, session, status, lastSavedAt, lastError } = props;
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      toast.error("Informe e-mail e senha (mínimo 6 caracteres).");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const err = await props.onSignIn(email.trim(), password);
        if (err) toast.error(err);
        else toast.success("Login feito. Sincronizando seu império...");
      } else {
        const res = await props.onSignUp(email.trim(), password);
        if (res.error) toast.error(res.error);
        else if (res.needsConfirmation)
          toast.success("Conta criada. Confirme o e-mail enviado e depois faça login.");
        else toast.success("Conta criada! Seu império já está sendo salvo na nuvem.");
      }
    } finally {
      setBusy(false);
    }
  };

  const savedLabel = lastSavedAt ? new Date(lastSavedAt).toLocaleString("pt-BR") : "ainda não";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-emerald" /> Conta & Nuvem
          </DialogTitle>
          <DialogDescription>
            Entre com sua conta para salvar o império automaticamente na nuvem e acessar de qualquer
            navegador ou aparelho.
          </DialogDescription>
        </DialogHeader>

        {session ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-card/60 p-3 text-sm">
              <div className="text-xs text-muted-foreground">Conectado como</div>
              <div className="font-medium">{session.user.email}</div>
              <div className="mt-2 text-xs text-muted-foreground">
                Último salvamento na nuvem: <span className="text-foreground">{savedLabel}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Status:{" "}
                <span className="text-foreground">
                  {status === "syncing"
                    ? "sincronizando..."
                    : status === "saved"
                      ? "salvo (autosave ligado)"
                      : status === "error"
                        ? "erro"
                        : "desconectado"}
                </span>
              </div>
              {lastError && <div className="mt-2 text-xs text-destructive">{lastError}</div>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={status === "syncing"}
                onClick={async () => {
                  const ok = await props.onUploadNow();
                  if (ok) toast.success("Império salvo na nuvem.");
                  else toast.error("Falha ao salvar na nuvem.");
                }}
                className="gap-1.5"
              >
                <CloudUpload className="h-4 w-4" /> Salvar agora
              </Button>
              <Button
                variant="outline"
                disabled={status === "syncing"}
                onClick={async () => {
                  const r = await props.onRestoreNow();
                  if (r === "restored") toast.success("Império restaurado da nuvem.");
                  else if (r === "empty") toast.info("Não há save na nuvem ainda.");
                  else toast.error("Falha ao restaurar da nuvem.");
                }}
                className="gap-1.5"
              >
                <CloudDownload className="h-4 w-4" /> Restaurar
              </Button>
            </div>
            <Button
              variant="ghost"
              className="w-full gap-1.5 text-muted-foreground"
              onClick={() => void props.onSignOut()}
            >
              <LogOut className="h-4 w-4" /> Sair da conta
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              type="button"
              className="w-full gap-2"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const err = await props.onSignInWithGoogle();
                if (err) {
                  toast.error(err);
                  setBusy(false);
                }
              }}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span className="font-bold">G</span>
              )}
              Entrar com Google
            </Button>
            <div className="text-center text-xs text-muted-foreground">ou com e-mail e senha</div>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm">
                {(["login", "signup"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md py-1.5 ${
                      mode === m ? "bg-background font-medium shadow" : "text-muted-foreground"
                    }`}
                  >
                    {m === "login" ? "Entrar" : "Criar conta"}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cloud-email">E-mail</Label>
                <Input
                  id="cloud-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cloud-password">Senha</Label>
                <Input
                  id="cloud-password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full gap-1.5" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "login" ? "Entrar" : "Criar conta"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Se a conta já tiver um save na nuvem, ele é carregado (seu progresso local atual
                vira backup no navegador). Se não tiver, o progresso atual é enviado.
              </p>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
