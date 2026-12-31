import { useAlmacenDisponible } from '@/api/equipos';
import { Nota } from '@/componentes/Campos';
import { Dato, Datos } from '@/componentes/Datos';
import { FotoEquipo } from '@/componentes/FotoEquipo';
import { OtrasFotosEquipo } from '@/componentes/OtrasFotosEquipo';
import { TituloSeccion } from '@/componentes/Pagina';
import { Button } from '@/componentes/ui/button';
import { formatearFecha, formatearFechaSola } from '@/lib/formato';
import type { Equipo, RepuestoEquipo } from '@/tipos/equipo';
import { LoQueHayQueMirar, type PlanParaMirar } from './LoQueHayQueMirar';

/**
 * La primera pestaña: los datos de la máquina y lo que hay que mirar.
 *
 * «Lo que hay que mirar» junta lo urgente que antes estaba repartido en tres
 * secciones: services vencidos, repuestos que no hay o no alcanzan, y el
 * último trabajo. Cada renglón lleva a su pestaña.
 */
export function ResumenEquipo({
  equipo,
  vencidos,
  porVencer,
  faltan,
  ultimoTrabajo,
  onIr,
}: {
  equipo: Equipo;
  vencidos: PlanParaMirar[];
  porVencer: PlanParaMirar[];
  faltan: RepuestoEquipo[];
  ultimoTrabajo: { numero: string; titulo: string; fecha: string } | null;
  onIr: (p: 'planes' | 'repuestos' | 'trabajos') => void;
}) {
  // Si el servidor no tiene almacén, no se ofrece cargar fotos: prometer algo
  // que va a fallar es peor que no ofrecerlo.
  const almacen = useAlmacenDisponible();
  const nadaPendiente = vencidos.length === 0 && porVencer.length === 0 && faltan.length === 0;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-start gap-6">
      <section aria-labelledby="titulo-mirar" className="grid min-w-0 gap-3">
        <TituloSeccion nivel={2} id="titulo-mirar">
          Lo que hay que mirar
        </TituloSeccion>
        {nadaPendiente ? (
          <Nota>Todo en orden: ningún service vencido ni repuestos que falten.</Nota>
        ) : (
          <LoQueHayQueMirar
            vencidos={vencidos}
            porVencer={porVencer}
            faltan={faltan}
            onIr={onIr}
          />
        )}
        {ultimoTrabajo && (
          <Button
            variant="outline"
            className="h-auto min-h-11 flex-col items-start gap-0.5 bg-card py-2.5 text-left font-normal whitespace-normal"
            onClick={() => onIr('trabajos')}
          >
            <span className="text-xs text-muted-foreground">Último trabajo</span>
            <span className="wrap-anywhere">
              <strong>{ultimoTrabajo.numero}</strong> · {ultimoTrabajo.titulo}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatearFecha(ultimoTrabajo.fecha)}
            </span>
          </Button>
        )}
      </section>

      <section aria-labelledby="titulo-datos" className="grid min-w-0 gap-4">
        <TituloSeccion nivel={2} id="titulo-datos">
          Datos
        </TituloSeccion>
        <Datos>
          <Dato etiqueta="Código">{equipo.codigoInterno || '—'}</Dato>
          <Dato etiqueta="Ubicación">{equipo.ubicacionNombre || '—'}</Dato>
          <Dato etiqueta="Tipo">{equipo.tipoNombre || '—'}</Dato>
          <Dato etiqueta="Marca">{equipo.marcaNombre || '—'}</Dato>
          <Dato etiqueta="Modelo">{equipo.modeloNombre || '—'}</Dato>
          <Dato etiqueta="N° de serie">{equipo.numeroSerie || '—'}</Dato>
          <Dato etiqueta="Proveedor">{equipo.proveedorNombre || '—'}</Dato>
          <Dato etiqueta="Horas de uso">
            {equipo.horasUso === null ? '—' : String(equipo.horasUso)}
          </Dato>
          <Dato etiqueta="Alta">
            {equipo.fechaAlta ? formatearFechaSola(equipo.fechaAlta) : '—'}
          </Dato>
          <Dato etiqueta="Garantía">
            {equipo.garantiaHasta
              ? `${formatearFechaSola(equipo.garantiaHasta)}${equipo.garantiaVencida ? ' · vencida' : ''}`
              : '—'}
          </Dato>
          <Dato etiqueta="Etiqueta QR">{equipo.qrGeneradoEn ? 'Impresa' : 'Sin imprimir'}</Dato>
        </Datos>
        {equipo.descripcion && (
          <Datos enColumna>
            <Dato etiqueta="Descripción">{equipo.descripcion}</Dato>
          </Datos>
        )}
        {almacen.data?.disponible && <FotoEquipo equipo={equipo} />}
        <OtrasFotosEquipo
          equipoId={equipo.id}
          nombreEquipo={equipo.nombre}
          almacenDisponible={almacen.data?.disponible ?? false}
        />
      </section>
    </div>
  );
}
