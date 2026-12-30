import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from '@/componentes/TablaTarjetas';
import { formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { nombreDelRenglon, type OrdenCompra } from '@/tipos/ordenCompra';
import { moneda } from './formato';

export type Precios = Record<string, number | undefined>;

/** Los renglones de una orden. Con `precios`, los precios se editan ahí mismo. */
export function RenglonesOrden({
  orden,
  mostrarRecibido,
  precios,
  onPrecio,
  onCerrar,
}: {
  orden: OrdenCompra;
  /** Si hay algo que contar de lo que llegó. */
  mostrarRecibido: boolean;
  /** Los que se están corrigiendo, por renglón; `null` si no se corrige. */
  precios: Precios | null;
  onPrecio: (renglonId: string, precio: number | undefined) => void;
  /** Al ir a la ficha de una PC se cierra la ventana. */
  onCerrar: () => void;
}) {
  const puede = usePuede();
  return (
    <TablaTarjetas
      angosta
      columnas={[
        'Material',
        'Cantidad',
        ...(mostrarRecibido ? ['Recibido'] : []),
        'P. unitario',
        'Subtotal',
      ]}
    >
      {orden.renglones.map((r) => (
        <Fila key={r.id}>
          <CeldaTitulo>
            {nombreDelRenglon(r) ?? '—'}
            {r.equipoItTipoNombre && (
              <span className="font-normal text-muted-foreground"> ({r.equipoItTipoNombre})</span>
            )}
            {/* Las PCs que llegaron con esta compra: quien ve Informática va
                directo a la ficha. */}
            {r.equiposItGenerados && r.equiposItGenerados.length > 0 && (
              <ul data-slot="equipos-generados" className="mt-1 text-sm font-normal">
                {r.equiposItGenerados.map((e) => (
                  <li key={e.id}>
                    {puede(P.IT_VER) ? (
                      <Link
                        data-slot="enlace"
                        className="text-primary underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center"
                        to={`/equipos-it?equipo=${e.id}`}
                        onClick={onCerrar}
                      >
                        {e.nombre}
                      </Link>
                    ) : (
                      e.nombre
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CeldaTitulo>
          <Celda etiqueta="Cantidad">
            {formatearNumero(r.cantidad)} {r.unidad ?? ''}
          </Celda>
          {mostrarRecibido && (
            <Celda
              etiqueta="Recibido"
              className={r.pendiente > 0 ? 'font-semibold text-alerta' : 'text-exito'}
            >
              {formatearNumero(r.cantidadRecibida)} de {formatearNumero(r.cantidad)}
              {r.pendiente > 0 ? (
                <>
                  {' · '}
                  <span className="whitespace-nowrap">falta {formatearNumero(r.pendiente)}</span>
                </>
              ) : (
                <Check className="ml-1 inline size-4" aria-label="completo" />
              )}
              {r.cantidadDevuelta > 0 && (
                <>
                  {' · '}
                  <span className="whitespace-nowrap">
                    devuelto {formatearNumero(r.cantidadDevuelta)}
                  </span>
                </>
              )}
            </Celda>
          )}
          {precios ? (
            <>
              <Celda etiqueta="P. unitario">
                <CampoNumero
                  className="w-30"
                  step="0.01"
                  min="0.01"
                  placeholder="Sin precio"
                  aria-label={`Precio de ${nombreDelRenglon(r) ?? 'el renglón'}`}
                  valor={precios[r.id]}
                  onCambio={(p) => onPrecio(r.id, p)}
                />
              </Celda>
              <Celda etiqueta="Subtotal" className="tabular-nums whitespace-nowrap">
                {precios[r.id] !== undefined
                  ? moneda(r.cantidad * (precios[r.id] as number))
                  : '—'}
              </Celda>
            </>
          ) : (
            <>
              <Celda
                etiqueta="P. unitario"
                className={r.precioUnitario === null ? 'whitespace-nowrap text-alerta' : 'tabular-nums whitespace-nowrap'}
              >
                {r.precioUnitario === null ? 'Sin precio' : moneda(r.precioUnitario)}
              </Celda>
              <Celda etiqueta="Subtotal" className="tabular-nums whitespace-nowrap">
                {moneda(r.subtotal)}
              </Celda>
            </>
          )}
        </Fila>
      ))}
    </TablaTarjetas>
  );
}
