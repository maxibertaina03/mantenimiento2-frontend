import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSectores } from '@/api/sectores';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { CabeceraPagina, CampoBuscar } from '@/componentes/Pagina';
import { formatearFechaSola, formatearNumero } from '@/lib/formato';

/**
 * Los sectores de la planta, con sus trabajos.
 *
 * La ficha de una máquina cuenta lo que se le hizo a esa máquina. Pero hay
 * trabajos que son de un lugar —la instalación eléctrica del Saladero, pintar
 * la Caldera— y esos tienen su historial acá, junto con lo de las máquinas que
 * están en cada sector.
 */
export function SectoresPage() {
  const { data, isLoading, error } = useSectores();
  const [buscar, setBuscar] = useState('');

  const texto = buscar.trim().toLocaleLowerCase('es');
  const sectores = (data ?? []).filter(
    (s) => !texto || s.nombre.toLocaleLowerCase('es').includes(texto),
  );

  return (
    <>
      <CabeceraPagina
        titulo="Sectores"
        detalle="Los trabajos de cada sector de la planta: los hechos sobre el sector y los de sus máquinas."
      />

      <CampoBuscar
        className="mb-4"
        valor={buscar}
        onCambio={setBuscar}
        placeholder="Buscar un sector"
      />

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {data && sectores.length === 0 && (
        <EstadoVacio>
          {texto ? 'Ningún sector coincide con la búsqueda.' : 'No hay sectores de planta cargados.'}
        </EstadoVacio>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3.5">
        {sectores.map((s) => {
          const horas = s.horasParadaDelSector + s.horasParadaDeSusMaquinas;
          return (
            <Link
              key={s.id}
              data-slot="sector"
              to={`/sectores/${s.id}`}
              className="flex flex-col gap-1.5 rounded-xl bg-card px-4.5 py-4 text-sm shadow-xs ring-1 ring-foreground/10 transition-shadow outline-none hover:shadow-md hover:ring-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-center gap-2 text-base">
                <MapPin className="size-4.5 flex-none text-primary" aria-hidden />
                <strong className="min-w-0 font-semibold wrap-anywhere">{s.nombre}</strong>
              </span>
              <span className="text-xs text-muted-foreground">
                {s.maquinas === 1 ? '1 máquina' : `${s.maquinas} máquinas`}
              </span>
              <span className="flex flex-wrap gap-x-3.5 gap-y-1">
                <span>
                  <b>{s.trabajosDelSector}</b> del sector
                </span>
                <span>
                  <b>{s.trabajosDeSusMaquinas}</b> en sus máquinas
                </span>
                {horas > 0 && (
                  <span>
                    <b>{formatearNumero(horas)}</b> h parada en el año
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                {s.ultimoTrabajo
                  ? `Último: ${s.ultimoTrabajo.titulo} · ${formatearFechaSola(s.ultimoTrabajo.fecha)}`
                  : 'Sin trabajos registrados'}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
