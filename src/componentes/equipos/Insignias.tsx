import { Badge } from '@/componentes/ui/badge';
import type { ClaseStock } from '@/lib/stockDeRepuesto';
import { ETIQUETA_ESTADO_EQUIPO, type EstadoEquipo } from '@/tipos/equipo';

const COLOR_ESTADO = {
  OPERATIVO: 'exito',
  EN_REPARACION: 'alerta',
  FUERA_DE_SERVICIO: 'peligro',
  DADO_DE_BAJA: 'secondary',
} as const satisfies Record<EstadoEquipo, string>;

/** El estado de una máquina, con su color. */
export function EstadoDelEquipo({ estado }: { estado: EstadoEquipo }) {
  return <Badge variant={COLOR_ESTADO[estado]}>{ETIQUETA_ESTADO_EQUIPO[estado]}</Badge>;
}

const COLOR_STOCK = {
  ok: 'exito',
  bajo: 'alerta',
  sin: 'peligro',
  fuera: 'secondary',
} as const satisfies Record<ClaseStock, string>;

/** Si hay o no en el pañol: lo que devuelve `stockDeRepuesto`. */
export function StockDelRepuesto({ clase, texto }: { clase: ClaseStock; texto: string }) {
  return <Badge variant={COLOR_STOCK[clase]}>{texto}</Badge>;
}
