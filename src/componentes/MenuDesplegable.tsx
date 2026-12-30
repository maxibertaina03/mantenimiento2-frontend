import { ChevronDown, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export interface OpcionMenu {
  texto: string;
  Icono?: LucideIcon;
  onElegir: () => void;
  deshabilitada?: boolean;
}

interface Props {
  /** Lo que dice el botón: «Exportar», «Configurar». */
  texto: ReactNode;
  Icono?: LucideIcon;
  opciones: OpcionMenu[];
  /** Hacia dónde se abre: la cabecera lo pide a la derecha para no salirse. */
  alinear?: 'izquierda' | 'derecha';
  deshabilitado?: boolean;
}

/**
 * Un botón que despliega varias acciones.
 *
 * Para agrupar lo que se usa poco y llenaba la cabecera de botones: en
 * Materiales eran siete, y el que importa —«Nuevo material»— se perdía entre
 * los demás. Se cierra al elegir, al tocar afuera y con Escape, y se recorre
 * con las flechas.
 */
export function MenuDesplegable({
  texto,
  Icono,
  opciones,
  alinear = 'derecha',
  deshabilitado = false,
}: Props) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        disabled={deshabilitado}
        render={<Button variant="outline" className="bg-card px-3.5 max-sm:h-10" />}
      >
        {Icono && <Icono aria-hidden />}
        {texto}
        <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={alinear === 'derecha' ? 'end' : 'start'}
        className="w-auto min-w-50"
      >
        {opciones.map(({ texto: t, Icono: I, onElegir, deshabilitada }) => (
          <DropdownMenuItem
            key={t}
            disabled={deshabilitada}
            onClick={onElegir}
            className="max-sm:min-h-11"
          >
            {I && <I aria-hidden />}
            {t}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
