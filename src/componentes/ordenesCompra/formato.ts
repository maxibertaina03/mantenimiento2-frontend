import type { EstadoOrdenCompra } from '@/tipos/ordenCompra';

/** Lo que comparten la página de órdenes de compra y sus modales. */
export const VARIANTE_ESTADO = {
  BORRADOR: 'outline',
  EMITIDA: 'alerta',
  RECIBIDA_PARCIAL: 'info',
  RECIBIDA: 'exito',
  ANULADA: 'peligro',
} as const satisfies Record<EstadoOrdenCompra, string>;

export function moneda(valor: number | null): string {
  if (valor === null) return '—';
  return `$ ${valor.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
