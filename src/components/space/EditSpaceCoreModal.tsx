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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SpaceCoreConfig } from "@/lib/types";

interface EditSpaceCoreModalProps {
  core: SpaceCoreConfig;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (nextCore: SpaceCoreConfig) => void;
}

const CORE_SECTORS = [
  "Esports & Gaming",
  "Entretenimento & Cinema",
  "Esportes & Entretenimento",
  "Tecnologia & IA",
  "Semicondutores & Hardware",
  "Finanças & Pagamentos",
  "Energia & Petróleo",
  "E-Commerce & Varejo",
  "Consumo, Luxo & Mídia",
  "Indústria & Mineração",
  "Aeroespacial & Defesa",
];

export function EditSpaceCoreModal({ core, open, onOpenChange, onSave }: EditSpaceCoreModalProps) {
  const [name, setName] = useState(core.name);
  const [groupName, setGroupName] = useState(core.groupName);
  const [sector, setSector] = useState(core.sector);
  const [headquarters, setHeadquarters] = useState(core.headquarters);
  const [valuationBillions, setValuationBillions] = useState(
    (core.baseValuationUsd / 1e9).toString(),
  );
  const [revenueBillions, setRevenueBillions] = useState((core.annualRevenueUsd / 1e9).toString());
  const [tagline, setTagline] = useState(core.tagline);

  useEffect(() => {
    if (!open) return;
    setName(core.name);
    setGroupName(core.groupName);
    setSector(core.sector);
    setHeadquarters(core.headquarters);
    setValuationBillions((core.baseValuationUsd / 1e9).toString());
    setRevenueBillions((core.annualRevenueUsd / 1e9).toString());
    setTagline(core.tagline);
  }, [core, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const valB = Number(valuationBillions.replace(",", "."));
    const revB = Number(revenueBillions.replace(",", "."));
    if (!Number.isFinite(valB) || valB < 0) return;

    onSave({
      name: name.trim() || "Space",
      groupName: groupName.trim() || "Space Group",
      sector,
      headquarters: headquarters.trim() || "Brazil",
      baseValuationUsd: Math.round(valB * 1e9),
      annualRevenueUsd: Number.isFinite(revB) && revB >= 0 ? Math.round(revB * 1e9) : 0,
      tagline: tagline.trim(),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">
            Configurar Empresa-Mãe ({core.name})
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Defina o valor base da {core.name} antes das aquisições. A IA soma este valor às
            empresas adquiridas e aplica sinergias de monopólio.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Empresa Original</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Nome da Holding</Label>
              <Input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="mt-1"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Valuation Base da Space (US$ Bilhões)</Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={valuationBillions}
                onChange={(e) => setValuationBillions(e.target.value)}
                className="mt-1 font-mono"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Receita Anual Base (US$ Bilhões)</Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={revenueBillions}
                onChange={(e) => setRevenueBillions(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Setor Principal</Label>
              <Select value={sector} onValueChange={setSector}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CORE_SECTORS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Sede</Label>
              <Input
                value={headquarters}
                onChange={(e) => setHeadquarters(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Tese Corporativa</Label>
            <Textarea
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              rows={2}
              className="mt-1 text-xs"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar Configuração</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
