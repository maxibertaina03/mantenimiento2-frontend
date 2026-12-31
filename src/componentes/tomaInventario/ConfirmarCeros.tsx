import { Check } from 'lucide-react';
import { AccionesVentana, CuerpoVentana, Nota } from '@/componentes/Campos';
import { Modal } from '@/componentes/Modal';
import { Button } from '@/componentes/ui/button';

/** Dar por contado en 0 todo lo que figura en 0, de una vez. */
export function ConfirmarCeros({
  cuantos,
  pendiente,
  onCancelar,
  onConfirmar,
}: {
  cuantos: number;
  pendiente: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <Modal titulo="¿Están todos en 0?" abierto onCerrar={onCancelar}>
      <CuerpoVentana>
        <p data-slot="pregunta" className="text-sm">
          Vas a dar por contados en 0 estos <strong>{cuantos}</strong> materiales, a tu nombre.
        </p>
        <Nota>Si alguno tiene algo, cancelá y escribí su cantidad antes.</Nota>
        <AccionesVentana>
          <Button variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button disabled={pendiente} onClick={onConfirmar}>
            <Check aria-hidden />
            Sí, están en 0
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
