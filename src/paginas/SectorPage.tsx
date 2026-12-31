import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOrdenesTrabajo } from '@/api/ordenesTrabajo';
import { useSector } from '@/api/sectores';
import { Nota } from '@/componentes/Campos';
import { Lista, Renglon } from '@/componentes/Datos';
import { EstadoDelEquipo } from '@/componentes/equipos/Insignias';
import { Cargando, MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Pestanas } from '@/componentes/Pestanas';
import { RegistrarTrabajoEquipo } from '@/componentes/RegistrarTrabajoEquipo';
import { ModalDetalleOrden } from '@/componentes/ordenesTrabajo/ModalDetalleOrden';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { formatearFechaSola, formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import type { EstadoEquipo } from '@/tipos/equipo';
import {
  ETIQUETA_ESTADO_TRABAJO,
  ETIQUETA_TIPO_TRABAJO,
  type OrdenTrabajo,
} from '@/tipos/ordenTrabajo';
import type { TotalesDeTrabajos } from '@/tipos/sector';

type Pestana = 'sector' | 'maquinas-trabajos' | 'maquinas';

/**
 * Un sector: lo que se hizo sobre él, lo que se les hizo a sus máquinas y
 * cuáles son.
 *
 * Los trabajos del sector y los de sus máquinas van en pestañas y totales
 * separados a propósito: si una rotura del sector frena también a sus
 * máquinas, sumarlos contaría dos veces la misma parada.
 */
export function SectorPage() {
  const { id = '' } = useParams();
  const puede = usePuede();
  const { data: sector, isLoading, error } = useSector(id);
  const [pestana, setPestana] = useState<Pestana>('sector');
  const [registrando, setRegistrando] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);

  if (isLoading) return <Cargando />;
  if (error) return <MensajeError error={error} />;
  if (!sector) return null;

  const { delSector, deSusMaquinas, maquinas } = sector;

  return (
    <>
      <CabeceraPagina
        titulo={sector.nombre}
        volver={{ a: '/sectores', texto: 'Sectores' }}
        detalle={
          maquinas.length === 1 ? '1 máquina en el sector' : `${maquinas.length} máquinas en el sector`
        }
      >
        {puede(P.TRABAJOS_EDITAR) && (
          <Button onClick={() => setRegistrando(true)}>
            <Plus aria-hidden />
            Registrar trabajo
          </Button>
        )}
      </CabeceraPagina>

      <div className="mb-5 grid grid-cols-2 gap-3.5 max-sm:grid-cols-1 max-sm:gap-2">
        <Totales titulo="Del sector" totales={delSector} />
        <Totales titulo="De sus máquinas" totales={deSusMaquinas} />
      </div>

      <Pestanas<Pestana>
        etiqueta="Qué mostrar"
        pestanas={[
          { id: 'sector', titulo: 'Trabajos del sector', cuenta: delSector.trabajos },
          {
            id: 'maquinas-trabajos',
            titulo: 'Trabajos en sus máquinas',
            cuenta: deSusMaquinas.trabajos,
          },
          { id: 'maquinas', titulo: 'Máquinas', cuenta: maquinas.length },
        ]}
        elegida={pestana}
        onCambio={setPestana}
      >
        {pestana === 'sector' && (
          <ListaDeTrabajos ubicacionId={sector.id} deSusMaquinas={false} onAbrir={setAbierta} />
        )}
        {pestana === 'maquinas-trabajos' && (
          <ListaDeTrabajos ubicacionId={sector.id} deSusMaquinas onAbrir={setAbierta} />
        )}
        {pestana === 'maquinas' &&
          (maquinas.length === 0 ? (
            <Nota>No hay máquinas cargadas en este sector.</Nota>
          ) : (
            <Card className="[--card-spacing:--spacing(4)] py-1.5">
              <CardContent>
                <Lista>
                  {maquinas.map((m) => (
                    <Renglon key={m.id} className="py-0">
                      <Link
                        data-slot="enlace"
                        to={`/equipos/${m.id}`}
                        className="min-w-0 flex-1 rounded-sm py-3 font-semibold wrap-anywhere underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {m.nombre}
                      </Link>
                      <span className="flex items-center gap-2 text-right text-xs text-muted-foreground max-sm:flex-col max-sm:items-end max-sm:gap-0.5">
                        {m.codigo && <span>{m.codigo}</span>}
                        <EstadoDelEquipo estado={m.estado as EstadoEquipo} />
                      </span>
                    </Renglon>
                  ))}
                </Lista>
              </CardContent>
            </Card>
          ))}
      </Pestanas>

      {registrando && (
        <RegistrarTrabajoEquipo
          ubicacionId={sector.id}
          equipoNombre={sector.nombre}
          onCerrar={() => setRegistrando(false)}
        />
      )}
      {abierta && <ModalDetalleOrden id={abierta} onCerrar={() => setAbierta(null)} />}
    </>
  );
}

