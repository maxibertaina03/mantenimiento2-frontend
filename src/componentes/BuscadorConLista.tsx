import { cn } from 'cn';
import { SearchIcon } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { leerEscaneo, type Escaneo } from '@/lib/escaneo';
import type { Buscador } from '@/lib/useBuscador';
import { useAvisarCarga } from '@/lib/ventana';
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from './ui/combobox';
import { InputGroupAddon } from './ui/input-group';

interface Elegido {
  id: string;
  nombre: string;
}

export interface OpcionDeLista extends Elegido {
  /** Lo que va al lado del nombre: el stock, el sector, el CUIT. */
  detalle?: ReactNode;
  /** Va antes del nombre: la foto. */
  antes?: ReactNode;
}

interface Props {
  buscador: Buscador;
  elegido: Elegido | null;
  /** Lo que dice vacío. Con algo elegido, al abrir dice lo elegido. */
  placeholder: string;
  etiqueta?: string;
  enfocarAlMontar?: boolean;
  opciones: OpcionDeLista[];
  /** Para elegir «ninguno»: «— Sin equipo —». */
  opcionVacia?: string;
  /** «Buscando…», «Sin resultados», un error: arriba de la lista. */
  mensaje?: string | false;
  /** Debajo de la lista, en chico. */
  nota?: string | false;
  /** Fijo al pie de la lista: el botón de crear. */
  pie?: ReactNode;
  /** Por qué un escaneo no se pudo usar. Va pegado al campo. */
  aviso?: string | null;
  /** A la izquierda del campo: la foto de lo elegido. */
  adelante?: ReactNode;
  /** Mientras sea true la lista no se cierra (hay una foto agrandada encima). */
  fijo?: boolean;
  onElegir: (id: string | null) => void;
  /** Sin esto, un QR se busca como texto (proveedores no tienen etiqueta). */
  onEscaneo?: (escaneo: Escaneo) => void;
}

const NINGUNO = '';

/**
 * El buscador con lista de todo el sistema: materiales, equipos, proveedores.
 * Cada uno (`ComboMaterial`, `ComboEquipo`…) pone de dónde salen los datos.
 *
 * También entran por acá los escaneos de la pistola, que para el navegador es
 * alguien tecleando muy rápido y apretando Enter al final. De ahí salen las
 * reglas del teclado:
 *
 * - Enter nunca envía el formulario, que quedaría a medio cargar.
 * - Enter solo elige un renglón marcado con las flechas. Pasar el mouse por
 *   arriba no marca: si no, el Enter de la pistola elegiría lo que haya debajo
 *   del puntero.
 * - Escape con la lista cerrada no borra lo elegido.
 *
 * La lista se abre al tocar el campo, al escribir o con las flechas. No por
 * recibir el foco: también vuelve solo, al cerrar una ventana de encima, y la
 * lista taparía el formulario.
 */
export function BuscadorConLista({
  buscador: { texto, abierto, escribir, abrir, cerrar },
  elegido,
  placeholder,
  etiqueta,
  enfocarAlMontar,
  opciones,
  opcionVacia,
  mensaje,
  nota,
  pie,
  aviso,
  adelante,
  fijo = false,
  onElegir,
  onEscaneo,
}: Props) {
  const ancla = useRef<HTMLDivElement>(null);
  const marcado = useRef(false);
  const avisarCarga = useAvisarCarga();
  const items: OpcionDeLista[] = opcionVacia
    ? [{ id: NINGUNO, nombre: opcionVacia }, ...opciones]
    : opciones;

  const alEscribir = (valor: string) => {
    // Con la lista cerrada el campo muestra lo elegido, y lo que se tipea (o
    // escanea) se agrega atrás: se busca solo lo nuevo.
    const nuevo =
      !abierto && elegido && valor.startsWith(elegido.nombre)
        ? valor.slice(elegido.nombre.length)
        : valor;
    const escaneo = onEscaneo ? leerEscaneo(nuevo) : null;
    if (escaneo) {
      // La dirección no se deja escrita: buscarla no devolvería nada.
      // Y la lista se cierra: el próximo escaneo la vuelve a abrir al llegar.
      cerrar();
      onEscaneo?.(escaneo);
      return;
    }
    escribir(nuevo);
  };

  return (
    <Combobox
      items={items}
      filter={null}
      value={elegido}
      itemToStringLabel={(o: Elegido) => o.nombre}
      isItemEqualToValue={(a: Elegido, b: Elegido) => a.id === b.id}
      inputValue={abierto ? texto : (elegido?.nombre ?? '')}
      onInputValueChange={(valor, { reason }) => {
        if (reason === 'input-change') alEscribir(valor);
      }}
      highlightItemOnHover={false}
      onItemHighlighted={(o) => {
        marcado.current = o !== undefined;
      }}
      open={abierto}
      onOpenChange={(abre) => {
        if (abre) {
          if (!abierto) abrir();
        } else if (!fijo) cerrar();
      }}
    >
      <div ref={ancla} className="flex items-center gap-2">
        {adelante}
        <ComboboxInput
          className="w-full min-w-0 flex-1"
          showTrigger={false}
          aria-label={etiqueta}
          autoFocus={enfocarAlMontar}
          placeholder={elegido ? elegido.nombre : placeholder}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!abierto || !marcado.current) e.preventBaseUIHandler();
            }
            if (e.key === 'Escape' && !abierto) e.preventBaseUIHandler();
          }}
        >
          <InputGroupAddon>
            <SearchIcon aria-hidden />
          </InputGroupAddon>
        </ComboboxInput>
      </div>
      {aviso && (
        <p role="alert" className="mt-1 mb-0 text-(length:--texto-sm) text-destructive">
          {aviso}
        </p>
      )}
      <ComboboxContent
        anchor={ancla}
        // Con muchos renglones (o buscando) pide lugar: si abajo no hay, abre
        // hacia arriba. Sin esto, en el celular quedaban dos renglones a la vista.
        className={cn('flex flex-col', (mensaje === 'Buscando…' || items.length > 5) && 'min-h-60')}
      >
        {mensaje && (
          <p data-slot="combobox-mensaje" role="status" className="px-3 py-2 text-sm text-muted-foreground">
            {mensaje}
          </p>
        )}
        <ComboboxList className="min-h-0">
          {(o: OpcionDeLista) => (
            <ComboboxItem
              key={o.id}
              value={o}
              aria-label={o.antes ? o.nombre : undefined}
              className="cursor-pointer hover:bg-accent max-sm:min-h-11"
              onClick={() => {
                avisarCarga();
                onElegir(o.id === NINGUNO ? null : o.id);
              }}
            >
              {o.antes}
              <span
                className={
                  o.id === NINGUNO ? 'text-muted-foreground' : 'min-w-0 flex-1 wrap-anywhere'
                }
              >
                {o.nombre}
                {o.detalle && <span className="text-muted-foreground"> — {o.detalle}</span>}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
        {nota && (
          <p data-slot="combobox-nota" className="px-3 py-2 text-xs text-muted-foreground">
            {nota}
          </p>
        )}
        {pie}
      </ComboboxContent>
    </Combobox>
  );
}
