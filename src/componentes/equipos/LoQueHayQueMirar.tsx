import type { ReactNode } from 'react';
import { textoVencimiento } from '@/componentes/PlanesEquipo';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { stockDeRepuesto } from '@/lib/stockDeRepuesto';
import type { RepuestoEquipo } from '@/tipos/equipo';
import { StockDelRepuesto } from './Insignias';

export interface PlanParaMirar {
  id: string;
  nombre: string;
  diasParaVencer: number;
}

/**
 * Lo urgente de una máquina: services vencidos o por vencer, y repuestos que
 * no hay o no alcanzan. Cada renglón lleva a su pestaña.
 */
export function LoQueHayQueMirar({
  vencidos,
  porVencer = [],
  faltan,
  onIr,
}: {
  vencidos: PlanParaMirar[];
  porVencer?: PlanParaMirar[];
  faltan: RepuestoEquipo[];
  onIr: (pestana: 'planes' | 'repuestos') => void;
}) {
  return (
    <ul data-slot="para-mirar" className="grid gap-1.5">
      {vencidos.map((p) => (
        <Renglon key={p.id} texto={`Service «${p.nombre}»`} onIr={() => onIr('planes')}>
          <Badge variant="peligro">{textoVencimiento(p.diasParaVencer)}</Badge>
        </Renglon>
      ))}
      {porVencer.map((p) => (
        <Renglon key={p.id} texto={`Service «${p.nombre}»`} onIr={() => onIr('planes')}>
          <Badge variant="alerta">{textoVencimiento(p.diasParaVencer)}</Badge>
        </Renglon>
      ))}
      {faltan.map((r) => (
        <Renglon key={r.id} texto={r.materialNombre} onIr={() => onIr('repuestos')}>
          <StockDelRepuesto {...stockDeRepuesto(r)} />
        </Renglon>
      ))}
    </ul>
  );
}

function Renglon({
  texto,
  onIr,
  children,
}: {
  texto: string;
  onIr: () => void;
  children: ReactNode;
}) {
  return (
    <li>
      <Button
        variant="outline"
        className="h-auto min-h-11 w-full justify-between gap-3 bg-card py-2 text-left font-normal whitespace-normal"
        onClick={onIr}
      >
        <span className="min-w-0 wrap-anywhere">{texto}</span>
        {children}
      </Button>
    </li>
  );
}
