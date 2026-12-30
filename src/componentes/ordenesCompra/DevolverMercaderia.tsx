import { ScanText, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useAdjuntarComprobante } from '@/api/comprobantes';
import { useDevolverOrden, useSugerirDesdeFactura } from '@/api/ordenesCompra';
import { BotonArchivo } from '@/componentes/BotonArchivo';
import { CampoNumero } from '@/componentes/CampoNumero';
import {
  Acciones,
  Campo,
  Casilla,
  GrillaCampos,
  Nota,
  Recuadro,
} from '@/componentes/Campos';
import { MensajeError } from '@/componentes/Estados';
import { TituloSeccion } from '@/componentes/Pagina';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { aNeto, interpretarFactura } from '@/lib/factura/interpretarFactura';
import { formatearNumero } from '@/lib/formato';
import { esAceptado, leerComprobante } from '@/lib/leerComprobante';
import { P, usePuede } from '@/lib/permisos';
import { nombreDelRenglon, type OrdenCompra } from '@/tipos/ordenCompra';
import { moneda } from './formato';
import { ListaRevision, RenglonRevision } from './RenglonRevision';

interface Fila {
  cantidad: number | undefined;
  precio: number | undefined;
  /** Si sale del pañol. No, cuando ya se usó y no está en el estante. */
  moverStock: boolean;
}

const hoy = () => {
  const d = new Date();
  const dd = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
};

/**
 * Devolverle al proveedor mercadería que ya llegó, con su nota de crédito.
 *
 * Se elige qué y cuánto vuelve (todo o una parte). Lo devuelto sale del pañol,
 * salvo lo que ya se usó. La nota de crédito se puede leer como una factura:
 * completa cantidades y precios, que se revisan antes de confirmar.
 */
