import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useEstanterias } from '@/api/estanterias';
import { useReubicar } from '@/api/inventario';
import { AccionesVentana, Campo, CuerpoVentana, GrillaCampos, Nota } from '@/componentes/Campos';
import { MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { ubicacionDe } from '@/lib/pdfTomaInventario';
import type { RenglonToma } from '@/tipos/inventario';

/**
 * Cambiar de lugar un material: al recorrer el pañol pasa seguido que algo
 * está en otro estante. Queda ahí en todo el sistema, y la toma lo registra.
 */
export function ReubicarMaterial({
  tomaId,
  renglon,
  onCerrar,
}: {
  tomaId: string;
  renglon: RenglonToma;
  onCerrar: () => void;
}) {
  const { data: estanterias } = useEstanterias(true);
  const reubicar = useReubicar(tomaId);
  const [estanteriaId, setEstanteriaId] = useState(renglon.estanteriaId ?? '');
  const [fila, setFila] = useState(renglon.fila === null ? '' : String(renglon.fila));

  const filaNumero = fila.trim() === '' ? null : Number(fila);
  const filaValida =
    filaNumero === null || (Number.isInteger(filaNumero) && filaNumero >= 1 && filaNumero <= 99);
  const mismoLugar = estanteriaId === (renglon.estanteriaId ?? '') && filaNumero === renglon.fila;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    reubicar.mutate(
      { renglonId: renglon.id, estanteriaId, fila: filaNumero },
      { onSuccess: onCerrar },
    );
  };

  return (
    <Modal titulo={`Reubicar ${renglon.materialNombre}`} abierto onCerrar={onCerrar}>
      <CuerpoVentana onEnviar={guardar}>
        <Nota>
          Ahora figura en <strong>{ubicacionDe(renglon)}</strong>. Elegí dónde está: queda así en
          todo el sistema y la toma lo anota.
        </Nota>
        <GrillaCampos>
          <Campo etiqueta="Estantería">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={estanteriaId}
                onChange={(e) => setEstanteriaId(e.target.value)}
                required
              >
                <NativeSelectOption value="">Elegí una…</NativeSelectOption>
                {(estanterias ?? []).map((e) => (
                  <NativeSelectOption key={e.id} value={e.id}>
                    {e.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Fila (opcional)" error={!filaValida && 'La fila va de 1 a 99.'}>
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                value={fila}
                onChange={(e) => setFila(e.target.value)}
              />
            )}
          </Campo>
        </GrillaCampos>
        {reubicar.error && <MensajeError error={reubicar.error} />}
        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={!estanteriaId || !filaValida || mismoLugar || reubicar.isPending}
          >
            <MapPin aria-hidden />
            {reubicar.isPending ? 'Guardando…' : 'Reubicar'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
