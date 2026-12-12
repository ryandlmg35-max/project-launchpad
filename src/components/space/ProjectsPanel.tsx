import { Building2, CheckCircle2, Hammer, MapPin, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatSimDate } from "@/lib/calendar";
import { formatUsdCompact } from "@/lib/format";
import type { EmpireProject } from "@/lib/types";

interface ProjectsPanelProps {
  projects: EmpireProject[];
  onOpenMap: (title: string, address: string) => void;
  onCancel: (projectId: string) => void;
}

function ProjectCard({
  project,
  onOpenMap,
  onCancel,
}: {
  project: EmpireProject;
  onOpenMap: ProjectsPanelProps["onOpenMap"];
  onCancel: ProjectsPanelProps["onCancel"];
}) {
  const pct = Math.min(100, Math.floor((project.progressDays / project.durationDays) * 100));
  const building = project.status === "building";
  return (
    <div className="rounded-xl border border-border bg-card/80 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-foreground">{project.title}</h3>
            {building && (
              <Badge variant="outline" className="border-gold/40 bg-gold/10 text-gold">
                <Hammer className="mr-1 h-3 w-3" /> Em obra
              </Badge>
            )}
            {project.status === "done" && (
              <Badge variant="outline" className="border-emerald/40 bg-emerald/10 text-emerald">
                <CheckCircle2 className="mr-1 h-3 w-3" /> Concluída
              </Badge>
            )}
            {project.status === "cancelled" && (
              <Badge variant="outline" className="border-destructive/40 text-destructive">
                <XCircle className="mr-1 h-3 w-3" /> Cancelada
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{project.description}</p>
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            Pedido por {project.requestedBy} • início {formatSimDate(project.startedAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-bold text-foreground">
            {formatUsdCompact(project.totalCostUsd)}
          </p>
          <p className="font-mono text-[10px] text-muted-foreground">
            pago {formatUsdCompact(project.paidUsd)}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            {project.status === "done"
              ? `Entregue em ${project.completedAt ? formatSimDate(project.completedAt) : "—"}`
              : project.status === "cancelled"
                ? "Obra interrompida"
                : `Dia ${project.progressDays} de ${project.durationDays} • previsão ${formatSimDate(project.expectedEnd)}`}
          </span>
          <span className="font-mono font-semibold text-primary">
            {project.status === "done" ? 100 : pct}%
          </span>
        </div>
        <Progress value={project.status === "done" ? 100 : pct} className="h-2" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {project.location && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={() => onOpenMap(project.title, project.location ?? project.title)}
          >
            <MapPin className="h-3.5 w-3.5 text-emerald" /> {project.location}
          </Button>
        )}
        {building && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs text-muted-foreground hover:text-destructive"
            onClick={() => onCancel(project.id)}
          >
            Cancelar obra
          </Button>
        )}
      </div>
    </div>
  );
}

export function ProjectsPanel({ projects, onOpenMap, onCancel }: ProjectsPanelProps) {
  const building = projects.filter((p) => p.status === "building");
  const finished = projects.filter((p) => p.status !== "building");

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-card/80 p-4">
        <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
          <Building2 className="h-3.5 w-3.5" /> Obras & Projetos
        </p>
        <h2 className="font-display text-lg font-bold text-foreground">
          Tudo que você manda construir aparece aqui
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Quando você pede uma obra ou projeto para o Axion, a Sofia ou o Conselho, ele nasce aqui:
          20% de entrada sai do caixa na hora, o resto é pago em parcelas enquanto o calendário
          anda, e ao terminar o resultado vale de verdade (ex.: nova sede).
        </p>
      </div>

      <section className="space-y-3">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Em andamento ({building.length})
        </h3>
        {building.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nenhuma obra em andamento. Peça pro Axion ou pra Sofia no chat, por exemplo, uma nova
            sede.
          </div>
        ) : (
          building.map((p) => (
            <ProjectCard key={p.id} project={p} onOpenMap={onOpenMap} onCancel={onCancel} />
          ))
        )}
      </section>

      {finished.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Histórico ({finished.length})
          </h3>
          {finished.map((p) => (
            <ProjectCard key={p.id} project={p} onOpenMap={onOpenMap} onCancel={onCancel} />
          ))}
        </section>
      )}
    </div>
  );
}
