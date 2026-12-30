import { Check, Mail, PackageCheck, Pencil, Printer, ScanText, Undo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useComprobantes } from '@/api/comprobantes';
import {
  useAnularOrden,
  useCerrarConFaltante,
  useCorregirPrecios,
  useEliminarOrden,
  useEmitirOrden,
  useEnviosDeOrden,
} from '@/api/ordenesCompra';
import { Acciones, CuerpoVentana, Nota, Recuadro } from '@/componentes/Campos';
import { ComprobantesOrden } from '@/componentes/ComprobantesOrden';
import { MensajeError } from '@/componentes/Estados';
import { ListaEnvios } from '@/componentes/ListaEnvios';
import { Modal } from '@/componentes/Modal';
import { Pestanas, type Pestana } from '@/componentes/Pestanas';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { confirmar } from '@/lib/confirmar';
import { descargarPdfOrdenCompra } from '@/lib/pdfOrdenCompra';
import { P, usePuede } from '@/lib/permisos';
import type { OrdenCompra } from '@/tipos/ordenCompra';
import { CerrarConFaltante } from './CerrarConFaltante';
import { DevolverMercaderia } from './DevolverMercaderia';
import { EncabezadoOrden, TextoCon } from './EncabezadoOrden';
import { DevolucionesOrden, EntregasOrden } from './MovimientosOrden';
import { ReclamarFaltante } from './ReclamarFaltante';
import { RecibirMercaderia } from './RecibirMercaderia';
import { RenglonesOrden, type Precios } from './RenglonesOrden';

type Seccion = 'detalle' | 'entregas' | 'devoluciones' | 'comprobantes' | 'envios';

/**
 * El detalle de una orden de compra.
 *
 * Arriba, siempre a la vista: quién, en qué estado, cuánto, y la acción que
 * toca ahora (enviarla, recibirla, reclamar lo que falta). Abajo, pestañas:
 * el detalle, las entregas, los comprobantes y los envíos. Antes era todo una
 * columna y para llegar a «Recibir» había que bajar hasta el final.
 *
 * Los formularios —recibir, cerrar con faltante, corregir precios— se abren
 * debajo del encabezado, donde se está mirando, y no al pie.
 */
