import { ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEquiposDeMaterial } from '@/api/equipos';
import { formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { ETIQUETA_ESTADO_EQUIPO } from '@/tipos/equipo';
import { Nota } from './Campos';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { Card, CardContent } from './ui/card';

/**
 * En qué máquinas va este material: «¿para qué tenemos este retén?».
 *
 * Es la otra punta de los repuestos de cada equipo. Sirve para decidir el
 * mínimo de stock (va en cinco bombas) y para saber a quién afecta que falte.
 */
export function EquiposDeMaterial({ materialId, unidad }: { materialId: string; unidad: string }) {
  const puede = usePuede();
  const habilitado = puede(P.EQUIPOS_VER);
  const equipos = useEquiposDeMaterial(materialId, habilitado);

  if (!habilitado) return null;
  const lista = equipos.data ?? [];

  return (
    <Card className="[--card-spacing:--spacing(5)] max-sm:[--card-spacing:--spacing(4)]">
      <CardContent className="gap-4">
        <TituloSeccion nivel={2}>
          Equipos que lo llevan{lista.length > 0 ? ` (${lista.length})` : ''}
        </TituloSeccion>
        {equipos.isLoading && <Cargando />}
        {equipos.error && <MensajeError error={equipos.error} />}
        {equipos.data && lista.length === 0 && (
          <Nota>
            Todavía no está cargado como repuesto de ninguna máquina. Se agrega desde la ficha del
            equipo, en «Repuestos».
          </Nota>
        )}
        {lista.length > 0 && (
          <ul
            data-slot="equipos-de-material"
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-2"
          >
            {lista.map((e) => (
              <li key={e.repuestoId}>
                <Link
                  data-slot="equipo-de-material"
                  to={`/equipos/${e.equipoId}`}
                  className="flex h-full items-center gap-3 rounded-lg border px-2.5 py-2 transition-colors outline-none hover:border-primary hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {e.fotoUrl ? (
                    <img
                      src={e.fotoUrl}
                      alt=""
                      className="size-11 flex-none rounded-md border object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span
                      className="grid size-11 flex-none place-items-center rounded-md border bg-muted/50 text-muted-foreground/50"
                      aria-hidden
                    >
                      <ImageIcon className="size-4.5" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <strong className="block font-semibold">{e.equipoNombre}</strong>
                    <span className="block text-xs text-muted-foreground">
                      {[
                        e.ubicacionNombre,
                        e.cantidad !== null
                          ? `lleva ${formatearNumero(e.cantidad)}${unidad ? ` ${unidad}` : ''}`
                          : null,
                        e.notas,
                        e.equipoEstado !== 'OPERATIVO'
                          ? ETIQUETA_ESTADO_EQUIPO[e.equipoEstado]
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
