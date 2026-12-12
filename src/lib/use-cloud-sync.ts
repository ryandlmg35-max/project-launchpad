import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { loadCloudEmpire, saveCloudEmpire } from "./cloud-save.functions";
import type { EmpireState } from "./types";

export type CloudStatus = "logged-out" | "syncing" | "saved" | "error";

const LOCAL_BACKUP_KEY = "space-group-pre-cloud-backup-v1";
const AUTOSAVE_DEBOUNCE_MS = 2500;

interface Options {
  empire: EmpireState;
  hydrated: boolean;
  onRestore: (state: EmpireState) => void;
}

export function useCloudSync({ empire, hydrated, onRestore }: Options) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [status, setStatus] = useState<CloudStatus>("logged-out");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const callLoad = useServerFn(loadCloudEmpire);
  const callSave = useServerFn(saveCloudEmpire);

  const empireRef = useRef(empire);
  empireRef.current = empire;
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;
  const syncedUserRef = useRef<string | null>(null);
  const readyToAutosaveRef = useRef(false);
  const lastUploadedJsonRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthReady(true);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const uploadNow = useCallback(async (): Promise<boolean> => {
    setStatus("syncing");
    const snapshot = empireRef.current;
    const json = JSON.stringify(snapshot);
    const res = await callSave({ data: { state: snapshot } });
    if (res.error || !res.savedAt) {
      setStatus("error");
      setLastError(res.error ?? "Falha desconhecida ao salvar.");
      return false;
    }
    lastUploadedJsonRef.current = json;
    setLastSavedAt(res.savedAt);
    setLastError(null);
    setStatus("saved");
    return true;
  }, [callSave]);

  const restoreNow = useCallback(async (): Promise<"restored" | "empty" | "error"> => {
    setStatus("syncing");
    const res = await callLoad();
    if (res.error) {
      setStatus("error");
      setLastError(res.error);
      return "error";
    }
    if (!res.state) {
      setStatus("saved");
      return "empty";
    }
    try {
      window.localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(empireRef.current));
    } catch {
      /* backup local é best-effort */
    }
    lastUploadedJsonRef.current = JSON.stringify(res.state);
    onRestoreRef.current(res.state);
    setLastSavedAt(res.savedAt);
    setLastError(null);
    setStatus("saved");
    return "restored";
  }, [callLoad]);

  // Initial sync right after login: cloud wins if it exists, otherwise upload local progress.
  useEffect(() => {
    if (!authReady || !hydrated) return;
    const userId = session?.user.id ?? null;
    if (!userId) {
      syncedUserRef.current = null;
      readyToAutosaveRef.current = false;
      setStatus("logged-out");
      setLastSavedAt(null);
      return;
    }
    if (syncedUserRef.current === userId) return;
    syncedUserRef.current = userId;
    readyToAutosaveRef.current = false;
    void (async () => {
      const result = await restoreNow();
      if (result === "empty") await uploadNow();
      readyToAutosaveRef.current = result !== "error";
    })();
  }, [authReady, hydrated, session, restoreNow, uploadNow]);

  // Debounced autosave on every state change.
  useEffect(() => {
    if (!session || !hydrated || !readyToAutosaveRef.current) return;
    const json = JSON.stringify(empire);
    if (json === lastUploadedJsonRef.current) return;
    const timer = window.setTimeout(() => {
      void uploadNow();
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [empire, session, hydrated, uploadNow]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { error: error.message, needsConfirmation: false };
    return { error: null, needsConfirmation: !data.session };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) return result.error.message ?? "Falha ao entrar com Google.";
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return {
    session,
    authReady,
    status,
    lastSavedAt,
    lastError,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    uploadNow,
    restoreNow,
  };
}
