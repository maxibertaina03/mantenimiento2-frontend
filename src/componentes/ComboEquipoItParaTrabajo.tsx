import { useEffect, useRef, useState } from 'react';
import { useEquiposItParaTrabajo } from '@/api/ordenesTrabajo';
import { leerEscaneo } from '@/lib/escaneo';
import type { ClaseEscaneo } from '@/lib/escaneo';
import type { EquipoItParaElegir } from '@/tipos/ordenTrabajo';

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
  const [texto, setTexto] = useState('');
  const [busq, setBusq] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [seleccionado, setSeleccionado] = useState<{ id: string; nombre: string } | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setBusq(texto), 250);
    return () => clearTimeout(t);
  }, [texto]);

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  const { data, isFetching, error } = useEquiposItParaTrabajo(busq, abierto);

  const elegir = (equipo: { id: string; nombre: string } | null) => {
    setSeleccionado(equipo);
    onCambio(equipo);
    setTexto('');
    setAviso(null);
    setAbierto(false);
  };

  /**
   * El escaneo trae el id, no el nombre: se busca en lo que ya vino y, si no
   * está, se elige igual por id. El backend valida que exista y el nombre
   * aparece al guardar.
   */
  const usarEscaneo = (id: string, clase: ClaseEscaneo) => {
    setTexto('');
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

  return (
    <div className="combo" ref={ref}>
      <input
        type="text"
        aria-label="Equipo de informática"
        placeholder={
          seleccionado ? seleccionado.nombre : 'Buscar por código, tipo o sector, o escaneá su QR…'
        }
        value={abierto ? texto : (seleccionado?.nombre ?? '')}
        onFocus={() => {
          setAbierto(true);
          setTexto('');
        }}
        onKeyDown={(e) => {
          // La pistola manda Enter al final de cada escaneo, y adentro de un
          // formulario ese Enter lo enviaría a medio llenar.
          if (e.key === 'Enter') e.preventDefault();
        }}
        onChange={(e) => {
          const escaneo = leerEscaneo(e.target.value);
          if (escaneo) {
            usarEscaneo(escaneo.id, escaneo.clase);
            return;
          }
          setTexto(e.target.value);
          setAbierto(true);
        }}
      />
      {aviso && <p className="combo-aviso">{aviso}</p>}
      {abierto && (
        <div className="combo-lista">
          {isFetching && <div className="combo-item texto-suave">Buscando…</div>}
          {!isFetching && error && (
            <div className="combo-item texto-suave">No se pudieron traer los equipos.</div>
          )}
          {!isFetching &&
            (data ?? []).map((e) => (
              <button
                type="button"
                key={e.id}
                className="combo-item"
                onClick={() => elegir({ id: e.id, nombre: e.nombre })}
              >
                {e.nombre}
                {detalleDeEquipoIt(e) && (
                  <span className="texto-suave"> — {detalleDeEquipoIt(e)}</span>
                )}
              </button>
            ))}
          {!isFetching && !error && data && data.length === 0 && (
            <div className="combo-item texto-suave">Sin resultados</div>
          )}
        </div>
      )}
    </div>
  );
}
