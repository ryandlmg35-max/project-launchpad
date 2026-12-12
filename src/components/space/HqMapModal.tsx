import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface HqMapTarget {
  title: string;
  address: string;
}

interface HqMapModalProps {
  target: HqMapTarget | null;
  onOpenChange: (open: boolean) => void;
}

export function HqMapModal({ target, onOpenChange }: HqMapModalProps) {
  const [satellite, setSatellite] = useState(false);
  const query = target ? encodeURIComponent(target.address) : "";
  const embedUrl = `https://www.google.com/maps?q=${query}&z=15&output=embed${satellite ? "&t=k" : ""}`;
  const openUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald" />
            {target?.title ?? "Sede"}
          </DialogTitle>
          <DialogDescription>{target?.address}</DialogDescription>
        </DialogHeader>
        {target && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-lg border border-border">
              <iframe
                key={`${embedUrl}`}
                title={`Mapa — ${target.title}`}
                src={embedUrl}
                className="h-[460px] w-full"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={satellite ? "outline" : "default"}
                  onClick={() => setSatellite(false)}
                >
                  Mapa
                </Button>
                <Button
                  size="sm"
                  variant={satellite ? "default" : "outline"}
                  onClick={() => setSatellite(true)}
                >
                  Satélite
                </Button>
              </div>
              <Button size="sm" variant="outline" asChild className="gap-1.5">
                <a href={openUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" /> Abrir no Google Maps
                </a>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
