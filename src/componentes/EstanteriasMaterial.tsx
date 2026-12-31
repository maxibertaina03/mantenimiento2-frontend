import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarEstanteria,
  useCrearEstanteria,
  useEliminarEstanteria,
  useEstanterias,
  type Estanteria,
} from '@/api/estanterias';
import { confirmar } from '@/lib/confirmar';
import { AccionesVentana, CuerpoVentana, Nota } from './Campos';
import { Lista, Renglon } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Button } from './ui/button';
import { Input } from './ui/input';

/**
 * Las estanterías del depósito.
 *
 * Van como lista y no como texto libre por lo mismo que las unidades: si cada
 * uno escribe «Estantería A», «estanteria a» y «Est. A», la pregunta «qué hay
 * en la estantería A» deja de tener una sola respuesta.
 *
 * Las filas no se cargan acá: son un número que se escribe en cada material.
 * Un número ya es un dato analizable, y cargar cada fila de cada estantería
 * sería trabajo sin ninguna garantía a cambio.
 */
export function EstanteriasMaterial({
  abierto,
  onCerrar,
}: {
  abierto: boolean;
  onCerrar: () => void;
}) {
  const { data, isLoading, error } = useEstanterias();
  const crear = useCrearEstanteria();
  const actualizar = useActualizarEstanteria();
  const eliminar = useEliminarEstanteria();
  const [nombre, setNombre] = useState('');

  const agregar = async () => {
    const limpio = nombre.trim();
    if (!limpio) return;
    await crear.mutateAsync({ nombre: limpio });
    setNombre('');
  };

  const borrar = async (e: Estanteria) => {
    if (!(await confirmar({
      titulo: `¿Eliminar la estantería "${e.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(e.id);
  };

  const estanterias = data ?? [];

  return (
    <Modal titulo="Estanterías del depósito" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Cargá acá las estanterías una sola vez. Después, en cada material elegís la estantería y
          escribís el número de fila.
        </Nota>

        <div className="flex flex-wrap gap-2">
          <Input
            className="w-auto min-w-0 flex-[1_1_12rem]"
            aria-label="Nueva estantería"
            value={nombre}
            placeholder="Nueva estantería. Por ejemplo: Estantería A"
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void agregar();
              }
            }}
          />
          <Button
            className="max-sm:h-11"
            onClick={agregar}
            disabled={!nombre.trim() || crear.isPending}
          >
            <Plus aria-hidden />
            {crear.isPending ? 'Agregando…' : 'Agregar'}
          </Button>
        </div>

        {crear.error && <MensajeError error={crear.error} />}
        {eliminar.error && <MensajeError error={eliminar.error} />}

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {data && estanterias.length === 0 && (
          <EstadoVacio>Todavía no hay ninguna estantería cargada.</EstadoVacio>
        )}

        {estanterias.length > 0 && (
          <Lista>
            {estanterias.map((e) => (
              <Renglon key={e.id} className="flex-wrap gap-y-1.5">
                <span className={e.activo ? 'font-medium' : 'text-muted-foreground'}>
                  {e.nombre}
                  {!e.activo && <span className="font-normal"> · desactivada</span>}
                </span>
                <span className="ml-auto flex items-center gap-2">
                  <span className="mr-1 text-muted-foreground">
                    {e.materiales === 0 ? 'vacía' : `${e.materiales} material(es)`}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="max-sm:h-11"
                    aria-label={`${e.activo ? 'Desactivar' : 'Activar'} ${e.nombre}`}
                    onClick={() => actualizar.mutate({ id: e.id, activo: !e.activo })}
                  >
                    {e.activo ? 'Desactivar' : 'Activar'}
                  </Button>
                  {/* Solo se borra lo que está vacío: si tiene materiales, lo
                      correcto es desactivarla, que la saca del desplegable sin
                      dejar sin ubicación a los que ya están ahí. */}
                  {e.materiales === 0 && (
                    <Button
                      variant="destructive"
                      size="sm"
                      className="max-sm:h-11"
                      aria-label={`Eliminar ${e.nombre}`}
                      onClick={() => borrar(e)}
                    >
                      Eliminar
                    </Button>
                  )}
                </span>
              </Renglon>
            ))}
          </Lista>
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
