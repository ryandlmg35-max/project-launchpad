import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SpaceDivisionSummary } from "@/lib/divisions";
import type { DivisionOverride } from "@/lib/types";

interface EditDivisionModalProps {
  division: SpaceDivisionSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (divisionId: string, override: DivisionOverride) => void;
}

export function EditDivisionModal({
  division,
  open,
  onOpenChange,
  onSave,
}: EditDivisionModalProps) {
  const [ceoName, setCeoName] = useState("");
  const [ceoTitle, setCeoTitle] = useState("");
  const [headquarters, setHeadquarters] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!division || !open) return;
    setCeoName(division.ceoName.startsWith("A definir") ? "" : division.ceoName);
    setCeoTitle(division.ceoTitle);
    setHeadquarters(division.headquarters);
    setDescription(division.description);
  }, [division, open]);

  if (!division) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(division.id, {
      ceoName: ceoName.trim() || "A definir (Clique em Editar)",
      ceoTitle: ceoTitle.trim() || division.ceoTitle,
      headquarters: headquarters.trim() || division.headquarters,
      description: description.trim() || division.description,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border-primary/30 bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">
            Editar Divisão — {division.name}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Defina o CEO responsável, a sede global e o mandato estratégico desta divisão. A IA do
            Conselho e das Crises passará a usar esses dados automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Nome do CEO da Divisão</Label>
              <Input
                value={ceoName}
                onChange={(e) => setCeoName(e.target.value)}
                placeholder="Ex: Ryan Lima, Bruno Silva..."
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Cargo Executivo</Label>
              <Input
                value={ceoTitle}
                onChange={(e) => setCeoTitle(e.target.value)}
                placeholder="Ex: CEO — Space Esports"
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Sede da Divisão</Label>
            <Input
              value={headquarters}
              onChange={(e) => setHeadquarters(e.target.value)}
              placeholder="Ex: São Paulo, Brasil & Los Angeles, EUA"
              className="mt-1"
              required
            />
          </div>

          <div>
            <Label className="text-xs">Mandato / Descrição da Divisão</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 text-xs"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar Divisão</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
