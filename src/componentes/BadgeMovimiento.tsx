import type { TipoMovimiento } from '@/tipos/movimiento';
import { Badge } from './ui/badge';

const COLOR = { ENTRADA: 'exito', SALIDA: 'peligro', AJUSTE: 'info' } as const;

/** Badge de color según el tipo de movimiento. */
export function BadgeMovimiento({ tipo }: { tipo: TipoMovimiento }) {
  return <Badge variant={COLOR[tipo]}>{tipo}</Badge>;
}
