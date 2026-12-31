import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Campo } from './Campos';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

interface Opcion {
  id: string;
  nombre: string;
  activo?: boolean;
}

/**
 * Un desplegable de catálogo que además deja cargar un valor nuevo sin salir
 * del formulario.
 *
 * Es lo que hace que el catálogo se pueda usar. Si para cargar una marca que
 * falta hubiera que cerrar el formulario, ir a otra pantalla, cargarla y
 * volver a empezar, nadie lo haría: escribirían cualquier cosa, que es
 * exactamente lo que el catálogo viene a evitar.
 *
 * Los items desactivados no se ofrecen, salvo que sea el que ya tiene el
 * equipo: sacarle de golpe el valor a una ficha vieja sería peor.
 */
export function SelectorCatalogo({
  etiqueta,
  valor,
  opciones,
  onCambiar,
  onCrear,
  creando = false,
  deshabilitado = false,
  requerido = false,
  ayuda,
  placeholder = 'Sin asignar',
  placeholderNuevo = 'Nombre del nuevo',
  id,
}: {
  etiqueta: string;
  valor: string;
  opciones: Opcion[];
  onCambiar: (id: string) => void;
  /** Da de alta el item y devuelve su id, para dejarlo elegido. */
  onCrear: (nombre: string) => Promise<string>;
  creando?: boolean;
  deshabilitado?: boolean;
  /** Sin elegir uno, el formulario no se manda. */
  requerido?: boolean;
  ayuda?: string;
  placeholder?: string;
  placeholderNuevo?: string;
  id: string;
}) {
  const [cargandoNuevo, setCargandoNuevo] = useState(false);
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);

  const visibles = opciones.filter((o) => o.activo !== false || o.id === valor);

  const cancelar = () => {
    setCargandoNuevo(false);
    setNombre('');
    setError(null);
  };

  const confirmar = async () => {
    const limpio = nombre.trim();
    if (!limpio) return;
    setError(null);
    try {
      const nuevoId = await onCrear(limpio);
      onCambiar(nuevoId);
      setNombre('');
      setCargandoNuevo(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear.');
    }
  };

  if (cargandoNuevo) {
    return (
      <Campo id={`${id}-nuevo`} etiqueta={etiqueta} error={error}>
        {(p) => (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              {...p}
              className="w-auto flex-[1_1_12rem]"
              value={nombre}
              autoFocus
              placeholder={placeholderNuevo}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void confirmar();
                }
                // Escape vuelve al desplegable sin cargar nada: entrar por error
                // al modo "nuevo" no tiene que dejar a nadie atrapado.
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  cancelar();
                }
              }}
            />
            <Button
              className="max-sm:h-11"
              onClick={confirmar}
              disabled={!nombre.trim() || creando}
            >
              {creando ? 'Guardando…' : 'Agregar'}
            </Button>
            <Button variant="outline" className="max-sm:h-11" onClick={cancelar}>
              Cancelar
            </Button>
          </div>
        )}
      </Campo>
    );
  }

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda}>
      {(p) => (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            {...p}
            className="min-w-0 flex-[1_1_7rem]"
            value={valor}
            disabled={deshabilitado}
            required={requerido}
            onChange={(e) => onCambiar(e.target.value)}
          >
            <NativeSelectOption value="" disabled={requerido}>
              {placeholder}
            </NativeSelectOption>
            {visibles.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {o.nombre}
                {o.activo === false ? ' (desactivado)' : ''}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            variant="outline"
            className="max-sm:h-11"
            disabled={deshabilitado}
            onClick={() => setCargandoNuevo(true)}
            title={`Cargar ${etiqueta.toLowerCase()} que no esté en la lista`}
          >
            <Plus aria-hidden />
            Nueva
          </Button>
        </div>
      )}
    </Campo>
  );
}
