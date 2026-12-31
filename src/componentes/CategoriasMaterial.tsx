import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarCategoria,
  useCategorias,
  useCrearCategoria,
  useEliminarCategoria,
} from '@/api/categorias';
import { AccionesFila } from './AccionesFila';
import { AccionesVentana, Campo, CuerpoVentana, Nota } from './Campos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Celda, CeldaAcciones, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';
import { Button } from './ui/button';
import { Input } from './ui/input';
import type { Categoria } from '@/tipos/categoria';
import { confirmar } from '@/lib/confirmar';

/**
 * Administración de las categorías de materiales.
 *
 * El backend ya tenía el CRUD completo, pero no había pantalla: la única forma
 * de crear una era el atajo dentro del alta de material, y editarlas o
 * eliminarlas no se podía.
 */
export function CategoriasMaterial({
  abierto,
  onCerrar,
}: {
  abierto: boolean;
  onCerrar: () => void;
}) {
  const { data: categorias, isLoading, error } = useCategorias();
  const eliminar = useEliminarCategoria();
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [creando, setCreando] = useState(false);

  const borrar = async (c: Categoria) => {
    if (!(await confirmar({
      titulo: `¿Eliminar la categoría "${c.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(c.id);
  };

  return (
    <Modal titulo="Categorías de materiales" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>Sirven para agrupar los materiales y filtrar el listado.</Nota>

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}
        {eliminar.error && <MensajeError error={eliminar.error} />}

        {categorias && categorias.length === 0 && (
          <EstadoVacio>Todavía no hay categorías.</EstadoVacio>
        )}

        {categorias && categorias.length > 0 && (
          <TablaTarjetas angosta columnas={['Categoría', 'Descripción', '']}>
            {categorias.map((c) => (
              <Fila key={c.id}>
                <CeldaTitulo>{c.nombre}</CeldaTitulo>
                <Celda etiqueta="Descripción" className="text-muted-foreground">
                  {c.descripcion || '—'}
                </Celda>
                <CeldaAcciones menu>
                  <AccionesFila
                    menuEnTarjeta
                    descripcion={`la categoría ${c.nombre}`}
                    onEditar={() => setEditando(c)}
                    onEliminar={() => borrar(c)}
                  />
                </CeldaAcciones>
              </Fila>
            ))}
          </TablaTarjetas>
        )}

        <Nota>
          Una categoría que tenga materiales asociados no se puede eliminar: primero hay que
          moverlos a otra.
        </Nota>

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button onClick={() => setCreando(true)}>
            <Plus aria-hidden />
            Nueva categoría
          </Button>
        </AccionesVentana>
      </CuerpoVentana>

      {(creando || editando) && (
        <FormularioCategoria
          categoria={editando ?? undefined}
          alCerrar={() => {
            setCreando(false);
            setEditando(null);
          }}
        />
      )}
    </Modal>
  );
}

function FormularioCategoria({
  categoria,
  alCerrar,
}: {
  categoria?: Categoria;
  alCerrar: () => void;
}) {
  const esEdicion = categoria !== undefined;
  const [nombre, setNombre] = useState(categoria?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(categoria?.descripcion ?? '');

  const crear = useCrearCategoria();
  const actualizar = useActualizarCategoria();
  const guardando = crear.isPending || actualizar.isPending;
  const error = crear.error ?? actualizar.error;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (esEdicion) {
      await actualizar.mutateAsync({
        id: categoria.id,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined,
      });
    } else {
      await crear.mutateAsync(nombre.trim());
    }
    alCerrar();
  };

  return (
    <Modal
      titulo={esEdicion ? `Editar ${categoria.nombre}` : 'Nueva categoría'}
      abierto
      onCerrar={alCerrar}
    >
      <CuerpoVentana onEnviar={enviar}>
        <Campo etiqueta="Nombre *">
          {(p) => (
            <Input
              {...p}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              minLength={2}
              placeholder="Bulonería"
              autoFocus
            />
          )}
        </Campo>

        <Campo etiqueta="Descripción">
          {(p) => (
            <Input
              {...p}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Opcional"
            />
          )}
        </Campo>

        {error && <MensajeError error={error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear categoría'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
