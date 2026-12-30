import type { SugerenciaFactura } from '@/api/ordenesCompra';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Casilla } from '@/componentes/Campos';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import type { ItemLeido } from '@/lib/factura/interpretarFactura';
import { metrosPorUnidad } from '@/lib/factura/porMetro';
import { formatearNumero } from '@/lib/formato';
import { nombreDelRenglon, type OrdenCompra } from '@/tipos/ordenCompra';
import { moneda } from './formato';
import { RenglonRevision } from './RenglonRevision';

type Seguridad = SugerenciaFactura['seguridad'];

/** Lo que se decidió para un renglón de la orden. */
export interface FilaFactura {
  itemIndice: number | null;
  precio: number | undefined;
  incluir: boolean;
  seguridad: Seguridad;
  porEquivalencia: boolean;
  /** Por cuánto se multiplicó el precio de la factura: 6 si vende por metro barras de 6 m. */
  factor: number;
}

const ETIQUETA_SEGURIDAD = {
  ALTA: { texto: 'Seguro', variante: 'exito' },
  MEDIA: { texto: 'Probable', variante: 'alerta' },
  BAJA: { texto: 'Dudoso', variante: 'peligro' },
} as const satisfies Record<NonNullable<Seguridad>, { texto: string; variante: string }>;

/** Un renglón de la orden, con el ítem de la factura que le corresponde y su precio. */
export function RenglonFactura({
  renglon: r,
  fila: f,
  items,
  onElegirItem,
  onFactor,
  onCambio,
}: {
  renglon: OrdenCompra['renglones'][number];
  fila: FilaFactura;
  /** Todo lo que se leyó en la factura, en orden. */
  items: ItemLeido[];
  onElegirItem: (indice: number | null) => void;
  onFactor: (factor: number) => void;
  onCambio: (cambio: Partial<FilaFactura>) => void;
}) {
  const item = f.itemIndice === null ? null : items[f.itemIndice];
  const otraCantidad =
    item?.cantidad != null && item.cantidad !== r.cantidad && item.cantidad !== 0;
  const metros = metrosPorUnidad(nombreDelRenglon(r));

  return (
    <RenglonRevision
      incluido={f.incluir}
      titulo={nombreDelRenglon(r)}
      detalle={
        <>
          Pedido: {formatearNumero(r.cantidad)} {r.unidad}
          {r.precioUnitario !== null && ` · hoy ${moneda(r.precioUnitario)}`}
        </>
      }
    >
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          En la factura
          {f.seguridad && (
            <Badge variant={ETIQUETA_SEGURIDAD[f.seguridad].variante}>
              {f.porEquivalencia ? 'Ya conocido' : ETIQUETA_SEGURIDAD[f.seguridad].texto}
            </Badge>
          )}
        </span>
        <NativeSelect
          className="w-full"
          aria-label={`Ítem de la factura para ${nombreDelRenglon(r)}`}
          value={f.itemIndice ?? ''}
          onChange={(e) => onElegirItem(e.target.value === '' ? null : Number(e.target.value))}
        >
          <NativeSelectOption value="">— Ninguno —</NativeSelectOption>
          {items.map((i) => (
            <NativeSelectOption key={i.indice} value={i.indice}>
              {textoItem(i)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {f.factor > 1 && item && (
          <span className="text-xs text-exito">
            {item.cantidad !== null
              ? `Viene por metro: ${formatearNumero(item.cantidad)} m son ${formatearNumero(item.cantidad / f.factor)} ${r.unidad} de ${formatearNumero(f.factor)} m.`
              : 'Viene por metro.'}{' '}
            El precio va por {r.unidad} (× {formatearNumero(f.factor)}).{' '}
            <Button
              variant="link"
              className="h-auto p-0 text-xs underline max-sm:min-h-11"
              onClick={() => onFactor(1)}
            >
              Usar el de la factura
            </Button>
          </span>
        )}
        {f.factor === 1 && otraCantidad && (
          <span className="text-xs text-alerta">
            La factura dice {formatearNumero(item!.cantidad!)}: si viene por caja o por paquete,
            ajustá el precio por unidad.
          </span>
        )}
        {f.factor === 1 && metros !== null && item?.precioUnitario && (
          <Button
            variant="outline"
            size="sm"
            className="bg-card max-sm:h-11"
            onClick={() => onFactor(metros)}
          >
            Viene por metro (× {formatearNumero(metros)})
          </Button>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2.5">
        <CampoNumero
          className="min-w-0 flex-1"
          aria-label={`Precio sin IVA de ${nombreDelRenglon(r)}`}
          valor={f.precio}
          onCambio={(precio) => onCambio({ precio, incluir: true })}
          min={0}
          step="0.01"
        />
        <Casilla
          className="w-auto! shrink-0"
          etiqueta="Cargar"
          marcada={f.incluir}
          onCambio={(incluir) => onCambio({ incluir })}
        />
      </div>
    </RenglonRevision>
  );
}

/** «ROD. 6204 2RS · 4 × $ 6.050,00», para el desplegable. */
function textoItem(i: ItemLeido): string {
  const partes = [i.codigo ? `${i.codigo} ${i.descripcion}` : i.descripcion];
  if (i.cantidad !== null && i.precioUnitario !== null) {
    partes.push(`${formatearNumero(i.cantidad)} × ${moneda(i.precioUnitario)}`);
  } else if (i.precioUnitario !== null) {
    partes.push(moneda(i.precioUnitario));
  }
  return partes.join(' · ') + (i.cierra ? '' : ' (revisar)');
}
