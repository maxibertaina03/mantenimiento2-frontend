import { useCallback, useState } from 'react';
import { useEquipos } from '@/api/equipos';
import type { Escaneo } from '@/lib/escaneo';
import { useBuscador } from '@/lib/useBuscador';
import type { Equipo } from '@/tipos/equipo';
import { BuscadorConLista } from './BuscadorConLista';
import { VisorFoto } from './VisorFoto';

interface Props {
  /** El equipo ya elegido, para mostrarlo al abrir una orden que lo tenía. */
  inicial?: { id: string; nombre: string } | null;
  onCambio: (equipo: { id: string; nombre: string } | null) => void;
  /** El nombre del campo, si no está adentro de un `<label>`. */
  etiqueta?: string;
}

type Elegido = { id: string; nombre: string; fotoUrl?: string | null };

/**
 * La foto chica del equipo. Muchos se llaman parecido («Bomba 2», «Bomba de
 * agua saladero»): con la foto se reconoce la máquina sin leer. Tocándola se
 * agranda; para elegir el equipo se toca el nombre.
 */
function Miniatura({
  url,
  nombre,
  onAmpliar,
}: {
  url: string | null | undefined;
  nombre: string;
  onAmpliar: (foto: { url: string; nombre: string }) => void;
}) {
  if (!url) {
    return (
      <span
        data-slot="sin-foto"
        className="block size-11 flex-none rounded-md border border-border bg-muted"
        aria-hidden="true"
      />
    );
  }
  return (
    <button
      type="button"
      data-slot="foto"
      className="flex-none cursor-zoom-in rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      title="Tocá para agrandar la foto"
      aria-label={`Ver la foto de ${nombre}`}
      onClick={(e) => {
        // Está dentro del renglón: sin esto, además elegiría el equipo.
        e.stopPropagation();
        onAmpliar({ url, nombre });
      }}
    >
      <img
        src={url}
        alt=""
        className="block size-11 rounded-md border border-border bg-muted object-cover"
        loading="lazy"
      />
    </button>
  );
}

/**
 * Buscador de equipos de planta.
 *
 * Con 326 máquinas un desplegable es inusable: hay que poder escribir. Y como
 * cada máquina tiene su etiqueta QR pegada, también se puede apuntar la pistola
 * a la chapa y queda elegida, que es lo más rápido cuando se está parado al
 * lado del equipo que se acaba de arreglar.
 */
export function ComboEquipo({ inicial = null, onCambio, etiqueta }: Props) {
  const buscador = useBuscador();
  const [seleccionado, setSeleccionado] = useState<Elegido | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ampliada, setAmpliada] = useState<{ url: string; nombre: string } | null>(null);
  const cerrarFoto = useCallback(() => setAmpliada(null), []);

  const { data, isFetching } = useEquipos(1, 20, { buscar: buscador.abierto ? buscador.busq : '' });

  const elegir = (equipo: Elegido | null) => {
    setSeleccionado(equipo);
    onCambio(equipo ? { id: equipo.id, nombre: equipo.nombre } : null);
    setAviso(null);
    buscador.cerrar();
  };

  /**
   * Un escaneo trae el id, no el nombre, así que hay que buscarlo en la lista
   * que ya vino. Si no está —porque el filtro de texto la tiene recortada— se
   * pide por id: con 326 equipos, el que se escaneó casi nunca está entre los
   * veinte que se están mostrando.
   */
  const usarEscaneo = ({ id, clase }: Escaneo) => {
    if (clase === 'material') {
      setAviso('Ese QR es de un material, no de un equipo.');
      return;
    }
    // Desde que los equipos de informatica tambien tienen etiqueta, este campo
    // puede recibir la de una PC. Aceptarla guardaria un id que no existe en
    // esta tabla, y el error recien aparece al guardar, con un mensaje que no
    // explica nada.
    if (clase === 'equipo-it') {
      setAviso('Ese QR es de un equipo de informatica. Este campo es para las maquinas de planta.');
      return;
    }
    const encontrado = (data?.datos ?? []).find((e: Equipo) => e.id === id);
    if (encontrado) {
      elegir({ id: encontrado.id, nombre: encontrado.nombre, fotoUrl: encontrado.fotoUrl });
      return;
    }
    // Se elige igual: el backend valida que exista, y el nombre aparece al
    // guardar. Peor sería rechazar un equipo que existe solo porque no entró
    // en la página que se estaba mostrando.
    elegir({ id, nombre: 'Equipo escaneado' });
  };

  const datos = data?.datos ?? [];

  return (
    <>
      <BuscadorConLista
        buscador={buscador}
        elegido={seleccionado}
        etiqueta={etiqueta}
        placeholder="Buscar equipo, o escaneá su QR…"
        opcionVacia="— Sin equipo —"
        opciones={
          isFetching
            ? []
            : datos.map((e: Equipo) => ({
                id: e.id,
                nombre: e.nombre,
                detalle: e.ubicacionNombre,
                antes: <Miniatura url={e.fotoUrl} nombre={e.nombre} onAmpliar={setAmpliada} />,
              }))
        }
        mensaje={isFetching ? 'Buscando…' : data && datos.length === 0 && 'Sin resultados'}
        aviso={aviso}
        adelante={
          !buscador.abierto &&
          seleccionado?.fotoUrl && (
            <Miniatura
              url={seleccionado.fotoUrl}
              nombre={seleccionado.nombre}
              onAmpliar={setAmpliada}
            />
          )
        }
        fijo={ampliada !== null}
        onElegir={(id) => {
          const e = datos.find((x: Equipo) => x.id === id);
          elegir(e ? { id: e.id, nombre: e.nombre, fotoUrl: e.fotoUrl } : null);
        }}
        onEscaneo={usarEscaneo}
      />
      {ampliada && <VisorFoto url={ampliada.url} titulo={ampliada.nombre} alCerrar={cerrarFoto} />}
    </>
  );
}
