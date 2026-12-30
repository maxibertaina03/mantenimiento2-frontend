import { useState } from 'react';
import { useEquiposItParaTrabajo } from '@/api/ordenesTrabajo';
import type { Escaneo } from '@/lib/escaneo';
import { useBuscador } from '@/lib/useBuscador';
import type { EquipoItParaElegir } from '@/tipos/ordenTrabajo';
import { BuscadorConLista } from './BuscadorConLista';

interface Props {
  /** El equipo ya elegido, por ejemplo al abrir la orden desde su ficha. */
  inicial?: { id: string; nombre: string } | null;
  onCambio: (equipo: { id: string; nombre: string } | null) => void;
}

/** «PC2 · PC de escritorio · Administración»: lo que hace falta para reconocerla. */
function detalleDeEquipoIt(e: EquipoItParaElegir): string {
  return [e.codigo && e.codigo !== e.nombre ? e.codigo : null, e.tipo, e.sector, e.responsable]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Buscador de equipos de informática para una orden de trabajo.
 *
 * Es el primo de `ComboEquipoIt`: aquel busca en el inventario de informática,
 * que mantenimiento no ve; este, en la lista que da trabajos, que dice qué es
 * cada equipo, dónde está y de quién es, y nada más. Acepta la pistola igual:
 * apuntar a la etiqueta del gabinete lo deja elegido.
 */
export function ComboEquipoItParaTrabajo({ inicial = null, onCambio }: Props) {
  const buscador = useBuscador();
  const [seleccionado, setSeleccionado] = useState<{ id: string; nombre: string } | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);

  const { data, isFetching, error } = useEquiposItParaTrabajo(buscador.busq, buscador.abierto);

  const elegir = (equipo: { id: string; nombre: string } | null) => {
    setSeleccionado(equipo);
    onCambio(equipo);
    setAviso(null);
    buscador.cerrar();
  };

  /**
   * El escaneo trae el id, no el nombre: se busca en lo que ya vino y, si no
   * está, se elige igual por id. El backend valida que exista y el nombre
   * aparece al guardar.
   */
  const usarEscaneo = ({ id, clase }: Escaneo) => {
    if (clase === 'material') {
      setAviso('Ese QR es de un material, no de un equipo.');
      return;
    }
    if (clase === 'equipo') {
      setAviso('Ese QR es de una máquina de planta. Elegí «Una máquina» en «¿Sobre qué es?».');
      return;
    }
    const encontrado = (data ?? []).find((e) => e.id === id);
    elegir({ id, nombre: encontrado?.nombre ?? 'Equipo escaneado' });
  };

  const datos = data ?? [];

  return (
    <BuscadorConLista
      buscador={buscador}
      elegido={seleccionado}
      etiqueta="Equipo de informática"
      placeholder="Buscar por código, tipo o sector, o escaneá su QR…"
      opciones={
        isFetching
          ? []
          : datos.map((e) => ({ id: e.id, nombre: e.nombre, detalle: detalleDeEquipoIt(e) }))
      }
      mensaje={
        isFetching
          ? 'Buscando…'
          : error
            ? 'No se pudieron traer los equipos.'
            : data && datos.length === 0 && 'Sin resultados'
      }
      aviso={aviso}
      onElegir={(id) => {
        const e = datos.find((x) => x.id === id);
        elegir(e ? { id: e.id, nombre: e.nombre } : null);
      }}
      onEscaneo={usarEscaneo}
    />
  );
}
