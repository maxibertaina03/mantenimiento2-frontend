import { useState } from 'react';
import { useProveedores } from '@/api/proveedores';
import { useBuscador } from '@/lib/useBuscador';
import type { Proveedor } from '@/tipos/proveedor';
import { BuscadorConLista } from './BuscadorConLista';

interface Props {
  onCambio: (proveedor: Proveedor | null) => void;
  /** El que ya estaba elegido, para mostrarlo al abrir el formulario. */
  inicial?: { id: string; nombre: string } | null;
  /** Qué es este campo, para los lectores de pantalla. */
  etiqueta?: string;
}

/**
 * Buscador con autocompletado de proveedores (por nombre o CUIT).
 * Consulta la API; soporta miles de proveedores sin cargarlos todos.
 */
export function ComboProveedor({ onCambio, inicial = null, etiqueta }: Props) {
  const buscador = useBuscador();
  const [seleccionado, setSeleccionado] = useState<Pick<Proveedor, 'id' | 'nombre'> | null>(
    inicial,
  );

  const { data, isFetching } = useProveedores(1, 20, buscador.abierto ? buscador.busq : '');

  const elegir = (p: Proveedor | null) => {
    setSeleccionado(p);
    onCambio(p);
    buscador.cerrar();
  };

  const datos = data?.datos ?? [];

  return (
    <BuscadorConLista
      buscador={buscador}
      elegido={seleccionado}
      etiqueta={etiqueta}
      placeholder="Buscar proveedor (nombre o CUIT)…"
      opcionVacia="— Sin proveedor —"
      opciones={
        isFetching ? [] : datos.map((p) => ({ id: p.id, nombre: p.nombre, detalle: p.cuit }))
      }
      mensaje={isFetching ? 'Buscando…' : data && datos.length === 0 && 'Sin resultados'}
      nota={
        !isFetching &&
        data &&
        data.total > datos.length &&
        `Mostrando ${datos.length} de ${data.total}. Escribí para afinar la búsqueda.`
      }
      onElegir={(id) => elegir(datos.find((p) => p.id === id) ?? null)}
    />
  );
}
