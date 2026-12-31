import { ChevronRight, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  useComponentes,
  useDesmontarEquipo,
  useEquipo,
  useMontajes,
  useMontarEquipo,
} from '@/api/equipos';
import { formatearFechaSola } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import type { Equipo } from '@/tipos/equipo';
import { Acciones, Campo, CampoCompuesto, Nota, Recuadro } from './Campos';
import { ComboEquipo } from './ComboEquipo';
import { Lista, Renglon } from './Datos';
import { EstadoDelEquipo } from './equipos/Insignias';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { Input } from './ui/input';

type Elegido = { id: string; nombre: string } | null;

/**
 * Dónde está montado este equipo y qué tiene montado.
 *
 * La electrobomba va en la desnatadora: en la ficha de la bomba se ve «Montado
 * en: Desnatadora 1», y en la de la desnatadora, la bomba entre sus
 * componentes. Trasladar es montar en otra máquina: el tramo anterior se cierra
 * solo, y queda en «Por dónde pasó».
 *
 * `onAbrir` lleva a la ficha de otro equipo sin cerrar el módulo.
 */
export function ComponentesEquipo({
  equipo: inicial,
  onAbrir,
}: {
  equipo: Equipo;
  onAbrir: (equipoId: string) => void;
}) {
  const puede = usePuede();
  const puedeEditar = puede(P.EQUIPOS_EDITAR);

  // La ficha viene de la lista y puede estar vieja: después de montar hay que
  // mostrar lo nuevo, así que se lee la versión fresca.
  const fresco = useEquipo(inicial.id);
  const equipo = fresco.data ?? inicial;
  const dadoDeBaja = equipo.estado === 'DADO_DE_BAJA';

  const componentes = useComponentes(equipo.id);
  const [verTramos, setVerTramos] = useState(false);
  const tramos = useMontajes(equipo.id, verTramos);

  const montar = useMontarEquipo();
  const desmontar = useDesmontarEquipo();

  /** Qué formulario está abierto: montar este equipo en otro, sacarlo, o sumarle uno. */
  const [abierto, setAbierto] = useState<'montar' | 'desmontar' | 'agregar' | null>(null);
  const [elegido, setElegido] = useState<Elegido>(null);
  const [motivo, setMotivo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const cerrar = () => {
    setAbierto(null);
    setElegido(null);
    setMotivo('');
  };

  const intentar = async (accion: () => Promise<unknown>) => {
    setAviso(null);
    try {
      await accion();
      cerrar();
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo guardar el cambio.');
    }
  };

  const confirmarMontaje = () =>
    elegido &&
    intentar(() =>
      montar.mutateAsync({ componenteId: equipo.id, equipoPadreId: elegido.id, motivo }),
    );

  const confirmarDesmontaje = () =>
    intentar(() => desmontar.mutateAsync({ componenteId: equipo.id, motivo }));

  const confirmarComponente = () =>
    elegido &&
    intentar(() =>
      montar.mutateAsync({ componenteId: elegido.id, equipoPadreId: equipo.id, motivo }),
    );

  const ocupado = montar.isPending || desmontar.isPending;
  const lista = componentes.data ?? [];

  return (
    <>
      {/* ── Dónde está montado ── */}
      <TituloSeccion>Dónde está montado</TituloSeccion>

      {equipo.equipoPadreId ? (
        <p data-slot="montado-en" className="text-sm">
          Montado en{' '}
          <EnlaceEquipo onClick={() => onAbrir(equipo.equipoPadreId as string)}>
            {equipo.equipoPadreNombre}
          </EnlaceEquipo>
        </p>
      ) : (
        <Nota>Va suelto: no está montado dentro de ninguna máquina.</Nota>
      )}

      {puedeEditar && !dadoDeBaja && abierto === null && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="bg-card max-sm:h-11"
            onClick={() => setAbierto('montar')}
          >
            {equipo.equipoPadreId ? 'Trasladar a otra máquina' : 'Montar en una máquina'}
          </Button>
          {equipo.equipoPadreId && (
            <Button
              variant="outline"
              className="bg-card max-sm:h-11"
              onClick={() => setAbierto('desmontar')}
            >
              Desmontar
            </Button>
          )}
        </div>
      )}

      {abierto === 'montar' && (
        <Recuadro>
          <CampoEquipo
            etiqueta={
              equipo.equipoPadreId ? '¿A qué máquina lo pasás?' : '¿En qué máquina va montado?'
            }
            onCambio={setElegido}
          />
          <CampoMotivo
            etiqueta="Motivo (opcional)"
            ejemplo="Se cambió por la de repuesto"
            valor={motivo}
            onCambio={setMotivo}
          />
          <Acciones>
            <Button variant="outline" className="bg-card" onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              className={CON_NOMBRE}
              disabled={!elegido || ocupado}
              onClick={confirmarMontaje}
            >
              {ocupado ? 'Guardando…' : elegido ? `Montar en «${elegido.nombre}»` : 'Elegí la máquina'}
            </Button>
          </Acciones>
        </Recuadro>
      )}

      {abierto === 'desmontar' && (
        <Recuadro>
          <CampoMotivo
            etiqueta="¿Por qué se desmonta? (opcional)"
            ejemplo="Se mandó a rebobinar"
            valor={motivo}
            onCambio={setMotivo}
          />
          <Acciones>
            <Button variant="outline" className="bg-card" onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className={CON_NOMBRE}
              disabled={ocupado}
              onClick={confirmarDesmontaje}
            >
              {ocupado ? 'Guardando…' : `Desmontar de «${equipo.equipoPadreNombre}»`}
            </Button>
          </Acciones>
        </Recuadro>
      )}

      <Collapsible open={verTramos} onOpenChange={setVerTramos}>
        <CollapsibleTrigger
          render={
            <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground max-sm:h-11" />
          }
        >
          <ChevronRight
            className="transition-transform group-aria-expanded/button:rotate-90"
            aria-hidden
          />
          Por dónde pasó
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-1">
          {tramos.isLoading && <Cargando />}
          {tramos.error && <MensajeError error={tramos.error} />}
          {tramos.data && tramos.data.length === 0 && (
            <Nota>Nunca estuvo montado en ninguna máquina.</Nota>
          )}
          {tramos.data && tramos.data.length > 0 && (
            <Lista>
              {tramos.data.map((t) => (
                <Renglon key={t.id}>
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{t.equipoPadreNombre}</strong>
                    <span className="block text-xs text-muted-foreground">
                      {formatearFechaSola(t.desde)} → {t.hasta ? formatearFechaSola(t.hasta) : 'hoy'}
                      {t.motivo ? ` · ${t.motivo}` : ''}
                      {t.registradoPorNombre ? ` · ${t.registradoPorNombre}` : ''}
                    </span>
                  </span>
                </Renglon>
              ))}
            </Lista>
          )}
        </CollapsibleContent>
      </Collapsible>

      {/* ── Componentes ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>Componentes{lista.length > 0 ? ` (${lista.length})` : ''}</TituloSeccion>
        {puedeEditar && !dadoDeBaja && abierto === null && (
          <Button className="max-sm:h-11" onClick={() => setAbierto('agregar')}>
            <Plus aria-hidden />
            Agregar componente
          </Button>
        )}
      </div>

      {abierto === 'agregar' && (
        <Recuadro>
          <CampoEquipo
            etiqueta={`¿Qué equipo va montado en «${equipo.nombre}»?`}
            ayuda="Si ese equipo ya estaba montado en otra máquina, se traslada acá y queda registrado."
            onCambio={setElegido}
          />
          <CampoMotivo
            etiqueta="Motivo (opcional)"
            ejemplo="Instalación"
            valor={motivo}
            onCambio={setMotivo}
          />
          <Acciones>
            <Button variant="outline" className="bg-card" onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              className={CON_NOMBRE}
              disabled={!elegido || ocupado}
              onClick={confirmarComponente}
            >
              {ocupado ? 'Guardando…' : elegido ? `Montar «${elegido.nombre}» acá` : 'Elegí el equipo'}
            </Button>
          </Acciones>
        </Recuadro>
      )}

      {componentes.isLoading && <Cargando />}
      {componentes.error && <MensajeError error={componentes.error} />}
      {componentes.data && lista.length === 0 && abierto !== 'agregar' && (
        <Nota>No tiene otros equipos montados.</Nota>
      )}
      {lista.length > 0 && (
        <Lista>
          {lista.map((c) => (
            <Renglon key={c.id}>
              <span className="min-w-0">
                <EnlaceEquipo onClick={() => onAbrir(c.id)}>{c.nombre}</EnlaceEquipo>
                <span className="block text-xs text-muted-foreground">
                  {c.tipoNombre ?? 'Sin tipo'}
                  {c.montadoDesde ? ` · desde ${formatearFechaSola(c.montadoDesde)}` : ''}
                  {c.cantidadComponentes > 0 ? ` · tiene ${c.cantidadComponentes} adentro` : ''}
                </span>
              </span>
              <EstadoDelEquipo estado={c.estado} />
            </Renglon>
          ))}
        </Lista>
      )}

      {aviso && (
        <Alert variant="error">
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}
    </>
  );
}

/** El botón que lleva el nombre de la máquina: si es largo, pasa de renglón. */
const CON_NOMBRE = 'h-auto min-h-9 py-1.5 whitespace-normal max-sm:h-auto! max-sm:min-h-11';

/** El nombre de otra máquina, que lleva a su ficha. */
function EnlaceEquipo(props: { onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="link"
      className="h-auto p-0 text-left text-sm font-semibold wrap-anywhere whitespace-normal max-sm:min-h-11"
      {...props}
    />
  );
}

function CampoEquipo({
  etiqueta,
  ayuda,
  onCambio,
}: {
  etiqueta: string;
  ayuda?: string;
  onCambio: (equipo: Elegido) => void;
}) {
  return (
    <CampoCompuesto etiqueta={etiqueta} ayuda={ayuda}>
      <ComboEquipo etiqueta={etiqueta} onCambio={onCambio} />
    </CampoCompuesto>
  );
}

function CampoMotivo({
  etiqueta,
  ejemplo,
  valor,
  onCambio,
}: {
  etiqueta: string;
  ejemplo: string;
  valor: string;
  onCambio: (motivo: string) => void;
}) {
  return (
    <Campo etiqueta={etiqueta}>
      {(p) => (
        <Input
          {...p}
          maxLength={300}
          value={valor}
          placeholder={ejemplo}
          onChange={(e) => onCambio(e.target.value)}
        />
      )}
    </Campo>
  );
}
