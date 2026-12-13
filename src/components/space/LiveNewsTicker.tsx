import { useEffect, useState } from "react";
import { ChevronRight, Radio } from "lucide-react";
import type { LiveNewsItem } from "@/lib/primitives";

interface LiveNewsTickerProps {
  items: LiveNewsItem[];
  onClickBanner: () => void;
}

export function LiveNewsTicker({ items, onClickBanner }: LiveNewsTickerProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(id);
  }, [items.length]);

  if (items.length === 0) return null;

  const current = items[index % items.length]!;
  const badgeTone =
    current.tone === "positive"
      ? "border-emerald/40 bg-emerald/15 text-emerald"
      : current.tone === "negative"
        ? "border-destructive/40 bg-destructive/15 text-destructive"
        : "border-primary/40 bg-primary/15 text-primary";

  return (
    <button
      type="button"
      onClick={onClickBanner}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/80 bg-card/85 px-3.5 py-2 text-left transition-colors hover:border-primary/40 hover:bg-card"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          <Radio className="h-3.5 w-3.5 animate-pulse text-primary" />
          Plantão Space
        </span>
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badgeTone}`}
        >
          {current.tag}
        </span>
        <span className="truncate text-xs font-medium text-foreground">{current.text}</span>
      </div>
      <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground">
        {items.length > 1 ? `${(index % items.length) + 1}/${items.length}` : "Ao vivo"}
        <ChevronRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}
