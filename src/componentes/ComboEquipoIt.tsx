import { useState } from 'react';
import { useEquipos } from '@/api/equiposIt';
import type { Escaneo } from '@/lib/escaneo';
import { useBuscador } from '@/lib/useBuscador';
import { nombreDeEquipoIt } from '@/lib/etiquetaQr';
import type { EquipoIt } from '@/tipos/equipoIt';
import { BuscadorConLista } from './BuscadorConLista';

interface Props {
  /** El equipo ya elegido, para mostrarlo al abrir algo que lo tenía. */
  inicial?: { id: string; nombre: string } | null;
  /** Qué es este campo, para los lectores de pantalla. */
  etiqueta?: string;
  onCambio: (equipo: { id: string; nombre: string } | null) => void;
}

/**
 * Buscador de equipos de informática.
 *
 * Es el hermano de `ComboEquipo`, contra el otro inventario. Son dos y no uno
 * con un selector de tipo adentro porque son dos tablas distintas y cada campo
 * espera una de las dos: un solo buscador tendría que devolver "este id, de
 * esta clase" y todos los que lo usan deberían preguntar cuál vino.
 *
 * Acepta la pistola, igual que el otro: apuntar a la etiqueta del gabinete lo
 * deja elegido, que es lo más rápido cuando se está parado delante del equipo.
 */
export function ComboEquipoIt({ inicial = null, etiqueta, onCambio }: Props) {
  const buscador = useBuscador();
  const [seleccionado, setSeleccionado] = useState<{ id: string; nombre: string } | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);

  const { data, isFetching } = useEquipos(1, 20, { buscar: buscador.abierto ? buscador.busq : '' });

  const elegir = (equipo: { id: string; nombre: string } | null) => {
    setSeleccionado(equipo);
    onCambio(equipo);
    setAviso(null);
    buscador.cerrar();
  };

  /**
   * El escaneo trae el id, no el nombre, así que se busca en lo que ya vino. Si
   * no está —porque el filtro de texto tiene la lista recortada— se elige igual
   * por id: el backend valida que exista, y el nombre aparece al guardar.
   */
  const usarEscaneo = ({ id, clase }: Escaneo) => {
    if (clase === 'material') {
      setAviso('Ese QR es de un material, no de un equipo.');
      return;
    }
    if (clase === 'equipo') {
      setAviso('Ese QR es de una máquina de planta. Este campo es para los equipos de informática.');
      return;
    }
    const encontrado = (data?.datos ?? []).find((e: EquipoIt) => e.id === id);
    elegir({ id, nombre: encontrado ? nombreDeEquipoIt(encontrado) : 'Equipo escaneado' });
  };

  const datos = data?.datos ?? [];

  return (
    <BuscadorConLista
      buscador={buscador}
      elegido={seleccionado}
      etiqueta={etiqueta}
      placeholder="Buscar equipo, o escaneá su QR…"
      opcionVacia="— Sin equipo —"
      opciones={
        isFetching
          ? []
          : datos.map((e: EquipoIt) => ({
              id: e.id,
              nombre: nombreDeEquipoIt(e),
              detalle: e.codigoInterno,
            }))
      }
      mensaje={isFetching ? 'Buscando…' : data && datos.length === 0 && 'Sin resultados'}
      aviso={aviso}
      onElegir={(id) => {
        const e = datos.find((x: EquipoIt) => x.id === id);
        elegir(e ? { id: e.id, nombre: nombreDeEquipoIt(e) } : null);
      }}
      onEscaneo={usarEscaneo}
    />
  );
}
