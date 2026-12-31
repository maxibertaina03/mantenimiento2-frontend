import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useOrdenesTrabajo } from '@/api/ordenesTrabajo';
import { formatearFechaSola, formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import {
  ETIQUETA_ESTADO_TRABAJO,
  ETIQUETA_EJECUTOR,
  ETIQUETA_TIPO_TRABAJO,
} from '@/tipos/ordenTrabajo';
import type { OrdenTrabajo } from '@/tipos/ordenTrabajo';
import { Nota } from './Campos';
import { Cifras } from './Datos';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { ModalNuevaOrden } from './ordenesTrabajo/ModalNuevaOrden';
import { RegistrarTrabajoEquipo } from './RegistrarTrabajoEquipo';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

interface Props {
  /** La máquina de planta... */
  equipoId?: string;
  /** ...o el equipo de informática. Uno de los dos, nunca los dos. */
  equipoItId?: string;
  equipoNombre: string;
  /** Los planes de la máquina, para decir a cuál responde un trabajo. */
  planes?: { id: string; nombre: string }[];
  /** Una máquina dada de baja no recibe trabajos nuevos. */
  permiteNuevos?: boolean;
}

/** Lo que se le hizo a la máquina, sumado. */
function resumir(ordenes: OrdenTrabajo[]) {
  const hechos = ordenes.filter((o) => o.estado !== 'ANULADA');
  return {
    cantidad: hechos.length,
    preventivos: hechos.filter((o) => o.tipo === 'PREVENTIVO').length,
    correctivos: hechos.filter((o) => o.tipo === 'CORRECTIVO').length,
    // Suma solo lo que tiene costo cargado. No se pone en cero lo que falta: un
    // total que mezcla "gratis" con "no lo sabemos" es un número que miente, y
    // con ese número se decide reparar o reemplazar.
    costo: hechos.reduce((s, o) => s + (o.costoManoObra ?? 0), 0),
    horas: hechos.reduce((s, o) => s + (o.horasParada ?? 0), 0),
  };
}

/**
 * El historial de una máquina: qué le pasó, qué se le hizo y con qué material.
 *
 * Es el único historial. Antes había dos —las intervenciones y las órdenes de
 * trabajo— que contestaban la misma pregunta, y para saber cuánto costó
 * mantener algo había que sumar dos listas.
 *
 * Sirve igual para una máquina de planta que para un equipo de informática: son
 * dos inventarios distintos, pero "qué se le hizo y cuánto costó" es la misma
 * pregunta. Una limpieza de gabinete y un cambio de retén se anotan igual.
 */
export function TrabajosDelEquipo({
  equipoId,
  equipoItId,
  equipoNombre,
  planes = [],
  permiteNuevos = true,
}: Props) {
  const esInformatica = Boolean(equipoItId);
  const puede = usePuede();
  const [registrando, setRegistrando] = useState(false);
  const [abriendoOrden, setAbriendoOrden] = useState(false);

  // Sin permiso no se pide. Un hook no se puede llamar condicionalmente, así
  // que la consulta se apaga con `enabled`: si no, esta sección saldría a
  // pedir trabajos igual y se comería un 403 que se ve como un error rojo.
  const habilitado = puede(P.TRABAJOS_VER);
  const { data, isLoading, error } = useOrdenesTrabajo(
    1,
    20,
    // Una máquina de planta muestra también lo que se le hizo a sus
    // componentes mientras estuvieron montados en ella.
    { equipoId, equipoItId, incluirComponentes: Boolean(equipoId) },
    habilitado,
  );

  if (!habilitado) return null;

  const ordenes = data?.datos ?? [];
  const resumen = resumir(ordenes);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>Historial de trabajos</TituloSeccion>
        {permiteNuevos && puede(P.TRABAJOS_EDITAR) && (
          <div className="flex flex-wrap gap-2 max-sm:*:h-11">
            {/* Una PC rota se pide arreglar (o mandar al service) con una orden
                abierta, que se asigna y se sigue; «Registrar trabajo» es para
                lo que ya se hizo. */}
            {esInformatica && (
              <Button variant="outline" className="bg-card" onClick={() => setAbriendoOrden(true)}>
                <Plus aria-hidden />
                Nueva orden
              </Button>
            )}
            <Button onClick={() => setRegistrando(true)}>
              <Plus aria-hidden />
              Registrar trabajo
            </Button>
          </div>
        )}
      </div>

      {!permiteNuevos && (
        <Nota>
          {esInformatica ? 'El equipo está' : 'La máquina está'} dado de baja: no se le registran
          trabajos nuevos. El historial queda como estaba.
        </Nota>
      )}

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {resumen.cantidad > 0 && (
        <Cifras
          cifras={[
            { numero: resumen.cantidad, texto: 'trabajos' },
            { numero: resumen.preventivos, texto: 'preventivos' },
            { numero: resumen.correctivos, texto: 'correctivos' },
            resumen.costo > 0 && {
              numero: `$${formatearNumero(resumen.costo)}`,
              texto: 'en mano de obra',
            },
            resumen.horas > 0 && {
              numero: formatearNumero(resumen.horas),
              texto: 'horas parada',
            },
          ]}
        />
      )}

      {data && ordenes.length === 0 && (
        <Nota>
          Todavía no se registró ningún trabajo sobre {esInformatica ? 'este equipo' : 'esta máquina'}.
        </Nota>
      )}

      {ordenes.length > 0 && (
        <ul data-slot="trabajos" className="grid gap-2.5">
          {ordenes.map((o) => (
            <li
              key={o.id}
              data-slot="trabajo"
              className="grid gap-1 rounded-lg border px-3.5 py-3 text-sm wrap-anywhere"
            >
              <div className="flex flex-wrap items-baseline gap-x-2">
                <strong>{o.numero}</strong>
                <span className="text-muted-foreground">
                  {formatearFechaSola(o.fecha)} · {ETIQUETA_TIPO_TRABAJO[o.tipo]} ·{' '}
                  {ETIQUETA_ESTADO_TRABAJO[o.estado]}
                  {o.ejecutor === 'EXTERNO' && ` · ${ETIQUETA_EJECUTOR.EXTERNO}`}
                  {o.proveedorNombre ? `: ${o.proveedorNombre}` : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{o.titulo}</span>
                {equipoId && o.equipoId && o.equipoId !== equipoId && (
                  <Badge variant="alerta" className="h-auto whitespace-normal">
                    en: {o.equipoNombre ?? 'un componente'}
                  </Badge>
                )}
              </div>
              {o.resolucion && (
                <div>
                  <span className="text-muted-foreground">Se hizo: </span>
                  {o.resolucion}
                </div>
              )}

              {o.materiales.length > 0 && (
                <div className="text-xs text-muted-foreground">
                  {o.materiales
                    .map((m) => `${m.materialNombre} (${formatearNumero(m.cantidad)} ${m.unidad})`)
                    .join(' · ')}
                </div>
              )}

              {(o.costoManoObra !== null || o.horasParada !== null) && (
                <div className="text-xs text-muted-foreground">
                  {o.costoManoObra !== null && `Mano de obra $${formatearNumero(o.costoManoObra)}`}
                  {o.costoManoObra !== null && o.horasParada !== null && ' · '}
                  {o.horasParada !== null && `${formatearNumero(o.horasParada)} horas parada`}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {abriendoOrden && equipoItId && (
        <ModalNuevaOrden
          abierto
          onCerrar={() => setAbriendoOrden(false)}
          equipoItInicial={{ id: equipoItId, nombre: equipoNombre }}
        />
      )}

      {registrando && (
        <RegistrarTrabajoEquipo
          equipoId={equipoId}
          equipoItId={equipoItId}
          equipoNombre={equipoNombre}
          planes={planes}
          onCerrar={() => setRegistrando(false)}
        />
      )}
    </>
  );
}