function Totales({ titulo, totales }: { titulo: string; totales: TotalesDeTrabajos }) {
  return (
    <Card className="gap-1 px-4 text-sm [--card-spacing:--spacing(3.5)]">
      <span className="text-xs text-muted-foreground">{titulo}</span>
      <span>
        <b>{totales.trabajos}</b> {totales.trabajos === 1 ? 'trabajo' : 'trabajos'}
      </span>
      <span>
        <b>{formatearNumero(totales.horasParada)}</b> h de parada
      </span>
      {totales.costoManoObra > 0 && (
        <span>
          <b>${formatearNumero(totales.costoManoObra)}</b> en mano de obra
        </span>
      )}
    </Card>
  );
}

/** Los trabajos del sector, o los de sus máquinas, el más reciente primero. */
function ListaDeTrabajos({
  ubicacionId,
  deSusMaquinas,
  onAbrir,
}: {
  ubicacionId: string;
  deSusMaquinas: boolean;
  onAbrir: (id: string) => void;
}) {
  const { data, isLoading, error } = useOrdenesTrabajo(1, 50, { ubicacionId, deSusMaquinas });
  if (isLoading) return <Cargando />;
  if (error) return <MensajeError error={error} />;
  const ordenes = data?.datos ?? [];
  if (ordenes.length === 0) {
    return (
      <Nota>
        {deSusMaquinas
          ? 'Todavía no se registró ningún trabajo en las máquinas de este sector.'
          : 'Todavía no se registró ningún trabajo sobre este sector.'}
      </Nota>
    );
  }
  return (
    <ul data-slot="trabajos" className="grid gap-2.5">
      {ordenes.map((o) => (
        <li key={o.id}>
          <button
            type="button"
            data-slot="trabajo"
            className="flex w-full cursor-pointer flex-col gap-1 rounded-xl bg-card px-4 py-3.5 text-left text-sm wrap-anywhere shadow-xs ring-1 ring-foreground/10 outline-none hover:ring-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => onAbrir(o.id)}
          >
            <span className="flex flex-wrap items-baseline gap-x-2">
              <strong>{o.numero}</strong>
              <span className="text-xs text-muted-foreground">
                {formatearFechaSola(o.fecha)} · {ETIQUETA_TIPO_TRABAJO[o.tipo]} ·{' '}
                {ETIQUETA_ESTADO_TRABAJO[o.estado]}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {deSusMaquinas && o.equipoNombre && (
                <Badge variant="secondary" className="h-auto whitespace-normal">
                  {o.equipoNombre}
                </Badge>
              )}
              <span>{o.titulo}</span>
            </span>
            <DatosDelTrabajo orden={o} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function DatosDelTrabajo({ orden: o }: { orden: OrdenTrabajo }) {
  const partes = [
    o.asignadoANombre ? `Lo hizo ${o.asignadoANombre}` : null,
    o.proveedorNombre ? `Taller: ${o.proveedorNombre}` : null,
    o.horasParada !== null ? `${formatearNumero(o.horasParada)} h de parada` : null,
    o.materiales.length > 0
      ? o.materiales
          .map((m) => `${m.materialNombre} (${formatearNumero(m.cantidad)} ${m.unidad})`)
          .join(', ')
      : null,
  ].filter(Boolean);
  if (partes.length === 0) return null;
  return <span className="text-xs text-muted-foreground">{partes.join(' · ')}</span>;
}
