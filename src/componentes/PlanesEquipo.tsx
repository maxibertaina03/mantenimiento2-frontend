import { cn } from 'cn';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { describirDias, LUNES_A_VIERNES } from '@/lib/diasDeTrabajo';
import { SelectorDias } from './SelectorDias';
import {
  useActualizarPlan,
  useCrearPlan,
  useEliminarPlan,
  usePlanesDeEquipo,
} from '@/api/equipos';
import { AccionesFila } from './AccionesFila';
import { CampoNumero } from './CampoNumero';
import {
  AccionesVentana,
  Campo,
  CampoCompuesto,
  CuerpoVentana,
  GrillaCampos,
} from './Campos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { TituloSeccion } from './Pagina';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Textarea } from './ui/textarea';
import { formatearFechaSola } from '@/lib/formato';
import { ETIQUETA_ESTADO_PLAN } from '@/tipos/equipo';
import type { CrearPlanInput, Equipo, EstadoPlan, PlanMantenimiento } from '@/tipos/equipo';
import { confirmar } from '@/lib/confirmar';

const COLOR_PLAN = {
  VENCIDO: 'peligro',
  POR_VENCER: 'alerta',
  AL_DIA: 'exito',
} as const satisfies Record<EstadoPlan, string>;

/** El borde izquierdo: se ve de lejos cuál está vencido. */
const BORDE_PLAN: Record<EstadoPlan, string> = {
  VENCIDO: 'border-l-peligro',
  POR_VENCER: 'border-l-alerta-borde',
  AL_DIA: 'border-l-exito',
};

/** Cuántos días faltan, en palabras. */
export function textoVencimiento(dias: number): string {
  if (dias < 0) return `Vencido hace ${Math.abs(dias)} día${Math.abs(dias) === 1 ? '' : 's'}`;
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  return `Faltan ${dias} días`;
}

/**
 * Planes de mantenimiento de un equipo.
 *
 * El estado de cada plan (vencido, por vencer, al día) lo calcula el servidor
 * al leer. Guardarlo obligaría a recalcular todos los planes cada noche: uno al
 * día pasa a vencido solo por el paso del tiempo, sin que nadie toque nada.
 */
