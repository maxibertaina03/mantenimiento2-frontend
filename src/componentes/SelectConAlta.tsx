import { useState } from 'react';
import { MensajeError } from './Estados';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

const AGREGAR = '__agregar__';

interface Props {
  /** Para el lector de pantalla y los tests: «Marca», «Modelo». */
  etiqueta: string;
  valor: string;
  opciones: { id: string; nombre: string }[];
  /** La primera opción, vacía: «Sin marca». */
  vacio: string;
  /** El texto de la opción de alta: «+ Agregar marca…». */
  textoAgregar: string;
  /** Si es false, no se ofrece agregar (falta el permiso). */
  puedeAgregar: boolean;
  /** Para escribir bien el campo nuevo: «el modelo nuevo», no «la modelo nueva». */
  masculino?: boolean;
  disabled?: boolean;
  title?: string;
  onCambio: (id: string) => void;
  /** Crea el ítem y devuelve su id. */
  onAgregar: (nombre: string) => Promise<string>;
}

/**
 * Un desplegable de catálogo que deja cargar lo que falta sin salir del
 * formulario: «+ Agregar marca…» al final de la lista.
 *
 * Así los catálogos se llenan solos, a medida que se cargan los equipos. Antes
 * el desplegable de marca de planta estaba vacío y no había forma de llenarlo
 * desde la ficha: había que saber que existía la pantalla de catálogos.
 */
export function SelectConAlta({
  etiqueta,
  valor,
  opciones,
  vacio,
  textoAgregar,
  puedeAgregar,
  masculino = false,
  disabled,
  title,
  onCambio,
  onAgregar,
}: Props) {
  const [agregando, setAgregando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const cancelar = () => {
    setAgregando(false);
    setNombre('');
    setError(null);
  };

  const confirmar = async () => {
    const limpio = nombre.trim();
    if (!limpio) return;
    setGuardando(true);
    setError(null);
    try {
      const id = await onAgregar(limpio);
      onCambio(id);
      cancelar();
    } catch (e) {
      setError(e);
    } finally {
      setGuardando(false);
    }
  };

  const nombreNuevo = masculino
    ? `del ${etiqueta.toLowerCase()} nuevo`
    : `de la ${etiqueta.toLowerCase()} nueva`;

  if (agregando) {
    return (
      <div className="grid gap-1.5">
        {/* El campo a lo ancho y los botones abajo: en una columna angosta, todo
            en la misma fila dejaba el campo de dos letras. */}
        <div className="flex flex-wrap gap-1.5">
          <Input
            autoFocus
            aria-label={`Nombre ${nombreNuevo}`}
            value={nombre}
            maxLength={100}
            placeholder={`Nombre ${nombreNuevo}`}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              // Enter guarda esto, no el formulario entero de afuera.
              if (e.key === 'Enter') {
                e.preventDefault();
                void confirmar();
              }
              // Y Escape cancela solo esto: que no le llegue a la ventana.
              if (e.key === 'Escape') {
                e.stopPropagation();
                cancelar();
              }
            }}
          />
          <Button
            className="flex-1 max-sm:h-11"
            disabled={guardando || !nombre.trim()}
            onClick={() => void confirmar()}
          >
            {guardando ? 'Guardando…' : 'Agregar'}
          </Button>
          <Button variant="outline" className="flex-1 max-sm:h-11" onClick={cancelar}>
            Cancelar
          </Button>
        </div>
        {error !== null && <MensajeError error={error} />}
      </div>
    );
  }

  return (
    <NativeSelect
      className="w-full"
      aria-label={etiqueta}
      value={valor}
      disabled={disabled}
      title={title}
      onChange={(e) => {
        if (e.target.value === AGREGAR) setAgregando(true);
        else onCambio(e.target.value);
      }}
    >
      <NativeSelectOption value="">{vacio}</NativeSelectOption>
      {opciones.map((o) => (
        <NativeSelectOption key={o.id} value={o.id}>
          {o.nombre}
        </NativeSelectOption>
      ))}
      {puedeAgregar && <NativeSelectOption value={AGREGAR}>{textoAgregar}</NativeSelectOption>}
    </NativeSelect>
  );
}
