import { AccionesVentana, CuerpoVentana, Nota } from '@/componentes/Campos';
import { MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { formatearNumero } from '@/lib/formato';
import type { DetalleToma, ResultadoConfirmacion } from '@/tipos/inventario';
import { difiere, resuelto } from './conteo';

/** Antes de ajustar: qué va a pasar, en números. */
export function ConfirmarToma({
  detalle,
  pendiente,
  error,
  onCancelar,
  onConfirmar,
}: {
  detalle: DetalleToma;
  pendiente: boolean;
  error: Error | null;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  const { resumen, renglones } = detalle;
  const conDiferencia = renglones.filter(difiere);
  const iguala = renglones.filter((r) => r.contado !== null && !resuelto(r) && !difiere(r));
  return (
    <Modal titulo={`Confirmar ${detalle.toma.numero}`} abierto onCerrar={onCancelar}>
      <CuerpoVentana>
        <ul data-slot="que-va-a-pasar" className="grid list-disc gap-1.5 pl-5 text-sm">
          <li>
            <strong>{conDiferencia.length}</strong> materiales con diferencia: su stock se ajusta a
            lo contado.
          </li>
          <li>
            <strong>{iguala.length}</strong> contados sin diferencia: quedan como están.
          </li>
          {resumen.sinContar > 0 && (
            <li>
              <strong>{resumen.sinContar}</strong> sin contar: <strong>no se tocan</strong>, y la
              toma sigue abierta para seguir contando.
            </li>
          )}
        </ul>
        {conDiferencia.length > 0 && (
          <Alert variant="aviso" role="note">
            <AlertDescription>
              <ul data-slot="diferencias" className="grid list-disc gap-1 pl-4">
                {conDiferencia.slice(0, 8).map((r) => (
                  <li key={r.id}>
                    {r.materialNombre}: figuraba {formatearNumero(r.stockAlContar ?? 0)}, se contaron{' '}
                    {formatearNumero(r.contado ?? 0)}
                  </li>
                ))}
                {conDiferencia.length > 8 && <li>… y {conDiferencia.length - 8} más.</li>}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        <Nota>
          Si algún material se movió después de contarlo (una salida, una entrada), no se ajusta:
          queda para volver a contar, y la toma sigue abierta.
        </Nota>
        {error && <MensajeError error={error} />}
        <AccionesVentana>
          <Button variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button disabled={pendiente} onClick={onConfirmar}>
            {pendiente ? 'Ajustando…' : 'Ajustar el stock'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}

/** Qué pasó al confirmar: cuántos se ajustaron y qué quedó pendiente. */
export function ResultadoDeConfirmar({ resultado }: { resultado: ResultadoConfirmacion }) {
  const cerrada = resultado.toma.estado === 'CERRADA';
  const faltan = resultado.resumen.sinContar;
  return (
    <Alert variant={cerrada ? 'exito' : 'aviso'} role="status">
      <AlertDescription>
        <div>
          {cerrada ? 'Toma cerrada. ' : 'Ajustado lo contado. '}
          {resultado.ajustados} ajustados · {resultado.sinDiferencia} sin diferencia
          {resultado.recontar > 0 &&
            ` · ${resultado.recontar} se movieron después de contarlos: volvé a contarlos y confirmá de nuevo`}
          .
          {!cerrada &&
            faltan > 0 &&
            ` Faltan ${faltan} por contar: seguí contando y confirmá de nuevo, o cerrá la toma.`}
        </div>
        {resultado.errores.length > 0 && (
          <ul data-slot="errores" className="mt-1.5 grid list-disc gap-1 pl-4">
            {resultado.errores.map((e) => (
              <li key={e.materialNombre}>
                {e.materialNombre}: {e.motivo}
              </li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}
