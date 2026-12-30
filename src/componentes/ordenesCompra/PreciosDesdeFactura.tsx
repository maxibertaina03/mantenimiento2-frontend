import { cn } from 'cn';
import { ArrowLeft, Check } from 'lucide-react';
import { useState } from 'react';
import { useAdjuntarComprobante, useComprobantes, useEnlaceComprobante } from '@/api/comprobantes';
import { useConfirmarPreciosFactura, useSugerirDesdeFactura } from '@/api/ordenesCompra';
import { Acciones, Campo, Nota } from '@/componentes/Campos';
import { Lista, Renglon } from '@/componentes/Datos';
import { MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import {
  aNeto,
  interpretarFactura,
  type FacturaLeida,
  type LetraFactura,
} from '@/lib/factura/interpretarFactura';
import { factorAutomatico, porUnidad } from '@/lib/factura/porMetro';
import { esAceptado, leerComprobante } from '@/lib/leerComprobante';
import { P, usePuede } from '@/lib/permisos';
import { nombreDelRenglon, type OrdenCompra } from '@/tipos/ordenCompra';
import { ElegirFactura } from './ElegirFactura';
import { FacturaOriginal } from './FacturaOriginal';
import { RenglonFactura, type FilaFactura } from './RenglonFactura';
import { ListaRevision } from './RenglonRevision';

/**
 * Cargar los precios de la orden leyendo la factura del proveedor. Es una
 * página entera: al revisar, la factura y los renglones van lado a lado.
 *
 * Tres pasos: elegir la factura (una ya adjuntada, o subir otra), leerla (en
 * el navegador: PDF o foto) y revisar. Nada se guarda hasta «Confirmar»: el
 * sistema propone qué ítem de la factura es cada renglón, y la persona dice
 * si es así. Lo que confirma se aprende para la próxima factura del proveedor.
 */
export function PreciosDesdeFactura({
  orden,
  onListo,
  onCerrar,
}: {
  orden: OrdenCompra;
  onListo: (orden: OrdenCompra) => void;
  onCerrar: () => void;
}) {
  const puede = usePuede();
  const { data: comprobantes } = useComprobantes(orden.id);
  const enlace = useEnlaceComprobante();
  const adjuntar = useAdjuntarComprobante(orden.id);
  const sugerir = useSugerirDesdeFactura(orden.id);
  const confirmar = useConfirmarPreciosFactura(orden.id);

  const [leyendo, setLeyendo] = useState<{ etapa: string; fraccion: number } | null>(null);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [factura, setFactura] = useState<FacturaLeida | null>(null);
  const [letra, setLetra] = useState<LetraFactura | null>(null);
  const [alicuota, setAlicuota] = useState(21);
  const [filas, setFilas] = useState<Record<string, FilaFactura>>({});
  /** La factura que se leyó, para mostrarla al lado de la revisión. */
  const [original, setOriginal] = useState<Blob | null>(null);

  const facturas = (comprobantes ?? []).filter((c) => c.tipo === 'FACTURA');

  const leer = async (archivo: Blob) => {
    setErrorLectura(null);
    setLeyendo({ etapa: 'Abriendo la factura', fraccion: 0 });
    try {
      const { leerFactura } = await import('@/lib/factura/leerTexto');
      const palabras = await leerFactura(archivo, (etapa, fraccion) =>
        setLeyendo({ etapa, fraccion }),
      );
      const leida = interpretarFactura(palabras);
      if (leida.items.length === 0) {
        setErrorLectura(
          leida.renglones === 0
            ? 'No se pudo leer texto en la factura. Si es una foto, probá con una más derecha, de cerca y con buena luz.'
            : 'Se leyó la factura, pero no se encontraron renglones con precios. Cargalos a mano con «Precios».',
        );
        return;
      }
      setLeyendo({ etapa: 'Relacionando con la orden', fraccion: 1 });
      const sugerencias = await sugerir.mutateAsync({
        items: leida.items.map(({ indice, codigo, descripcion, cantidad, precioUnitario }) => ({
          indice,
          codigo,
          descripcion,
          cantidad,
          precioUnitario,
        })),
        letra: leida.letra,
        alicuota: 21,
      });
      setOriginal(await comoPdfSiLoEs(archivo));
      setFactura(leida);
      setLetra(leida.letra);
      setFilas(
        Object.fromEntries(
          sugerencias.map((s) => {
            // Si vende por metro lo que pedimos por barra, el precio va por barra.
            const renglon = orden.renglones.find((r) => r.id === s.renglonId);
            const cantidad = s.itemIndice === null ? null : leida.items[s.itemIndice]?.cantidad;
            const factor = renglon
              ? factorAutomatico(nombreDelRenglon(renglon), renglon.cantidad, cantidad ?? null)
              : 1;
            return [
              s.renglonId,
              {
                itemIndice: s.itemIndice,
                precio: s.precioNeto === null ? undefined : porUnidad(s.precioNeto, factor),
                // Viene tildado solo si el nombre se parece (seguro o probable) Y los
                // números del renglón cierran (cantidad × precio = importe). Si el
                // OCR leyó mal un número, el nombre puede coincidir igual: el
                // precio, no. Eso lo decide la persona.
                incluir:
                  (s.seguridad === 'ALTA' || s.seguridad === 'MEDIA') &&
                  s.itemIndice !== null &&
                  leida.items[s.itemIndice]?.cierra === true,
                seguridad: s.seguridad,
                porEquivalencia: s.porEquivalencia,
                factor,
              },
            ];
          }),
        ),
      );
    } catch (e) {
      setErrorLectura(e instanceof Error ? e.message : 'No se pudo leer la factura.');
    } finally {
      setLeyendo(null);
    }
  };

  const leerAdjuntada = async (comprobanteId: string) => {
    try {
      const { url } = await enlace.mutateAsync({ ordenId: orden.id, id: comprobanteId });
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error('No se pudo bajar la factura adjuntada.');
      await leer(await respuesta.blob());
    } catch (e) {
      setErrorLectura(e instanceof Error ? e.message : 'No se pudo bajar la factura.');
    }
  };

  const leerArchivoNuevo = async (archivo: File) => {
    if (!esAceptado(archivo)) {
      setErrorLectura('La factura tiene que ser un PDF o una foto (JPG, PNG o WEBP).');
      return;
    }
    // Se adjunta a la orden, como cualquier comprobante, si se puede. Si no
    // se puede (sin permiso o sin almacén), se lee igual.
    if (puede(P.ORDENES_RECIBIR)) {
      try {
        const listo = await leerComprobante(archivo);
        await adjuntar.mutateAsync({
          archivoBase64: listo.archivoBase64,
          nombreArchivo: listo.nombreArchivo,
          tipo: 'FACTURA',
        });
      } catch {
        // No se pudo guardar el archivo: no impide leer los precios.
      }
    }
    await leer(archivo);
  };

  /** Cambiar la letra o el IVA recalcula los precios que vinieron de la factura. */
  const recalcular = (nuevaLetra: LetraFactura | null, nuevaAlicuota: number) => {
    setLetra(nuevaLetra);
    setAlicuota(nuevaAlicuota);
    if (!factura) return;
    setFilas((fs) =>
      Object.fromEntries(
        Object.entries(fs).map(([id, f]) => {
          const item = f.itemIndice === null ? null : factura.items[f.itemIndice];
          return [
            id,
            item?.precioUnitario
              ? {
                  ...f,
                  precio: porUnidad(aNeto(item.precioUnitario, nuevaLetra, nuevaAlicuota), f.factor),
                }
              : f,
          ];
        }),
      ),
    );
  };

  const elegirItem = (renglonId: string, indice: number | null) => {
    const item = indice === null ? null : factura!.items[indice];
    const renglon = orden.renglones.find((r) => r.id === renglonId)!;
    const factor = factorAutomatico(
      nombreDelRenglon(renglon),
      renglon.cantidad,
      item?.cantidad ?? null,
    );
    setFilas((fs) => ({
      ...fs,
      [renglonId]: {
        itemIndice: indice,
        precio: item?.precioUnitario
          ? porUnidad(aNeto(item.precioUnitario, letra, alicuota), factor)
          : undefined,
        incluir: indice !== null,
        seguridad: null,
        porEquivalencia: false,
        factor,
      },
    }));
  };

  /** Pasar el precio de la factura (por metro) a nuestra unidad, o volver al de la factura. */
  const cambiarFactor = (renglonId: string, factor: number) => {
    const f = filas[renglonId];
    const item = f.itemIndice === null ? null : factura!.items[f.itemIndice];
    if (!item?.precioUnitario) return;
    cambiarFila(renglonId, {
      factor,
      precio: porUnidad(aNeto(item.precioUnitario, letra, alicuota), factor),
    });
  };

  const cambiarFila = (renglonId: string, cambio: Partial<FilaFactura>) =>
    setFilas((fs) => ({ ...fs, [renglonId]: { ...fs[renglonId], ...cambio } }));

  const confirmadas = orden.renglones.filter((r) => {
    const f = filas[r.id];
    return f?.incluir && f.precio !== undefined && f.precio > 0;
  });

  const guardar = async () => {
    const actualizada = await confirmar.mutateAsync({
      precios: confirmadas.map((r) => ({ renglonId: r.id, precioUnitario: filas[r.id].precio! })),
      equivalencias: confirmadas.flatMap((r) => {
        const f = filas[r.id];
        const item = f.itemIndice === null ? null : factura!.items[f.itemIndice];
        return item && r.materialId
          ? [
              {
                materialId: r.materialId,
                codigoProveedor: item.codigo,
                descripcionProveedor: item.descripcion,
              },
            ]
          : [];
      }),
    });
    onListo(actualizada);
  };

  const usados = new Set(Object.values(filas).map((f) => f.itemIndice));
  const sinUsar = factura?.items.filter((i) => !usados.has(i.indice)) ?? [];
  const cuitDistinto =
    factura &&
    orden.proveedorCuit &&
    factura.cuits.length > 0 &&
    !factura.cuits.some((c) => c.replace(/\D/g, '') === orden.proveedorCuit!.replace(/\D/g, ''));

  const comparando = factura !== null && !leyendo;

  return (
    // Al revisar ocupa todo el alto y todo el ancho: la factura y los renglones
    // se ven sin desplazar la página. En el teléfono, una debajo de la otra.
    <div
      data-slot={comparando ? 'comparar-factura' : 'elegir-factura'}
      className={cn(comparando && 'max-w-none! flex-col md:flex md:h-[calc(100dvh-2.75rem)]')}
    >
      <CabeceraPagina
        titulo="Precios desde la factura"
        detalle={`${orden.numero} · ${orden.proveedorNombre}`}
      >
        <Button variant="outline" className="bg-card" onClick={onCerrar}>
          <ArrowLeft aria-hidden />
          Volver a la orden
        </Button>
      </CabeceraPagina>

      {!factura && !leyendo && (
        <div className="flex max-w-3xl flex-col gap-4">
          <ElegirFactura
            proveedor={orden.proveedorNombre}
            facturas={facturas}
            abriendo={enlace.isPending}
            onLeerAdjuntada={(id) => void leerAdjuntada(id)}
            onSubir={(archivo) => void leerArchivoNuevo(archivo)}
          />
          {errorLectura && (
            <Alert variant="aviso">
              <AlertDescription>{errorLectura}</AlertDescription>
            </Alert>
          )}
          {sugerir.error && <MensajeError error={sugerir.error} />}
        </div>
      )}

      {leyendo && (
        <div className="flex max-w-3xl flex-col gap-2.5 py-6" role="status">
          <span>{leyendo.etapa}…</span>
          <progress
            className="h-2.5 w-full accent-primary"
            aria-label={leyendo.etapa}
            value={leyendo.fraccion}
            max={1}
          />
        </div>
      )}

      {comparando && (
        <div className="flex min-h-0 flex-1 flex-col gap-4 md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] md:gap-x-5">
          <div
            data-slot="factura-revision"
            className="flex min-h-0 flex-col gap-3 md:overflow-y-auto md:p-1"
          >
            <div className="flex flex-wrap gap-3">
              <Campo etiqueta="Tipo de factura" className="flex-[1_1_11rem]">
                {(p) => (
                  <NativeSelect
                    {...p}
                    className="w-full"
                    value={letra ?? ''}
                    onChange={(e) =>
                      recalcular((e.target.value || null) as LetraFactura | null, alicuota)
                    }
                  >
                    <NativeSelectOption value="">No sé</NativeSelectOption>
                    <NativeSelectOption value="A">A (precios sin IVA)</NativeSelectOption>
                    <NativeSelectOption value="B">B (precios con IVA)</NativeSelectOption>
                    <NativeSelectOption value="C">C (sin IVA)</NativeSelectOption>
                  </NativeSelect>
                )}
              </Campo>
              {letra === 'B' && (
                <Campo etiqueta="IVA" className="flex-[1_1_11rem]">
                  {(p) => (
                    <NativeSelect
                      {...p}
                      className="w-full"
                      value={alicuota}
                      onChange={(e) => recalcular(letra, Number(e.target.value))}
                    >
                      <NativeSelectOption value={21}>21 %</NativeSelectOption>
                      <NativeSelectOption value={10.5}>10,5 %</NativeSelectOption>
                      <NativeSelectOption value={27}>27 %</NativeSelectOption>
                    </NativeSelect>
                  )}
                </Campo>
              )}
            </div>
            <Nota>
              Se guarda el precio <strong>sin IVA</strong>. Revisá cada renglón: lo marcado «Seguro»
              o «Probable» viene tildado; lo «Dudoso», no.
            </Nota>
            {cuitDistinto && (
              <Alert variant="aviso">
                <AlertDescription>
                  El CUIT de la factura ({factura.cuits.join(', ')}) no es el del proveedor de la
                  orden ({orden.proveedorCuit}). ¿Es la factura correcta?
                </AlertDescription>
              </Alert>
            )}

            <ListaRevision>
              {orden.renglones.map(
                (r) =>
                  filas[r.id] && (
                    <RenglonFactura
                      key={r.id}
                      renglon={r}
                      fila={filas[r.id]}
                      items={factura.items}
                      onElegirItem={(indice) => elegirItem(r.id, indice)}
                      onFactor={(factor) => cambiarFactor(r.id, factor)}
                      onCambio={(cambio) => cambiarFila(r.id, cambio)}
                    />
                  ),
              )}
            </ListaRevision>

            {sinUsar.length > 0 && (
              <details>
                <summary className="cursor-pointer text-sm text-muted-foreground max-sm:py-3">
                  {sinUsar.length === 1
                    ? '1 renglón de la factura no se relacionó'
                    : `${sinUsar.length} renglones de la factura no se relacionaron`}
                </summary>
                <Lista>
                  {sinUsar.map((i) => (
                    <Renglon key={i.indice} className="py-1.5 text-xs wrap-anywhere">
                      {i.textoOriginal}
                    </Renglon>
                  ))}
                </Lista>
              </details>
            )}

            {confirmar.error && <MensajeError error={confirmar.error} />}
          </div>

          {original && <FacturaOriginal archivo={original} />}

          <Acciones className="md:col-span-full">
            <Button variant="outline" className="bg-card" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button
              disabled={confirmadas.length === 0 || confirmar.isPending}
              onClick={() => void guardar()}
            >
              <Check aria-hidden />
              {confirmar.isPending
                ? 'Guardando…'
                : `Confirmar y cargar ${confirmadas.length === 1 ? '1 precio' : `${confirmadas.length} precios`}`}
            </Button>
          </Acciones>
        </div>
      )}
    </div>
  );
}

/**
 * La factura bajada del almacén puede venir sin tipo: si empieza con «%PDF»,
 * se le pone, para que el navegador la muestre en vez de descargarla.
 */
async function comoPdfSiLoEs(archivo: Blob): Promise<Blob> {
  if (archivo.type === 'application/pdf' || archivo.type.startsWith('image/')) return archivo;
  const inicio = await archivo.slice(0, 4).text();
  return inicio === '%PDF' ? new Blob([archivo], { type: 'application/pdf' }) : archivo;
}