export function DevolverMercaderia({
  orden,
  onListo,
  onCancelar,
}: {
  orden: OrdenCompra;
  onListo: (orden: OrdenCompra) => void;
  onCancelar: () => void;
}) {
  const puede = usePuede();
  const devolver = useDevolverOrden(orden.id);
  const adjuntar = useAdjuntarComprobante(orden.id);
  const sugerir = useSugerirDesdeFactura(orden.id);

  // Solo materiales que llegaron y todavía no volvieron.
  const devolvibles = orden.renglones.filter(
    (r) => r.materialId && r.cantidadRecibida - r.cantidadDevuelta > 0.0005,
  );
  const maximo = (id: string) => {
    const r = orden.renglones.find((x) => x.id === id)!;
    return Math.round((r.cantidadRecibida - r.cantidadDevuelta) * 1000) / 1000;
  };

  const [fecha, setFecha] = useState(hoy);
  const [notaCredito, setNotaCredito] = useState('');
  const [motivo, setMotivo] = useState('');
  const [filas, setFilas] = useState<Record<string, Fila>>(() =>
    Object.fromEntries(
      devolvibles.map((r) => [
        r.id,
        { cantidad: undefined, precio: r.precioUnitario ?? undefined, moverStock: true },
      ]),
    ),
  );
  const [leyendo, setLeyendo] = useState<string | null>(null);
  const [avisoLectura, setAvisoLectura] = useState<string | null>(null);

  const cambiar = (id: string, cambio: Partial<Fila>) =>
    setFilas((fs) => ({ ...fs, [id]: { ...fs[id], ...cambio } }));

  const devolverTodo = () =>
    setFilas((fs) =>
      Object.fromEntries(Object.entries(fs).map(([id, f]) => [id, { ...f, cantidad: maximo(id) }])),
    );

  /** Lee la nota de crédito y completa cantidad y precio de lo que reconoce. */
  const leerNotaDeCredito = async (archivo: File) => {
    setAvisoLectura(null);
    if (!esAceptado(archivo)) {
      setAvisoLectura('La nota de crédito tiene que ser un PDF o una foto.');
      return;
    }
    setLeyendo('Leyendo la nota de crédito…');
    try {
      // Queda adjunta a la orden, como cualquier comprobante, si se puede.
      try {
        const listo = await leerComprobante(archivo);
        await adjuntar.mutateAsync({
          archivoBase64: listo.archivoBase64,
          nombreArchivo: listo.nombreArchivo,
          tipo: 'NOTA_CREDITO',
        });
      } catch {
        // Sin almacén o sin lugar: se lee igual.
      }
      const { leerFactura } = await import('@/lib/factura/leerTexto');
      const leida = interpretarFactura(
        await leerFactura(archivo, (etapa) => setLeyendo(`${etapa}…`)),
      );
      if (leida.items.length === 0) {
        setAvisoLectura('No se encontraron renglones en la nota de crédito: completalos a mano.');
        return;
      }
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
      // Lo que se reconoce con seguridad (no lo dudoso) completa cantidad y precio.
      const cambios = sugerencias.flatMap((sug) => {
        if (sug.itemIndice === null || sug.seguridad === 'BAJA') return [];
        if (!devolvibles.some((r) => r.id === sug.renglonId)) return [];
        const item = leida.items[sug.itemIndice];
        return [
          {
            renglonId: sug.renglonId,
            cantidad:
              item.cantidad !== null ? Math.min(item.cantidad, maximo(sug.renglonId)) : undefined,
            precio: item.precioUnitario ? aNeto(item.precioUnitario, leida.letra, 21) : undefined,
          },
        ];
      });
      setFilas((fs) => {
        const nuevas = { ...fs };
        for (const c of cambios) {
          nuevas[c.renglonId] = { ...nuevas[c.renglonId], cantidad: c.cantidad, precio: c.precio };
        }
        return nuevas;
      });
      const completados = cambios.length;
      setAvisoLectura(
        completados > 0
          ? `Se completaron ${completados} renglones desde la nota de crédito. Revisalos antes de confirmar.`
          : 'Se leyó la nota de crédito, pero no se pudo relacionar con los renglones: completalos a mano.',
      );
    } catch (e) {
      setAvisoLectura(e instanceof Error ? e.message : 'No se pudo leer la nota de crédito.');
    } finally {
      setLeyendo(null);
    }
  };

  const elegidos = devolvibles.filter((r) => (filas[r.id]?.cantidad ?? 0) > 0);
  const excedido = elegidos.find((r) => (filas[r.id].cantidad ?? 0) > maximo(r.id) + 0.0005);
  const monto = elegidos.reduce(
    (t, r) => t + (filas[r.id].cantidad ?? 0) * (filas[r.id].precio ?? 0),
    0,
  );

  const confirmar = async () => {
    const actualizada = await devolver.mutateAsync({
      fecha: new Date(`${fecha}T12:00:00`).toISOString(),
      notaCredito: notaCredito.trim() || undefined,
      motivo: motivo.trim() || undefined,
      renglones: elegidos.map((r) => ({
        renglonId: r.id,
        cantidad: filas[r.id].cantidad!,
        precioUnitario: filas[r.id].precio && filas[r.id].precio! > 0 ? filas[r.id].precio! : null,
        moverStock: filas[r.id].moverStock,
      })),
    });
    onListo(actualizada);
  };

  if (devolvibles.length === 0) {
    return (
      <Recuadro>
        <Nota>No queda nada para devolver: todo lo que llegó ya volvió al proveedor.</Nota>
        <Acciones>
          <Button variant="outline" onClick={onCancelar}>
            Volver
          </Button>
        </Acciones>
      </Recuadro>
    );
  }

  return (
    <Recuadro>
      <TituloSeccion>Devolver al proveedor</TituloSeccion>
      <Nota>
        Lo que se devuelve sale del pañol. Si algo ya se usó y no está en el estante, desmarcá «Sale
        del pañol» en ese renglón.
      </Nota>

      <GrillaCampos>
        <Campo etiqueta="Fecha">
          {(p) => (
            <Input {...p} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          )}
        </Campo>
        <Campo etiqueta="Nº de nota de crédito">
          {(p) => (
            <Input
              {...p}
              value={notaCredito}
              onChange={(e) => setNotaCredito(e.target.value)}
              placeholder="00008-00000828"
            />
          )}
        </Campo>
        <Campo etiqueta="Motivo">
          {(p) => (
            <Input
              {...p}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="No era el modelo, vino fallado…"
            />
          )}
        </Campo>
      </GrillaCampos>

      <div className="flex flex-wrap gap-2">
        <BotonArchivo
          accept=".pdf,image/*"
          disabled={leyendo !== null || !puede(P.ORDENES_EDITAR)}
          onElegir={(archivo) => void leerNotaDeCredito(archivo)}
        >
          <ScanText aria-hidden />
          {leyendo ?? 'Leer la nota de crédito (PDF o foto)'}
        </BotonArchivo>
        <Button variant="ghost" className="max-sm:h-11" onClick={devolverTodo}>
          Devolver todo
        </Button>
      </div>
      {avisoLectura && (
        <Alert variant="aviso" role="status">
          <AlertDescription>{avisoLectura}</AlertDescription>
        </Alert>
      )}

      <ListaRevision>
        {devolvibles.map((r) => {
          const f = filas[r.id];
          return (
            <RenglonRevision
              key={r.id}
              incluido={(f.cantidad ?? 0) > 0}
              titulo={nombreDelRenglon(r)}
              detalle={
                <>
                  Llegó {formatearNumero(r.cantidadRecibida)} {r.unidad ?? ''}
                  {r.cantidadDevuelta > 0 &&
                    ` · ya devuelto ${formatearNumero(r.cantidadDevuelta)}`}
                </>
              }
            >
              <div className="flex min-w-0 flex-col gap-1.5 self-start">
                <span className="text-xs text-muted-foreground">
                  Cantidad a devolver (hasta {formatearNumero(maximo(r.id))})
                </span>
                <CampoNumero
                  aria-label={`Cantidad a devolver de ${nombreDelRenglon(r)}`}
                  aria-invalid={(f.cantidad ?? 0) > maximo(r.id) + 0.0005 || undefined}
                  valor={f.cantidad}
                  onCambio={(cantidad) => cambiar(r.id, { cantidad })}
                  min={0}
                  max={maximo(r.id)}
                  step="any"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-muted-foreground">Precio sin IVA</span>
                <CampoNumero
                  aria-label={`Precio de ${nombreDelRenglon(r)} en la nota de crédito`}
                  valor={f.precio}
                  onCambio={(precio) => cambiar(r.id, { precio })}
                  min={0}
                  step="0.01"
                />
                <Casilla
                  etiqueta="Sale del pañol"
                  marcada={f.moverStock}
                  onCambio={(moverStock) => cambiar(r.id, { moverStock })}
                />
              </div>
            </RenglonRevision>
          );
        })}
      </ListaRevision>

      {excedido && (
        <Alert variant="aviso">
          <AlertDescription>
            De «{nombreDelRenglon(excedido)}» se pueden devolver hasta{' '}
            {formatearNumero(maximo(excedido.id))}.
          </AlertDescription>
        </Alert>
      )}
      {devolver.error && <MensajeError error={devolver.error} />}

      <Acciones>
        {elegidos.length > 0 && monto > 0 && (
          <span className="text-sm text-muted-foreground max-sm:basis-full sm:mr-auto">
            Acredita {moneda(monto)} sin IVA
          </span>
        )}
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button
          disabled={elegidos.length === 0 || Boolean(excedido) || devolver.isPending}
          onClick={() => void confirmar()}
        >
          <Undo2 aria-hidden />
          {devolver.isPending
            ? 'Guardando…'
            : `Devolver ${elegidos.length === 1 ? '1 renglón' : `${elegidos.length} renglones`}`}
        </Button>
      </Acciones>
    </Recuadro>
  );
}
