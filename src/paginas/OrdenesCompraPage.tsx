import { cn } from 'cn';
import { Plus, Printer, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOrdenes, type FiltrosOrdenes } from '@/api/ordenesCompra';
import { ComboProveedor } from '@/componentes/ComboProveedor';
import { useBusquedaDemorada, useListaEnUrl, type EsquemaFiltros } from '@/lib/listaEnUrl';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { formatearFecha } from '@/lib/formato';
import { descargarPdfOrdenCompra } from '@/lib/pdfOrdenCompra';
import { EnviarOrden } from '@/componentes/EnviarOrden';
import { ETIQUETA_ESTADO_ORDEN, quienesRecibieron } from '@/tipos/ordenCompra';
import type { EstadoOrdenCompra, OrdenCompra } from '@/tipos/ordenCompra';
import { P, usePuede } from '@/lib/permisos';
import { VARIANTE_ESTADO, moneda } from '@/componentes/ordenesCompra/formato';
import { ModalNuevaOrden } from '@/componentes/ordenesCompra/ModalNuevaOrden';
import { ModalDetalleOrden } from '@/componentes/ordenesCompra/ModalDetalleOrden';
import { Campo, CampoCompuesto } from '@/componentes/Campos';
import { Atajos, CabeceraPagina, CampoBuscar, Paginacion } from '@/componentes/Pagina';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import type { VueltaDeFactura } from '@/paginas/PreciosFacturaPage';

const LIMITE = 20;

const ESTADOS = Object.keys(ETIQUETA_ESTADO_ORDEN) as EstadoOrdenCompra[];

/** Todo lo que se puede filtrar, en la dirección: volver de una orden deja la lista igual. */
interface Filtros extends FiltrosOrdenes {
  buscar?: string;
  estado?: EstadoOrdenCompra;
  /** Solo para mostrar el proveedor elegido; filtra el id. */
  proveedorNombre?: string;
}

const ESQUEMA: EsquemaFiltros<Filtros> = {
  buscar: 'texto',
  estado: 'texto',
  proveedorId: 'texto',
  proveedorNombre: 'texto',
  fechaDesde: 'texto',
  fechaHasta: 'texto',
  precios: 'texto',
  factura: 'texto',
  atrasadas: 'si',
  conProblemas: 'si',
};

/**
 * Los atajos: lo que más se busca, a un toque. Cada uno es un filtro que se
 * prende y se apaga, y se combinan entre sí (falta precio + sin factura = lo
 * que hay que completar).
 */
const ATAJOS: {
  texto: string;
  ayuda: string;
  activo: (f: Filtros) => boolean;
  cambio: (activo: boolean) => Partial<Filtros>;
}[] = [
  {
    texto: 'Falta precio',
    ayuda: 'Al menos un renglón sin precio',
    activo: (f) => f.precios === 'faltan',
    cambio: (a) => ({ precios: a ? undefined : 'faltan' }),
  },
  {
    texto: 'Sin factura',
    ayuda: 'Sin factura adjunta en Comprobantes',
    activo: (f) => f.factura === 'sin',
    cambio: (a) => ({ factura: a ? undefined : 'sin' }),
  },
  {
    texto: 'Atrasadas',
    ayuda:
      'Esperan mercadería y ya pasó la entrega estimada (o, sin fecha, más de 7 días de emitidas)',
    activo: (f) => Boolean(f.atrasadas),
    cambio: (a) => ({ atrasadas: !a }),
  },
  {
    texto: 'Con problemas',
    ayuda: 'Tuvieron una devolución o se cerraron con faltante',
    activo: (f) => Boolean(f.conProblemas),
    cambio: (a) => ({ conProblemas: !a }),
  },
];

/** Cuántos filtros del panel están puestos (los atajos y el buscador se ven solos). */
function filtrosDelPanel(f: Filtros): number {
  return [
    f.proveedorId,
    f.fechaDesde,
    f.fechaHasta,
    f.precios === 'completos',
    f.factura === 'con',
  ].filter(Boolean).length;
}

/**
 * Con qué papel llegó la mercadería.
 *
 * Una orden se cierra con remito o con factura, así que puede tener uno, el
 * otro, o los dos. Se muestran los que haya y no se inventa un guion cuando la
 * orden todavía no llegó: ahí no hay comprobante porque no tiene que haberlo.
 */
function comprobanteDe(orden: OrdenCompra): string {
  const partes = [
    orden.remito ? `Remito ${orden.remito}` : '',
    orden.factura ? `Factura ${orden.factura}` : '',
  ].filter(Boolean);
  return partes.join(' · ') || '—';
}

