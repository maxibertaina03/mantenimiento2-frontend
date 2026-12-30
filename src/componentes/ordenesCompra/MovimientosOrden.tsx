import { Lista, Renglon } from '@/componentes/Datos';
import { formatearFecha, formatearNumero } from '@/lib/formato';
import { nombreDelRenglon, type OrdenCompra } from '@/tipos/ordenCompra';
import { moneda } from './formato';

/** «4 u Rulemán 6204», para contar qué vino o qué se devolvió. */
function queFue(orden: OrdenCompra, renglonId: string, cantidad: number): string {
  const renglon = orden.renglones.find((r) => r.id === renglonId);
  return `${formatearNumero(cantidad)} ${renglon?.unidad ?? ''} ${
    renglon ? (nombreDelRenglon(renglon) ?? '') : ''
  }`.trim();
}

/** Cada vez que llegó mercadería de la orden, con su comprobante. */
export function EntregasOrden({ orden }: { orden: OrdenCompra }) {
  return (
    <Lista>
      {(orden.recepciones ?? []).map((e) => (
        <Renglon key={e.id} className="block wrap-anywhere">
          <strong>{formatearFecha(e.fecha)}</strong>
          {e.remito ? ` · Remito ${e.remito}` : ''}
          {e.factura ? ` · Factura ${e.factura}` : ''}
          {e.recibidaPorNombre ? ` · recibió ${e.recibidaPorNombre}` : ''}
          <div className="text-muted-foreground">
            {e.renglones.map((x) => queFue(orden, x.renglonId, x.cantidad)).join(' · ')}
          </div>
        </Renglon>
      ))}
    </Lista>
  );
}

/** Cada vez que se le devolvió algo al proveedor, con su nota de crédito. */
export function DevolucionesOrden({ orden }: { orden: OrdenCompra }) {
  return (
    <Lista>
      {(orden.devoluciones ?? []).map((d) => (
        <Renglon key={d.id} className="block wrap-anywhere">
          <strong>{formatearFecha(d.fecha)}</strong>
          {d.notaCredito ? ` · Nota de crédito ${d.notaCredito}` : ''}
          {d.monto !== null ? ` · ${moneda(d.monto)} sin IVA` : ''}
          {d.registradaPorNombre ? ` · ${d.registradaPorNombre}` : ''}
          {d.motivo && <div>{d.motivo}</div>}
          <div className="text-muted-foreground">
            {d.renglones
              .map((x) => {
                const que = queFue(orden, x.renglonId, x.cantidad);
                return x.salioDelPanol ? que : `${que} (no salió del pañol)`;
              })
              .join(' · ')}
          </div>
        </Renglon>
      ))}
    </Lista>
  );
}