export function PlanesEquipo({ equipo }: { equipo: Equipo }) {
  const { data, isLoading, error } = usePlanesDeEquipo(equipo.id);
  const eliminar = useEliminarPlan(equipo.id);
  const actualizar = useActualizarPlan(equipo.id);
  const [editando, setEditando] = useState<PlanMantenimiento | null>(null);
  const [creando, setCreando] = useState(false);

  const borrar = async (plan: PlanMantenimiento) => {
    const seguir = await confirmar({
      titulo: `¿Eliminar el plan "${plan.nombre}"?`,
      detalle:
        'Los trabajos ya registrados NO se borran: el trabajo pasó, exista o no el plan. ' +
        'Si el plan dejó de usarse, conviene desactivarlo en vez de borrarlo.',
      aceptar: 'Eliminar',
      peligro: true,
    });
    if (!seguir) return;
    await eliminar.mutateAsync(plan.id);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>Mantenimiento programado</TituloSeccion>
        <Button className="max-sm:h-11" onClick={() => setCreando(true)}>
          <Plus aria-hidden />
          Definir plan
        </Button>
      </div>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}
      {actualizar.error && <MensajeError error={actualizar.error} />}

      {data && data.length === 0 && (
        <EstadoVacio>
          Sin planes. Definí uno para que el sistema avise antes de cada service en vez de
          después.
        </EstadoVacio>
      )}

      {data && data.length > 0 && (
        <ul data-slot="planes" className="grid gap-2.5">
          {data.map((p) => (
            <li
              key={p.id}
              data-slot="plan"
              className={cn(
                'flex flex-wrap items-start justify-between gap-3 rounded-lg border border-l-3 px-3.5 py-3 text-sm',
                BORDE_PLAN[p.estado],
                !p.activo && 'border-l-border bg-muted/40',
              )}
            >
              <div className={cn('grid min-w-0 flex-[1_1_16rem] gap-1', !p.activo && 'opacity-60')}>
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="wrap-anywhere">{p.nombre}</strong>
                  <Badge variant={COLOR_PLAN[p.estado]}>{ETIQUETA_ESTADO_PLAN[p.estado]}</Badge>
                  {!p.activo && <Badge variant="outline">Desactivado</Badge>}
                </div>

                <span className="text-xs text-muted-foreground">
                  Cada {p.periodicidadDias} {p.periodicidadDias === 1 ? 'día' : 'días'} ·{' '}
                  {describirDias(p.diasSemana).toLowerCase()} · próximo{' '}
                  {formatearFechaSola(p.proximaFecha)}
                  {p.postergadoDesde && ` (postergado, era el ${formatearFechaSola(p.postergadoDesde)})`}
                  {p.activo && ` · ${textoVencimiento(p.diasParaVencer)}`}
                  {p.modoProxima === 'CALENDARIO' && ' · respeta el calendario'}
                </span>

                {p.tareas && (
                  <span className="wrap-anywhere whitespace-pre-line">{p.tareas}</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 max-sm:w-full max-sm:justify-end">
                {/* Desactivar es la salida cuando el plan dejó de usarse pero
                    tiene trabajos registrados que lo referencian. */}
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-card max-sm:h-11"
                  title={`${p.activo ? 'Desactivar' : 'Activar'} el plan ${p.nombre}`}
                  onClick={() => actualizar.mutate({ planId: p.id, activo: !p.activo })}
                >
                  {p.activo ? 'Desactivar' : 'Activar'}
                </Button>
                <div className="max-sm:[&_button]:size-11">
                  <AccionesFila
                    descripcion={`el plan ${p.nombre}`}
                    onEditar={() => setEditando(p)}
                    onEliminar={() => borrar(p)}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {(creando || editando) && (
        <FormularioPlan
          equipo={equipo}
          plan={editando ?? undefined}
          alCerrar={() => {
            setCreando(false);
            setEditando(null);
          }}
        />
      )}
    </>
  );
}

/** Periodicidades habituales, para no hacer la cuenta a mano. */
const SUGERENCIAS = [
  { dias: 1, texto: 'Diario' },
  { dias: 7, texto: 'Semanal' },
  { dias: 15, texto: 'Quincenal' },
  { dias: 30, texto: 'Mensual' },
  { dias: 90, texto: 'Trimestral' },
  { dias: 180, texto: 'Semestral' },
  { dias: 365, texto: 'Anual' },
];

function FormularioPlan({
  equipo,
  plan,
  alCerrar,
}: {
  equipo: Equipo;
  plan?: PlanMantenimiento;
  alCerrar: () => void;
}) {
  const esEdicion = plan !== undefined;
  const crear = useCrearPlan(equipo.id);
  const actualizar = useActualizarPlan(equipo.id);
  const guardando = crear.isPending || actualizar.isPending;
  const error = crear.error ?? actualizar.error;

  const [form, setForm] = useState<CrearPlanInput>({
    nombre: plan?.nombre ?? '',
    tareas: plan?.tareas ?? '',
    periodicidadDias: plan?.periodicidadDias ?? 90,
    diasSemana: plan?.diasSemana ?? [...LUNES_A_VIERNES],
    proximaFecha: plan?.proximaFecha?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    modoProxima: plan?.modoProxima ?? 'DESDE_TRABAJO',
  });

  const cambiar = (parcial: Partial<CrearPlanInput>) => setForm((f) => ({ ...f, ...parcial }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const datos = {
      nombre: form.nombre.trim(),
      tareas: form.tareas?.trim() || null,
      periodicidadDias: form.periodicidadDias,
      diasSemana: form.diasSemana,
      proximaFecha: form.proximaFecha,
      modoProxima: form.modoProxima,
    };
    if (esEdicion) await actualizar.mutateAsync({ planId: plan.id, ...datos });
    else await crear.mutateAsync(datos);
    alCerrar();
  };

  return (
    <Modal
      titulo={esEdicion ? `Editar plan · ${plan.nombre}` : `Nuevo plan · ${equipo.nombre}`}
      abierto
      tamano="ancho"
      onCerrar={alCerrar}
    >
      <CuerpoVentana onEnviar={enviar}>
        <Campo etiqueta="¿Qué trabajo es? *">
          {(p) => (
            <Input
              {...p}
              value={form.nombre}
              onChange={(e) => cambiar({ nombre: e.target.value })}
              required
              maxLength={120}
              placeholder="Cambio de aceite"
              autoFocus
            />
          )}
        </Campo>

        <GrillaCampos>
          <Campo etiqueta="¿Cada cuántos días? *">
            {(p) => (
              <>
                <CampoNumero
                  {...p}
                  min={1}
                  step="1"
                  valor={form.periodicidadDias}
                  onCambio={(v) => cambiar({ periodicidadDias: v ?? 1 })}
                />
                <div className="flex flex-wrap gap-1.5">
                  {SUGERENCIAS.map((s) => (
                    <Button
                      key={s.dias}
                      size="sm"
                      variant={form.periodicidadDias === s.dias ? 'default' : 'outline'}
                      className="max-sm:h-11"
                      onClick={() => cambiar({ periodicidadDias: s.dias })}
                    >
                      {s.texto}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </Campo>

          <Campo
            etiqueta="¿Cuándo toca la próxima vez? *"
            ayuda="Después se adelanta sola cada vez que registres el trabajo."
          >
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.proximaFecha}
                onChange={(e) => cambiar({ proximaFecha: e.target.value })}
                required
              />
            )}
          </Campo>
        </GrillaCampos>

        <SelectorDias
          dias={form.diasSemana ?? [...LUNES_A_VIERNES]}
          onCambio={(diasSemana) => cambiar({ diasSemana })}
        />

        <CampoCompuesto etiqueta="Si se hace tarde, ¿cómo se cuenta el próximo?">
          <RadioGroup
            aria-label="Si se hace tarde, ¿cómo se cuenta el próximo?"
            className="gap-2"
            value={form.modoProxima ?? 'DESDE_TRABAJO'}
            onValueChange={(v) => cambiar({ modoProxima: v as CrearPlanInput['modoProxima'] })}
          >
            <ModoProxima valor="DESDE_TRABAJO" titulo="Desde que se hizo.">
              Tocaba el 10/10 y se hizo el 14/10, cada 14 días → el próximo el 28/10.
            </ModoProxima>
            <ModoProxima valor="CALENDARIO" titulo="Respetar el calendario.">
              El mismo caso → el 24/10: se mantienen las fechas aunque haya atrasos. Para lo que va
              atado a un día fijo.
            </ModoProxima>
          </RadioGroup>
        </CampoCompuesto>

        <Campo
          etiqueta="Tareas"
          ayuda="Lo que hay que hacer, para que no dependa de quién lo haga."
        >
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              value={form.tareas ?? ''}
              onChange={(e) => cambiar({ tareas: e.target.value })}
              maxLength={2000}
              placeholder="Vaciar, cambiar filtro, cargar 5 lt de ISO 68"
            />
          )}
        </Campo>

        {error && <MensajeError error={error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear plan'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}

/** Una de las dos formas de contar el próximo, con su ejemplo. */
function ModoProxima({
  valor,
  titulo,
  children,
}: {
  valor: NonNullable<CrearPlanInput['modoProxima']>;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <label
      data-slot="modo-proxima"
      className="flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm has-data-checked:border-primary has-data-checked:bg-primary/5"
    >
      <RadioGroupItem value={valor} className="mt-0.5 bg-card" />
      <span>
        <strong>{titulo}</strong> <span className="text-muted-foreground">{children}</span>
      </span>
    </label>
  );
}
