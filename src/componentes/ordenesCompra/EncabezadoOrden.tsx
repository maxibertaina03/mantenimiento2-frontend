import type { ReactNode } from 'react';
import { Badge } from '@/componentes/ui/badge';
import { formatearFecha } from '@/lib/formato';
import { ETIQUETA_ESTADO_ORDEN, quienesRecibieron, type OrdenCompra } from '@/tipos/ordenCompra';
import { moneda, VARIANTE_ESTADO } from './formato';

/** Lo que se mira siempre de una orden: quién, en qué estado, cuánto. */
export function EncabezadoOrden({
  orden,
  children,
}: {
  orden: OrdenCompra;
  /** Las acciones de ahora. */
  children?: ReactNode;
}) {
  const pidio = orden.pedidaPorNombre ?? orden.creadoPorNombre;
  const recibieron = quienesRecibieron(orden);
  return (
    <div data-slot="encabezado-orden" className="flex flex-col gap-2.5 border-b pb-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <strong className="text-base wrap-anywhere">{orden.proveedorNombre ?? '—'}</strong>
        <Badge variant={VARIANTE_ESTADO[orden.estado]}>{ETIQUETA_ESTADO_ORDEN[orden.estado]}</Badge>
        {orden.estadoDevolucion !== 'SIN_DEVOLUCION' && (
          <Badge variant="alerta">
            {orden.estadoDevolucion === 'TOTAL' ? 'Devuelta' : 'Devuelta en parte'}
          </Badge>
        )}
        {orden.total !== null && (
          <span className="text-lg font-bold tabular-nums sm:ml-auto">{moneda(orden.total)}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-muted-foreground">
        <span>{formatearFecha(orden.fecha)}</span>
        {pidio && <span>Pidió {pidio}</span>}
        {/* Si la cargó otro, también: «la pidió Facundo, la cargó la oficina». */}
        {orden.creadoPorNombre &&
          orden.pedidaPorNombre &&
          orden.creadoPorNombre !== orden.pedidaPorNombre && (
            <span>Cargó {orden.creadoPorNombre}</span>
          )}
        {orden.proveedorCuit && <span>CUIT {orden.proveedorCuit}</span>}
        {orden.recibidaEn && (
          <span>
            Recibida {formatearFecha(orden.recibidaEn)}
            {recibieron.length > 0 ? ` · recibió ${recibieron.join(', ')}` : ''}
          </span>
        )}
        {/* El comprobante con el que llegó: se compara contra el papel. */}
        {orden.remito && (
          <span>
            Remito <strong>{orden.remito}</strong>
          </span>
        )}
        {orden.factura && (
          <span>
            Factura <strong>{orden.factura}</strong>
          </span>
        )}
      </div>
      {orden.motivo && <TextoCon nombre="Motivo">{orden.motivo}</TextoCon>}
      {children}
    </div>
  );
}

/** «Motivo · rulemanes para la bomba». */
export function TextoCon({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <p data-slot="texto-con" className="text-sm wrap-anywhere">
      <span className="text-muted-foreground">{nombre} · </span>
      {children}
    </p>
  );
}
