import { useState } from 'react';
import { useActualizarMovimiento } from '@/api/movimientos';
import { CampoNumero } from '@/componentes/CampoNumero';
import { AccionesVentana, Campo, CuerpoVentana, GrillaCampos, Nota } from '@/componentes/Campos';
import { MensajeError } from '@/componentes/Estados';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { Textarea } from '@/componentes/ui/textarea';
import { isoADatetimeLocal } from '@/lib/formato';
import {
  type ActualizarMovimientoInput,
  MOTIVOS_POR_TIPO,
  type MotivoMovimiento,
  type Movimiento,
  TIPOS_MOVIMIENTO,
  type TipoMovimiento,
} from '@/tipos/movimiento';

/** Formulario de edición de un movimiento (exige motivo del cambio). */
export function EditarMovimiento({
  movimiento,
  onListo,
}: {
  movimiento: Movimiento;
  onListo: () => void;
}) {
  const actualizar = useActualizarMovimiento();
  const [tipo, setTipo] = useState<TipoMovimiento>(movimiento.tipo);
  const [motivo, setMotivo] = useState<MotivoMovimiento>(movimiento.motivo);
  // `undefined` mientras el campo esta vacio: el input es obligatorio, asi
  // que el navegador no deja enviar el formulario en ese estado.
  const [cantidad, setCantidad] = useState<number | undefined>(movimiento.cantidad);
  const [fechaLocal, setFechaLocal] = useState(isoADatetimeLocal(movimiento.fecha));
  const [referencia, setReferencia] = useState(movimiento.referenciaTrabajo ?? '');
  const [notas, setNotas] = useState(movimiento.notas ?? '');
  const [motivoEdicion, setMotivoEdicion] = useState('');

  const motivosDisponibles = MOTIVOS_POR_TIPO[tipo];

  const cambiarTipo = (nuevo: TipoMovimiento) => {
    setTipo(nuevo);
    if (!MOTIVOS_POR_TIPO[nuevo].includes(motivo)) setMotivo(MOTIVOS_POR_TIPO[nuevo][0]);
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const input: ActualizarMovimientoInput = {
      tipo,
      motivo,
      cantidad: cantidad ?? 0,
      fecha: fechaLocal ? new Date(fechaLocal).toISOString() : undefined,
      referenciaTrabajo: referencia || undefined,
      notas: notas || undefined,
      motivoEdicion: motivoEdicion.trim(),
    };
    actualizar.mutate({ id: movimiento.id, input }, { onSuccess: onListo });
  };

  return (
    <CuerpoVentana onEnviar={enviar}>
      {actualizar.error && <MensajeError error={actualizar.error} />}
      <Nota>
        Material: <strong>{movimiento.materialNombre}</strong> (al editar se recalcula su stock)
      </Nota>

      <GrillaCampos>
        <Campo etiqueta="Tipo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={tipo}
              onChange={(e) => cambiarTipo(e.target.value as TipoMovimiento)}
            >
              {TIPOS_MOVIMIENTO.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {t}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Motivo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value as MotivoMovimiento)}
            >
              {motivosDisponibles.map((m) => (
                <NativeSelectOption key={m} value={m}>
                  {m}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta={`Cantidad${tipo === 'AJUSTE' ? ' (stock absoluto)' : ''}`}>
          {(p) => (
            <CampoNumero
              {...p}
              min={0}
              step="0.001"
              required
              valor={cantidad}
              onCambio={setCantidad}
            />
          )}
        </Campo>
        <Campo etiqueta="Fecha">
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              value={fechaLocal}
              onChange={(e) => setFechaLocal(e.target.value)}
            />
          )}
        </Campo>
      </GrillaCampos>

      <Campo etiqueta="Referencia de trabajo">
        {(p) => (
          <Input
            {...p}
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="OT-1001"
          />
        )}
      </Campo>
      <Campo etiqueta="Notas">
        {(p) => (
          <Textarea {...p} rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />
        )}
      </Campo>

      <Campo etiqueta="Motivo del cambio (obligatorio)">
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            required
            minLength={3}
            value={motivoEdicion}
            onChange={(e) => setMotivoEdicion(e.target.value)}
            placeholder="Ej: Cargué 100 por error, eran 60"
          />
        )}
      </Campo>

      <AccionesVentana>
        <Button variant="outline" onClick={onListo}>
          Cancelar
        </Button>
        <Button type="submit" disabled={actualizar.isPending}>
          {actualizar.isPending ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </AccionesVentana>
    </CuerpoVentana>
  );
}
