import { Acciones, Campo, Nota, Recuadro } from '@/componentes/Campos';
import { TituloSeccion } from '@/componentes/Pagina';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';

/** Dar por terminada una orden a la que no le va a llegar el resto. */
export function CerrarConFaltante({
  motivo,
  onMotivo,
  cerrando,
  onCancelar,
  onConfirmar,
}: {
  motivo: string;
  onMotivo: (motivo: string) => void;
  cerrando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <Recuadro>
      <TituloSeccion>Cerrar con lo que llegó</TituloSeccion>
      <Nota>
        El proveedor no va a entregar el resto. La orden queda finalizada con lo que llegó, y lo que
        falta deja de esperarse. Si después igual hace falta, se hace una orden nueva.
      </Nota>
      <Campo etiqueta="¿Por qué? *">
        {(p) => (
          <Input
            {...p}
            value={motivo}
            onChange={(e) => onMotivo(e.target.value)}
            placeholder="Ej: el proveedor no tiene stock del acrílico"
            maxLength={300}
          />
        )}
      </Campo>
      <Acciones>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button disabled={cerrando || motivo.trim().length < 3} onClick={onConfirmar}>
          {cerrando ? 'Cerrando…' : 'Cerrar la orden'}
        </Button>
      </Acciones>
    </Recuadro>
  );
}