export function OrdenesCompraPage() {
  const { filtros, pagina, cambiarFiltros, reemplazarFiltros, irAPagina } =
    useListaEnUrl<Filtros>(ESQUEMA);
  const [buscar, setBuscar] = useBusquedaDemorada(filtros.buscar, (b) =>
    cambiarFiltros({ buscar: b }),
  );
  const [panelAbierto, setPanelAbierto] = useState(() => filtrosDelPanel(filtros) > 0);
  const [modalAlta, setModalAlta] = useState(false);
  // Al volver de «Precios desde la factura» se reabre el detalle de esa orden.
  const location = useLocation();
  const navigate = useNavigate();
  const [vuelta] = useState(() => location.state as VueltaDeFactura | null);
  const [ordenAbierta, setOrdenAbierta] = useState<OrdenCompra | null>(
    vuelta?.abrirOrden ?? null,
  );
  useEffect(() => {
    // Que recargar la página no la vuelva a abrir.
    if (vuelta) navigate({ search: location.search }, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [ordenAEnviar, setOrdenAEnviar] = useState<OrdenCompra | null>(null);
  // Mandarle la orden a un tercero usando la casilla de la empresa no es lo
  // mismo que prepararla, por eso tiene permiso propio. Quien no lo tenga
  // sigue con el flujo de siempre: descargar el PDF y mandarlo por su cuenta.
  const puede = usePuede();
  const puedeEnviar = puede(P.ORDENES_ENVIAR);

  /**
   * Abre la pantalla de envío y cierra la que estaba.
   *
   * Cerrar las otras es la parte que importa: la de envío se abre desde el
   * detalle y desde el alta, y dejar las dos abiertas las apilaba una encima de
   * otra. Cuál tapaba a cuál dependía del orden en el JSX, no de lo que la
   * persona acababa de tocar, así que el botón parecía no hacer nada.
   */
  const alEnviar = puedeEnviar
    ? (orden: OrdenCompra) => {
        setOrdenAbierta(null);
        setModalAlta(false);
        setOrdenAEnviar(orden);
      }
    : undefined;

  const { buscar: busquedaDebounced = '', estado = '', proveedorNombre, ...resto } = filtros;
  void proveedorNombre;
  const { data, isLoading, error } = useOrdenes(pagina, LIMITE, busquedaDebounced, estado, resto);
  const hayFiltros = Object.keys(filtros).length > 0;
  const enPanel = filtrosDelPanel(filtros);
  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  return (
    <>
      <CabeceraPagina titulo="Órdenes de compra">
        <Button onClick={() => setModalAlta(true)}>
          <Plus aria-hidden />
          Nueva orden
        </Button>
      </CabeceraPagina>

      <div className="mb-3 flex flex-wrap gap-2">
        <CampoBuscar
          className="min-w-0 flex-[1_1_20rem]"
          valor={buscar}
          onCambio={setBuscar}
          placeholder="Buscar por orden, proveedor, remito, factura o material…"
        />
        <NativeSelect
          className="w-52 max-sm:w-auto max-sm:flex-1"
          value={estado}
          onChange={(e) =>
            cambiarFiltros({ estado: (e.target.value || undefined) as EstadoOrdenCompra })
          }
          aria-label="Filtrar por estado"
        >
          <NativeSelectOption value="">Todos los estados</NativeSelectOption>
          {ESTADOS.map((e) => (
            <NativeSelectOption key={e} value={e}>
              {ETIQUETA_ESTADO_ORDEN[e]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          variant={enPanel > 0 ? 'default' : 'outline'}
          className={cn('max-sm:h-11', enPanel === 0 && 'bg-card')}
          aria-expanded={panelAbierto}
          onClick={() => setPanelAbierto((v) => !v)}
        >
          <SlidersHorizontal aria-hidden />
          Más filtros{enPanel > 0 ? ` (${enPanel})` : ''}
        </Button>
      </div>

      <Atajos
        atajos={ATAJOS.map((a) => {
          const activo = a.activo(filtros);
          return {
            texto: a.texto,
            ayuda: a.ayuda,
            activo,
            onCambiar: () => cambiarFiltros(a.cambio(activo)),
          };
        })}
      >
        {hayFiltros && (
          <Button
            variant="ghost"
            size="sm"
            className="max-sm:h-11"
            onClick={() => {
              setBuscar('');
              reemplazarFiltros({});
            }}
          >
            <X aria-hidden />
            Limpiar filtros
          </Button>
        )}
      </Atajos>

      {panelAbierto && <PanelFiltros filtros={filtros} onCambio={cambiarFiltros} />}

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {hayFiltros
            ? 'No hay órdenes que coincidan con el filtro.'
            : 'Todavía no creaste ninguna orden de compra.'}
        </EstadoVacio>
      )}

      {data && data.datos.length > 0 && (
        <TablaTarjetas
          columnas={[
            'Número',
            'Proveedor',
            'Fecha',
            'Ítems',
            'Total',
            'Estado',
            'Comprobante',
            '',
          ]}
        >
          {data.datos.map((orden) => (
            <Fila key={orden.id}>
              <CeldaTitulo className="whitespace-nowrap">{orden.numero}</CeldaTitulo>
              <Celda etiqueta="Proveedor">{orden.proveedorNombre ?? '—'}</Celda>
              <Celda etiqueta="Fecha">
                {formatearFecha(orden.fecha)}
                {(orden.pedidaPorNombre ?? orden.creadoPorNombre) && (
                  <span className="block text-xs text-muted-foreground">
                    Pidió {orden.pedidaPorNombre ?? orden.creadoPorNombre}
                  </span>
                )}
              </Celda>
              <Celda etiqueta="Ítems">{orden.renglones.length}</Celda>
              <Celda etiqueta="Total" className="whitespace-nowrap tabular-nums">
                {moneda(orden.total)}
              </Celda>
              <Celda etiqueta="Estado">
                <Badge variant={VARIANTE_ESTADO[orden.estado]}>
                  {ETIQUETA_ESTADO_ORDEN[orden.estado]}
                </Badge>
              </Celda>
              <Celda etiqueta="Comprobante">
                {comprobanteDe(orden)}
                {quienesRecibieron(orden).length > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    Recibió {quienesRecibieron(orden).join(', ')}
                  </span>
                )}
              </Celda>
              <CeldaAcciones>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-card"
                  onClick={() => setOrdenAbierta(orden)}
                >
                  Ver
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-card"
                  onClick={() => descargarPdfOrdenCompra(orden)}
                  title="Descargar la orden en PDF para imprimir o enviar"
                >
                  <Printer aria-hidden />
                  PDF
                </Button>
              </CeldaAcciones>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      {data && (
        <Paginacion
          pagina={pagina}
          paginas={totalPaginas}
          total={`${data.total} órdenes`}
          onCambiar={irAPagina}
        />
      )}

      <ModalNuevaOrden
        abierto={modalAlta}
        onCerrar={() => setModalAlta(false)}
        onEnviar={alEnviar}
      />
      {ordenAEnviar && <EnviarOrden orden={ordenAEnviar} onCerrar={() => setOrdenAEnviar(null)} />}
      {ordenAbierta && (
        <ModalDetalleOrden
          orden={ordenAbierta}
          preciosRecienGuardados={
            vuelta?.abrirOrden.id === ordenAbierta.id && Boolean(vuelta.preciosGuardados)
          }
          onCerrar={() => setOrdenAbierta(null)}
          onEnviar={alEnviar}
        />
      )}
    </>
  );
}

/** Los filtros que se usan de vez en cuando. Los de todos los días son los atajos. */
function PanelFiltros({
  filtros,
  onCambio,
}: {
  filtros: Filtros;
  onCambio: (cambio: Partial<Filtros>) => void;
}) {
  return (
    <Card size="sm" className="mb-4 overflow-visible">
      <CardContent className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(13.5rem,2fr)_repeat(4,minmax(0,1fr))]">
        <CampoCompuesto etiqueta="Proveedor" className="max-lg:col-span-full">
          <ComboProveedor
            key={filtros.proveedorId ?? 'ninguno'}
            etiqueta="Proveedor"
            inicial={
              filtros.proveedorId
                ? { id: filtros.proveedorId, nombre: filtros.proveedorNombre ?? '' }
                : null
            }
            onCambio={(p) => onCambio({ proveedorId: p?.id, proveedorNombre: p?.nombre })}
          />
        </CampoCompuesto>
        <Campo etiqueta="Desde">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filtros.fechaDesde ?? ''}
              max={filtros.fechaHasta}
              onChange={(e) => onCambio({ fechaDesde: e.target.value || undefined })}
            />
          )}
        </Campo>
        <Campo etiqueta="Hasta">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filtros.fechaHasta ?? ''}
              min={filtros.fechaDesde}
              onChange={(e) => onCambio({ fechaHasta: e.target.value || undefined })}
            />
          )}
        </Campo>
        <Campo etiqueta="Precios">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={filtros.precios ?? ''}
              onChange={(e) =>
                onCambio({ precios: (e.target.value || undefined) as Filtros['precios'] })
              }
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              <NativeSelectOption value="completos">Con todos los precios</NativeSelectOption>
              <NativeSelectOption value="faltan">Falta algún precio</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Factura">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={filtros.factura ?? ''}
              onChange={(e) =>
                onCambio({ factura: (e.target.value || undefined) as Filtros['factura'] })
              }
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              <NativeSelectOption value="con">Con factura adjunta</NativeSelectOption>
              <NativeSelectOption value="sin">Sin factura adjunta</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
      </CardContent>
    </Card>
  );
}
