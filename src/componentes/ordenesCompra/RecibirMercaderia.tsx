import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useRecibirOrden } from '@/api/ordenesCompra';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Acciones, Campo, GrillaCampos, Nota, Recuadro } from '@/componentes/Campos';
import { MensajeError } from '@/componentes/Estados';
import { TituloSeccion } from '@/componentes/Pagina';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from '@/componentes/TablaTarjetas';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { formatearNumero } from '@/lib/formato';
import { nombreDelRenglon } from '@/tipos/ordenCompra';
import type { OrdenCompra } from '@/tipos/ordenCompra';

/**
 * Recibir la mercadería de una orden: toda, o lo que llegó.
 *
 * Cada renglón arranca con lo que falta recibir: casi siempre el proveedor
 * manda lo pedido, y escribir otra vez cada número era trabajo para nada. Se
 * corrige solo lo que llegó distinto, mirando el remito. Si un proveedor
 * entregó una parte —llegaron los artefactos y no los acrílicos— lo que se
 * baja (o se pone en 0) queda pendiente:
 * la orden pasa a «Recibida en parte» y se puede volver a recibir con el
 * remito de la próxima entrega.
 */
export function RecibirMercaderia({
  orden,
  onListo,
  onCancelar,
}: {
  orden: OrdenCompra;
  onListo: (actualizada: OrdenCompra) => void;
  onCancelar: () => void;
}) {
  const recibir = useRecibirOrden(orden.id);
  const pendientes = orden.renglones.filter((r) => r.pendiente > 0);
  // Arranca con lo que falta de cada renglón. Vacío cuenta como 0.
  const [llega, setLlega] = useState<Record<string, number | undefined>>(() =>
    Object.fromEntries(pendientes.map((r) => [r.id, r.pendiente])),
  );
  const [remito, setRemito] = useState('');
  const [factura, setFactura] = useState('');

  const cantidad = (id: string) => llega[id] ?? 0;
  const pasados = pendientes.filter((r) => cantidad(r.id) > r.pendiente);
  const algoLlega = pendientes.some((r) => cantidad(r.id) > 0);
  const quedaPendiente = pendientes.filter((r) => cantidad(r.id) < r.pendiente);
  // Sin comprobante no se registra la entrega: es lo único que ata la entrada
  // de stock al papel. El servidor lo rechaza igual; esto evita el viaje.
  const hayComprobante = remito.trim() !== '' || factura.trim() !== '';
  const puedeConfirmar = algoLlega && hayComprobante && pasados.length === 0;

  const confirmar = async () => {
    try {
      const actualizada = await recibir.mutateAsync({
        remito: remito.trim() || undefined,
        factura: factura.trim() || undefined,
        renglones: pendientes.map((r) => ({ renglonId: r.id, cantidad: cantidad(r.id) })),
      });
      onListo(actualizada);
    } catch {
      // El rechazo se muestra abajo, desde `recibir.error`.
    }
  };

  return (
    <Recuadro>
      <TituloSeccion>¿Qué llegó?</TituloSeccion>
      <Nota>
        Viene cargado lo que falta recibir. Compará con el remito y corregí solo lo que llegó
        distinto: lo que quede de menos (o en 0) sigue pendiente para la próxima entrega.
      </Nota>

      <TablaTarjetas angosta columnas={['Material', 'Pedido', 'Ya recibido', 'Llegó ahora']}>
        {pendientes.map((r) => (
          <Fila key={r.id}>
            <CeldaTitulo>{nombreDelRenglon(r) ?? '—'}</CeldaTitulo>
            <Celda etiqueta="Pedido">
              {formatearNumero(r.cantidad)} {r.unidad ?? ''}
            </Celda>
            <Celda etiqueta="Ya recibido">{formatearNumero(r.cantidadRecibida)}</Celda>
            <Celda etiqueta="Llegó ahora">
              <CampoNumero
                className="w-28"
                min="0"
                placeholder="0"
                step={r.materialId ? '0.001' : '1'}
                aria-label={`Cuánto llegó de ${nombreDelRenglon(r) ?? 'el renglón'}`}
                aria-invalid={cantidad(r.id) > r.pendiente || undefined}
                valor={llega[r.id]}
                onCambio={(v) => setLlega((x) => ({ ...x, [r.id]: v }))}
              />
            </Celda>
          </Fila>
        ))}
      </TablaTarjetas>

      {pasados.length > 0 && (
        <Alert variant="error">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            De «{nombreDelRenglon(pasados[0])}» faltan {formatearNumero(pasados[0].pendiente)}: no
            se puede recibir más de lo que se pidió.
          </AlertDescription>
        </Alert>
      )}

      <GrillaCampos>
        <Campo etiqueta="Nº de remito">
          {(p) => (
            <Input
              {...p}
              value={remito}
              onChange={(e) => setRemito(e.target.value)}
              placeholder="R-0001-00012345"
            />
          )}
        </Campo>
        <Campo etiqueta="Nº de factura">
          {(p) => (
            <Input
              {...p}
              value={factura}
              onChange={(e) => setFactura(e.target.value)}
              placeholder="A-0001-00098765"
            />
          )}
        </Campo>
      </GrillaCampos>
      <Nota>
        Hace falta <strong>uno de los dos</strong>, el de esta entrega. Es lo que después permite
        cruzar el stock con el papel que quedó en la empresa.
      </Nota>

      <Nota className="text-foreground">
        {!algoLlega
          ? 'Indicá qué llegó: al menos un renglón con una cantidad mayor que cero.'
          : quedaPendiente.length === 0
            ? 'Llega todo: la orden queda finalizada y cada material suma al stock lo que llegó.'
            : `Lo que llegó suma al stock. Quedan pendientes ${quedaPendiente.length} ${
                quedaPendiente.length === 1 ? 'renglón' : 'renglones'
              }: la orden queda «Recibida en parte», y lo que falta se puede reclamar.`}
      </Nota>

      {recibir.error && <MensajeError error={recibir.error} />}

      <Acciones>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button
          disabled={recibir.isPending || !puedeConfirmar}
          title={hayComprobante ? undefined : 'Cargá el número de remito o el de factura'}
          onClick={confirmar}
        >
          {recibir.isPending ? 'Registrando…' : 'Confirmar y sumar al stock'}
        </Button>
      </Acciones>
    </Recuadro>
  );
}