export function ModalDetalleOrden({
  orden: ordenDeLaLista,
  onCerrar,
  onEnviar,
  preciosRecienGuardados = false,
}: {
  orden: OrdenCompra;
  onCerrar: () => void;
  onEnviar?: (orden: OrdenCompra) => void;
  /** Vuelve de cargar los precios desde la factura: se avisa que quedaron. */
  preciosRecienGuardados?: boolean;
}) {
  // La orden llega de la lista. Al corregir precios o recibir, el servidor
  // devuelve la nueva, y es la que tienen que usar la tabla, el PDF y el envío.
  const [orden, setOrden] = useState(ordenDeLaLista);
  const puede = usePuede();
  const [pestana, setPestana] = useState<Seccion>('detalle');

  const corregir = useCorregirPrecios(orden.id);
  const emitir = useEmitirOrden(orden.id);
  const anular = useAnularOrden(orden.id);
  const eliminar = useEliminarOrden();
  const cerrarConFaltante = useCerrarConFaltante(orden.id);
  const comprobantes = useComprobantes(orden.id, orden.estado !== 'BORRADOR');
  const envios = useEnviosDeOrden(orden.id, orden.estado !== 'BORRADOR');

  const [editandoPrecios, setEditandoPrecios] = useState(false);
  const [precios, setPrecios] = useState<Precios>({});
  const [preciosGuardados, setPreciosGuardados] = useState(preciosRecienGuardados);
  const navigate = useNavigate();
  const [mostrarRecepcion, setMostrarRecepcion] = useState(false);
  const [recienRecibida, setRecienRecibida] = useState(false);
  const [reclamando, setReclamando] = useState(false);
  const [devolviendo, setDevolviendo] = useState(false);
  const [recienDevuelta, setRecienDevuelta] = useState(false);
  const [cerrandoConFaltante, setCerrandoConFaltante] = useState(false);
  const [motivoFaltante, setMotivoFaltante] = useState('');

  // Las órdenes de antes de las entregas pueden no traerlas.
  const recepciones = orden.recepciones ?? [];
  /** Lo que todavía falta entregar. */
  const pendientes = orden.renglones.filter((r) => r.pendiente > 0);
  const esperaMercaderia = orden.estado === 'EMITIDA' || orden.estado === 'RECIBIDA_PARCIAL';
  // La columna de lo recibido se muestra cuando hay algo que contar.
  const mostrarRecibido =
    orden.estado === 'RECIBIDA_PARCIAL' || orden.cerradaConFaltante || recepciones.length > 1;
  const puedeCorregirPrecios =
    puede(P.ORDENES_EDITAR) &&
    (orden.estado === 'EMITIDA' ||
      orden.estado === 'RECIBIDA_PARCIAL' ||
      orden.estado === 'RECIBIDA');
  /** Hay un formulario abierto: las acciones del encabezado se apartan. */
  const formularioAbierto =
    mostrarRecepcion || cerrandoConFaltante || editandoPrecios || devolviendo;
  const devoluciones = orden.devoluciones ?? [];
  // Se devuelve de lo que ya llegó: de una orden recibida, toda o en parte.
  const puedeDevolver =
    puede(P.ORDENES_RECIBIR) &&
    (orden.estado === 'RECIBIDA' || orden.estado === 'RECIBIDA_PARCIAL') &&
    orden.renglones.some((r) => r.materialId && r.cantidadRecibida - r.cantidadDevuelta > 0.0005);

  const empezarAEditarPrecios = () => {
    setPrecios(
      Object.fromEntries(orden.renglones.map((r) => [r.id, r.precioUnitario ?? undefined])),
    );
    setPreciosGuardados(false);
    setPestana('detalle');
    setEditandoPrecios(true);
  };

  // Solo los que cambiaron y tienen un precio cargado.
  const preciosCambiados = orden.renglones
    .filter((r) => {
      const nuevo = precios[r.id];
      return nuevo !== undefined && nuevo > 0 && nuevo !== r.precioUnitario;
    })
    .map((r) => ({ renglonId: r.id, precioUnitario: precios[r.id] as number }));

  const guardarPrecios = async () => {
    try {
      setOrden(await corregir.mutateAsync(preciosCambiados));
      setEditandoPrecios(false);
      setPreciosGuardados(true);
    } catch {
      // El rechazo se muestra abajo.
    }
  };

  const errorAccion =
    emitir.error ?? anular.error ?? eliminar.error ?? corregir.error ?? cerrarConFaltante.error;

  const pestanas: Pestana<Seccion>[] = [
    { id: 'detalle', titulo: 'Detalle', cuenta: orden.renglones.length },
    // Con una sola entrega completa, el encabezado ya dice el remito.
    ...(mostrarRecibido && recepciones.length > 0
      ? [{ id: 'entregas' as const, titulo: 'Entregas', cuenta: recepciones.length }]
      : []),
    ...(devoluciones.length > 0
      ? [{ id: 'devoluciones' as const, titulo: 'Devoluciones', cuenta: devoluciones.length }]
      : []),
    ...(orden.estado !== 'BORRADOR'
      ? [
          {
            id: 'comprobantes' as const,
            titulo: 'Comprobantes',
            cuenta: comprobantes.data?.length,
          },
          { id: 'envios' as const, titulo: 'Envíos', cuenta: envios.data?.length },
        ]
      : []),
  ];

  return (
    <Modal titulo={`Orden ${orden.numero}`} abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        {/* ── Encabezado: siempre a la vista ── */}
        <EncabezadoOrden orden={orden}>
          {!formularioAbierto && (
            // En el celular: la principal ocupa todo el ancho, las demás de a dos.
            <div
              data-slot="acciones-orden"
              className="mt-1 flex flex-wrap gap-2 max-sm:*:h-auto max-sm:*:min-h-11 max-sm:*:flex-[1_1_calc(50%-0.5rem)] max-sm:*:whitespace-normal"
            >
              {orden.estado === 'BORRADOR' && (
                <Button
                  className="max-sm:basis-full!"
                  disabled={emitir.isPending}
                  onClick={async () => {
                    // Imprimir y marcar como enviada es un solo gesto.
                    await descargarPdfOrdenCompra(orden);
                    await emitir.mutateAsync();
                    onEnviar?.(orden);
                    onCerrar();
                  }}
                >
                  <Printer aria-hidden />
                  {emitir.isPending ? 'Procesando…' : 'Imprimir y enviar al proveedor'}
                </Button>
              )}
              {esperaMercaderia && (
                <Button
                  className="max-sm:basis-full!"
                  onClick={() => {
                    setRecienRecibida(false);
                    setMostrarRecepcion(true);
                  }}
                >
                  <PackageCheck aria-hidden />
                  {orden.estado === 'EMITIDA' ? 'Recibir mercadería' : 'Recibir otra entrega'}
                </Button>
              )}
              {puedeDevolver && (
                <Button
                  variant="outline"
                  title="Devolverle mercadería al proveedor, con su nota de crédito"
                  onClick={() => {
                    setRecienDevuelta(false);
                    setPestana('detalle');
                    setDevolviendo(true);
                  }}
                >
                  <Undo2 aria-hidden />
                  Devolver al proveedor
                </Button>
              )}
              {orden.estado === 'RECIBIDA_PARCIAL' && (
                <Button variant="outline" onClick={() => setReclamando(true)}>
                  <Mail aria-hidden />
                  Reclamar lo que falta
                </Button>
              )}
              {onEnviar && orden.estado !== 'BORRADOR' && (
                <Button
                  variant="outline"
                  aria-label="Enviar al proveedor"
                  title="Enviar al proveedor"
                  onClick={() => onEnviar(orden)}
                >
                  <Mail aria-hidden />
                  Enviar
                </Button>
              )}
              <Button
                variant="outline"
                aria-label="Descargar PDF"
                title="Descargar PDF"
                onClick={() => descargarPdfOrdenCompra(orden)}
              >
                <Printer aria-hidden />
                PDF
              </Button>
              {puedeCorregirPrecios && (
                <>
                  <Button
                    variant="outline"
                    aria-label="Cargar o corregir precios"
                    title="Cargar o corregir precios"
                    onClick={empezarAEditarPrecios}
                  >
                    <Pencil aria-hidden />
                    Precios
                  </Button>
                  <Button
                    variant="outline"
                    title="Leer los precios de la factura del proveedor"
                    onClick={() => navigate(`/ordenes-compra/${orden.id}/factura`)}
                  >
                    <ScanText aria-hidden />
                    Desde la factura
                  </Button>
                </>
              )}
              {orden.estado === 'RECIBIDA_PARCIAL' && (
                <Button variant="outline" onClick={() => setCerrandoConFaltante(true)}>
                  Cerrar con lo que llegó
                </Button>
              )}
              {(orden.estado === 'BORRADOR' || orden.estado === 'EMITIDA') && (
                <Button
                  variant="destructive"
                  disabled={anular.isPending}
                  onClick={async () => {
                    if (
                      !(await confirmar({
                        titulo: `¿Anular la orden ${orden.numero}?`,
                        aceptar: 'Anular la orden',
                        peligro: true,
                      }))
                    )
                      return;
                    await anular.mutateAsync();
                    onCerrar();
                  }}
                >
                  Anular
                </Button>
              )}
            </div>
          )}
        </EncabezadoOrden>

        {/* ── Cómo está: una línea, solo cuando dice algo ── */}
        {orden.estado === 'RECIBIDA_PARCIAL' && !formularioAbierto && (
          <Alert variant="aviso" role={recienRecibida ? 'status' : 'note'}>
            <Check aria-hidden />
            <AlertDescription>
              {recienRecibida ? 'Entrega registrada. ' : ''}
              Llegó una parte y ya sumó al stock. Falta{' '}
              {pendientes.length === 1 ? 'un renglón' : `${pendientes.length} renglones`}:
              reclamalo, o recibilo cuando llegue.
            </AlertDescription>
          </Alert>
        )}
        {orden.estado === 'RECIBIDA' && orden.cerradaConFaltante && (
          <Alert variant="aviso" role="note">
            <AlertDescription>
              Cerrada con lo que llegó: lo que faltó quedó sin recibir.
              {orden.motivoFaltante && (
                <>
                  {' '}
                  Motivo: <strong>{orden.motivoFaltante}</strong>.
                </>
              )}
            </AlertDescription>
          </Alert>
        )}
        {orden.estado === 'RECIBIDA' && !orden.cerradaConFaltante && recienRecibida && (
          <Hecho>Orden finalizada: la mercadería ingresó al stock.</Hecho>
        )}
        {preciosGuardados && (
          <Hecho>
            Precios guardados. Descargá el PDF de nuevo (o enviáselo) para que el proveedor tenga la
            orden completa.
          </Hecho>
        )}
        {errorAccion && <MensajeError error={errorAccion} />}

        {recienDevuelta && (
          <Hecho>
            Devolución registrada: lo devuelto salió del pañol. Adjuntá la nota de crédito en
            Comprobantes si todavía no está.
          </Hecho>
        )}

        {/* ── Los formularios, donde se está mirando ── */}
        {devolviendo && (
          <DevolverMercaderia
            orden={orden}
            onCancelar={() => setDevolviendo(false)}
            onListo={(actualizada) => {
              setOrden(actualizada);
              setDevolviendo(false);
              setRecienDevuelta(true);
            }}
          />
        )}
        {mostrarRecepcion && (
          <RecibirMercaderia
            orden={orden}
            onCancelar={() => setMostrarRecepcion(false)}
            onListo={(actualizada) => {
              // Queda abierta con la orden nueva: si llegó una parte, desde acá
              // mismo se reclama lo que falta.
              setOrden(actualizada);
              setMostrarRecepcion(false);
              setRecienRecibida(true);
              setPestana('detalle');
            }}
          />
        )}
        {cerrandoConFaltante && (
          <CerrarConFaltante
            motivo={motivoFaltante}
            onMotivo={setMotivoFaltante}
            cerrando={cerrarConFaltante.isPending}
            onCancelar={() => setCerrandoConFaltante(false)}
            onConfirmar={async () => {
              try {
                setOrden(await cerrarConFaltante.mutateAsync(motivoFaltante.trim()));
                setCerrandoConFaltante(false);
              } catch {
                // El rechazo se muestra arriba.
              }
            }}
          />
        )}

        {/* ── Pestañas ── */}
        {!mostrarRecepcion && !cerrandoConFaltante && (
          <Pestanas
            etiqueta="Secciones de la orden"
            pestanas={pestanas}
            elegida={pestana}
            onCambio={setPestana}
          >
            {pestana === 'detalle' && (
              <>
                <RenglonesOrden
                  orden={orden}
                  mostrarRecibido={mostrarRecibido}
                  precios={editandoPrecios ? precios : null}
                  onPrecio={(id, p) => setPrecios((ps) => ({ ...ps, [id]: p }))}
                  onCerrar={onCerrar}
                />

                {editandoPrecios && (
                  <Recuadro>
                    <Nota>
                      Solo cambian los precios: las cantidades y los materiales quedan como están
                      {orden.estado === 'RECIBIDA' ? ', y el stock no se mueve' : ''}. Después
                      descargá el PDF de nuevo para mandárselo al proveedor.
                    </Nota>
                    <Acciones>
                      <Button variant="outline" onClick={() => setEditandoPrecios(false)}>
                        Cancelar
                      </Button>
                      <Button
                        disabled={corregir.isPending || preciosCambiados.length === 0}
                        onClick={guardarPrecios}
                      >
                        {corregir.isPending ? 'Guardando…' : 'Guardar precios'}
                      </Button>
                    </Acciones>
                  </Recuadro>
                )}

                {orden.observaciones && (
                  <TextoCon nombre="Observaciones">{orden.observaciones}</TextoCon>
                )}
              </>
            )}

            {pestana === 'entregas' && <EntregasOrden orden={orden} />}

            {pestana === 'devoluciones' && <DevolucionesOrden orden={orden} />}

            {/* El papel del remito o la factura: se carga desde que la orden
                salió, a veces antes de terminar de contar la mercadería. */}
            {pestana === 'comprobantes' && <ComprobantesOrden ordenId={orden.id} />}

            {pestana === 'envios' &&
              (envios.data && envios.data.length > 0 ? (
                <ListaEnvios envios={envios.data} />
              ) : (
                <Nota>Todavía no se le mandó al proveedor.</Nota>
              ))}
          </Pestanas>
        )}
      </CuerpoVentana>

      {reclamando && <ReclamarFaltante orden={orden} onCerrar={() => setReclamando(false)} />}
    </Modal>
  );
}

/** Lo que se acaba de hacer salió bien. */
function Hecho({ children }: { children: ReactNode }) {
  return (
    <Alert variant="exito" role="status">
      <Check aria-hidden />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
