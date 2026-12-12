import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deepWebSearch } from "./search.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const runSearch = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ query: z.string().trim().min(2).max(300) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const results = await deepWebSearch(data.query, 5);
      await supabaseAdmin.from("searches").insert({ query: data.query, result_count: results.length });
      return { results, error: null as string | null };
    } catch (e) {
      console.error(e);
      return { results: [], error: "Não foi possível buscar agora. Tente novamente." };
    }
  });

export const listSearches = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await supabaseAdmin
    .from("searches")
    .select("id, query, result_count, created_at")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    console.error(error);
    return [];
  }
  return data;
});
