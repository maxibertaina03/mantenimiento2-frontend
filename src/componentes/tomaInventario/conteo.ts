import type { EstadoToma, RenglonToma } from '@/tipos/inventario';

/** El color de cada estado de una toma. */
export const VARIANTE_ESTADO_TOMA = {
  ABIERTA: 'alerta',
  CERRADA: 'exito',
  ANULADA: 'outline',
} as const satisfies Record<EstadoToma, string>;

export const iguales = (a: number, b: number) => Math.round(a * 1000) === Math.round(b * 1000);

/** Ya confirmado: no se vuelve a tocar. */
export const resuelto = (r: RenglonToma) =>
  r.resultado === 'AJUSTADO' || r.resultado === 'SIN_DIFERENCIA';

/** Contado, sin confirmar todavía, y con diferencia contra lo que figuraba al contarlo. */
export function difiere(r: RenglonToma): boolean {
  return (
    r.contado !== null &&
    r.stockAlContar !== null &&
    !resuelto(r) &&
    !iguales(r.contado, r.stockAlContar)
  );
}

/**
 * Figura en 0 y no se contó: va a «En cero». Alcanza con mirar que no haya
 * nada, y se confirman todos juntos.
 */
export const enCero = (r: RenglonToma) =>
  r.contado === null && !resuelto(r) && iguales(r.stockActual, 0);
