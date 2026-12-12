import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseEmpireStateObject } from "./storage";
import type { EmpireState } from "./types";

export interface CloudLoadResult {
  state: EmpireState | null;
  savedAt: string | null;
  error: string | null;
}

export interface CloudSaveResult {
  savedAt: string | null;
  error: string | null;
}

export const loadCloudEmpire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CloudLoadResult> => {
    try {
      const { readCloudSave } = await import("./cloud-save.server");
      const env = await readCloudSave(context.userId);
      if (!env) return { state: null, savedAt: null, error: null };
      const state = parseEmpireStateObject(env.state);
      if (!state)
        return { state: null, savedAt: null, error: "Save da nuvem em formato inválido." };
      return { state, savedAt: env.savedAt, error: null };
    } catch (e) {
      console.error(e);
      return {
        state: null,
        savedAt: null,
        error: e instanceof Error ? e.message : "Erro na nuvem.",
      };
    }
  });

export const saveCloudEmpire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ state: z.unknown() }).parse(d))
  .handler(async ({ data, context }): Promise<CloudSaveResult> => {
    try {
      const state = parseEmpireStateObject(data.state);
      if (!state) return { savedAt: null, error: "Estado do império inválido." };
      const { writeCloudSave } = await import("./cloud-save.server");
      const savedAt = await writeCloudSave(context.userId, state);
      return { savedAt, error: null };
    } catch (e) {
      console.error(e);
      return { savedAt: null, error: e instanceof Error ? e.message : "Erro na nuvem." };
    }
  });
