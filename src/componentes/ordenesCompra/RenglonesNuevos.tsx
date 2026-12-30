import { CampoNumero } from '@/componentes/CampoNumero';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Button } from '@/componentes/ui/button';
import type { RenglonBorrador } from '@/lib/renglonesOrden';
import { moneda } from './formato';

/** Lo que ya se sumó a la orden nueva: la cantidad y el precio se completan acá. */
export function RenglonesNuevos({
  renglones,
  total,
  onCambio,
  onQuitar,
}: {
  renglones: RenglonBorrador[];
  /** `null` si a alguno le falta la cantidad o el precio. */
  total: number | null;
  onCambio: (clave: string, cambio: Partial<RenglonBorrador>) => void;
  onQuitar: (clave: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <TablaTarjetas angosta columnas={['Material', 'Cantidad', 'P. unitario', 'Subtotal', '']}>
        {renglones.map((r) => (
          <Fila key={r.clave}>
            <CeldaTitulo>{r.materialNombre}</CeldaTitulo>
            <Celda etiqueta="Cantidad">
              <span className="flex items-center gap-1.5">
                <CampoNumero
                  className="w-24"
                  aria-invalid={!r.cantidad || undefined}
                  step="0.001"
                  min="0.001"
                  placeholder="0"
                  valor={r.cantidad}
                  aria-label={`Cantidad de ${r.materialNombre}`}
                  onCambio={(cantidad) => onCambio(r.clave, { cantidad })}
                />
                <span className="text-muted-foreground">{r.unidad}</span>
              </span>
            </Celda>
            <Celda etiqueta="P. unitario">
              {/* También editable: escaneando, el renglón nace sin precio y
                  antes no había forma de ponérselo sin rehacerlo. */}
              <CampoNumero
                className="w-28"
                step="0.01"
                min="0"
                placeholder="opcional"
                valor={r.precioUnitario}
                aria-label={`Precio unitario de ${r.materialNombre}`}
                onCambio={(precioUnitario) => onCambio(r.clave, { precioUnitario })}
              />
            </Celda>
            <Celda etiqueta="Subtotal" className="tabular-nums whitespace-nowrap">
              {r.cantidad !== undefined && r.precioUnitario !== undefined
                ? moneda(r.cantidad * r.precioUnitario)
                : '—'}
            </Celda>
            <CeldaAcciones>
              <Button variant="destructive" size="sm" onClick={() => onQuitar(r.clave)}>
                Quitar
              </Button>
            </CeldaAcciones>
          </Fila>
        ))}
      </TablaTarjetas>
      {total !== null && (
        <div className="flex items-baseline justify-end gap-3 px-1">
          <strong>Total</strong>
          <strong className="text-lg tabular-nums">{moneda(total)}</strong>
        </div>
      )}
    </div>
  );
}
