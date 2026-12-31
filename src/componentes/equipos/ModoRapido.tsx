import { BookOpen, ChevronRight, History, Plus, Settings, Truck, type LucideIcon } from 'lucide-react';
import { Button } from '@/componentes/ui/button';
import type { RepuestoEquipo } from '@/tipos/equipo';
import { LoQueHayQueMirar, type PlanParaMirar } from './LoQueHayQueMirar';

/**
 * «Al pie de la máquina»: lo que ve en el celular quien escanea la etiqueta.
 *
 * Cuatro botones grandes con lo que se hace ahí mismo —fáciles con guantes o
 * con las manos sucias— y abajo lo urgente de esa máquina. La ficha completa
 * queda a un toque.
 */
export function ModoRapido({
  puedeRegistrar,
  verTrabajos,
  vencidos,
  faltan,
  onRegistrar,
  onMandarAfuera,
  onIr,
}: {
  puedeRegistrar: boolean;
  verTrabajos: boolean;
  vencidos: PlanParaMirar[];
  faltan: RepuestoEquipo[];
  onRegistrar: () => void;
  onMandarAfuera?: () => void;
  onIr: (p: 'resumen' | 'repuestos' | 'trabajos' | 'planes' | 'manuales') => void;
}) {
  return (
    <div data-slot="modo-rapido" className="grid gap-4">
      <div className="grid grid-cols-2 gap-2.5">
        {puedeRegistrar && (
          <BotonGrande principal Icono={Plus} texto="Registrar trabajo" onClick={onRegistrar} />
        )}
        {onMandarAfuera && (
          <BotonGrande Icono={Truck} texto="Mandar a servicio externo" onClick={onMandarAfuera} />
        )}
        <BotonGrande Icono={Settings} texto="Repuestos" onClick={() => onIr('repuestos')} />
        {verTrabajos && (
          <BotonGrande Icono={History} texto="Historial" onClick={() => onIr('trabajos')} />
        )}
        <BotonGrande Icono={BookOpen} texto="Manuales" onClick={() => onIr('manuales')} />
      </div>

      {(vencidos.length > 0 || faltan.length > 0) && (
        <LoQueHayQueMirar vencidos={vencidos} faltan={faltan} onIr={onIr} />
      )}

      <Button
        variant="outline"
        className="h-11 justify-self-center bg-card"
        onClick={() => onIr('resumen')}
      >
        Ver ficha completa
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

function BotonGrande({
  Icono,
  texto,
  principal = false,
  onClick,
}: {
  Icono: LucideIcon;
  texto: string;
  principal?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={principal ? 'default' : 'outline'}
      className={`h-auto min-h-25 flex-col gap-2 rounded-xl px-2 py-4 text-base font-semibold whitespace-normal shadow-xs ${
        principal ? '' : 'bg-card [&_svg]:text-primary'
      }`}
      onClick={onClick}
    >
      <Icono className="size-6.5" aria-hidden />
      {texto}
    </Button>
  );
}
