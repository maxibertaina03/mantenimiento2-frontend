import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { useActualizarProveedor } from '@/api/proveedores';
import { esEmailValido } from '@/lib/envioOrden';
import { Acciones, Campo, Nota, Recuadro } from './Campos';
import { MensajeError } from './Estados';
import { Button } from './ui/button';
import { Input } from './ui/input';

/**
 * Carga el correo y el teléfono del proveedor sin salir de la pantalla de envío.
 *
 * Existe porque el dato falta casi siempre: de los 1067 proveedores cargados,
 * 6 tienen correo y 99 tienen teléfono. Sin esto hay que ir a Proveedores,
 * buscarlo entre mil, editarlo y volver, y en la práctica nadie lo hace: se
 * manda a administración y listo. El momento en que alguien se entera de que
 * falta el dato es justo este, así que es acá donde tiene que poder cargarlo.
 */
export function ContactoProveedor({
  proveedorId,
  nombre,
  email,
  telefono,
  onGuardado,
}: {
  proveedorId: string;
  nombre: string | null;
  email: string | null;
  telefono: string | null;
  onGuardado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [nuevoEmail, setNuevoEmail] = useState(email ?? '');
  const [nuevoTelefono, setNuevoTelefono] = useState(telefono ?? '');
  const actualizar = useActualizarProveedor();

  const emailRoto = nuevoEmail.trim() !== '' && !esEmailValido(nuevoEmail);

  const guardar = async () => {
    await actualizar.mutateAsync({
      id: proveedorId,
      input: {
        email: nuevoEmail.trim() || null,
        telefono: nuevoTelefono.trim() || null,
      },
    });
    setAbierto(false);
    onGuardado();
  };

  if (!abierto) {
    return (
      <Button
        variant="outline"
        className="self-start max-sm:h-11"
        onClick={() => setAbierto(true)}
      >
        <Pencil aria-hidden />
        {email || telefono ? 'Corregir el contacto' : 'Cargar correo o teléfono'}
      </Button>
    );
  }

  return (
    <Recuadro>
      <Nota>
        Queda guardado en la ficha de <strong>{nombre ?? 'el proveedor'}</strong>, así la próxima
        orden ya sale sin cargar nada.
      </Nota>

      <Campo
        etiqueta="Correo"
        error={
          emailRoto && 'Eso no parece una dirección de correo. Revisala antes de guardar.'
        }
      >
        {(p) => (
          <Input
            {...p}
            type="email"
            value={nuevoEmail}
            placeholder="compras@proveedor.com.ar"
            onChange={(e) => setNuevoEmail(e.target.value)}
          />
        )}
      </Campo>

      <Campo etiqueta="Teléfono">
        {(p) => (
          <Input
            {...p}
            value={nuevoTelefono}
            placeholder="+54 9 3564 12-3456"
            onChange={(e) => setNuevoTelefono(e.target.value)}
          />
        )}
      </Campo>

      {actualizar.error && <MensajeError error={actualizar.error} />}

      <Acciones>
        <Button variant="outline" onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
        <Button onClick={guardar} disabled={emailRoto || actualizar.isPending}>
          {actualizar.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </Acciones>
    </Recuadro>
  );
}
