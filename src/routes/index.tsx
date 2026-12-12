import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listSearches, runSearch } from "@/lib/search.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const historyQuery = queryOptions({ queryKey: ["searches"], queryFn: () => listSearches() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Base — Busca profunda" },
      { name: "description", content: "Base do projeto com banco de dados e busca profunda na internet." },
      { property: "og:title", content: "Base — Busca profunda" },
      { property: "og:description", content: "Base do projeto com banco de dados e busca profunda na internet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(historyQuery),
  component: Index,
});

function Index() {
  const [q, setQ] = useState("");
  const qc = useQueryClient();
  const { data: history } = useSuspenseQuery(historyQuery);
  const search = useServerFn(runSearch);
  const m = useMutation({
    mutationFn: (query: string) => search({ data: { query } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["searches"] }),
  });

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Base do projeto</p>
      <h1 className="mt-3 text-5xl font-black tracking-tight">Busca profunda</h1>
      <p className="mt-3 text-muted-foreground">Pesquisa na internet e lê o conteúdo das páginas encontradas.</p>

      <form
        className="mt-8 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim().length >= 2) m.mutate(q.trim());
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="O que você quer pesquisar?" aria-label="Pesquisa" />
        <Button type="submit" disabled={m.isPending}>{m.isPending ? "Buscando..." : "Buscar"}</Button>
      </form>

      {m.data?.error && <p className="mt-4 text-destructive">{m.data.error}</p>}

      <ul className="mt-8 space-y-4">
        {m.data?.results.map((r) => (
          <li key={r.url} className="rounded-lg border bg-card p-5">
            <a href={r.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{r.title}</a>
            <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{r.url}</p>
            <p className="mt-3 line-clamp-4 text-sm">{r.description || r.content}</p>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">Últimas buscas (salvas no banco)</h2>
        <ul className="mt-3 divide-y">
          {history.length === 0 && <li className="py-2 text-sm text-muted-foreground">Nenhuma busca ainda.</li>}
          {history.map((h) => (
            <li key={h.id} className="flex justify-between py-2 text-sm">
              <span>{h.query}</span>
              <span className="text-muted-foreground">{h.result_count} resultados</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
