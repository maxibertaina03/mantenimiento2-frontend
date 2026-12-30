import { cn } from 'cn';
import {
  Eye,
  History,
  KeyRound,
  Monitor,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useActualizarCredencial,
  useCredenciales,
  useEliminarCredencial,
  useTiposCredencial,
  type Credencial,
  type EstadoRotacion,
  type FiltrosCredenciales,
} from '@/api/credenciales';
import { HistorialCredencial, RotarCredencial, VerSecreto } from '@/componentes/AccionesCredencial';
import { Campo, CampoCompuesto, Casilla } from '@/componentes/Campos';
import { ComboEquipoIt } from '@/componentes/ComboEquipoIt';
import { Correo, Dato, Datos, TextoOEnlace } from '@/componentes/Datos';
import { FormularioCredencial } from '@/componentes/FormularioCredencial';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { MenuDesplegable } from '@/componentes/MenuDesplegable';
import { BarraFiltros, CabeceraPagina, CampoBuscar, Paginacion } from '@/componentes/Pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardFooter } from '@/componentes/ui/card';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { P, usePuede } from '@/lib/permisos';
import { confirmar } from '@/lib/confirmar';

const LIMITE = 20;

/** Cómo se ve el estado de rotación. */
const ROTACION = {
  'sin-rotacion': { texto: 'sin vencimiento', variante: 'outline' },
  'al-dia': { texto: 'al día', variante: 'exito' },
  'por-vencer': { texto: 'por vencer', variante: 'alerta' },
  vencida: { texto: 'vencida', variante: 'peligro' },
} as const satisfies Record<EstadoRotacion, { texto: string; variante: string }>;

const fechaCorta = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-AR', { dateStyle: 'short' }) : '—';

/**
 * El baúl de credenciales.
 *
 * La contraseña no está en esta pantalla. El servidor no la manda en el
 * listado: para verla hay que pedirla, y ese pedido queda registrado. Lo que se
 * ve de cada una es lo que hace falta para encontrarla y usarla: el usuario,
 * dónde se usa, de qué equipo es, las notas y cuándo hay que cambiarla.
 */
export function CredencialesPage() {
  const puede = usePuede();
  const puedeEditar = puede(P.CREDENCIALES_EDITAR);
  const [buscar, setBuscar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [tipoId, setTipoId] = useState('');
  const [rotacion, setRotacion] = useState<FiltrosCredenciales['rotacion']>('');
  const [equipoIt, setEquipoIt] = useState<{
    id: string;
    nombre: string;
  } | null>(null);
  const [verInactivas, setVerInactivas] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(buscar);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [buscar]);

  const filtros: FiltrosCredenciales = {
    buscar: busqueda,
    tipoId: tipoId || undefined,
    rotacion,
    equipoItId: equipoIt?.id,
    mostrar: verInactivas ? 'todas' : 'activas',
  };
  const { data, isLoading, error, isFetching } = useCredenciales(pagina, LIMITE, filtros);
  const { data: tipos } = useTiposCredencial();

  const actualizar = useActualizarCredencial();
  const eliminar = useEliminarCredencial();

  // El formulario: `null` cerrado, `'nueva'` para cargar una, o la que se edita.
  const [formulario, setFormulario] = useState<Credencial | 'nueva' | null>(null);
  const [viendo, setViendo] = useState<Credencial | null>(null);
  const [rotando, setRotando] = useState<Credencial | null>(null);
  const [historial, setHistorial] = useState<Credencial | null>(null);

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  const abrirNueva = () => setFormulario('nueva');
  const abrirEdicion = (c: Credencial) => setFormulario(c);

  const borrar = async (c: Credencial) => {
    const seguir = await confirmar({
      titulo: `¿Borrar "${c.nombre}" y todo su historial?`,
      detalle:
        'Si solo dejaste de usarla, conviene desactivarla: así se conserva el registro de quién vio qué.',
      aceptar: 'Borrar',
      peligro: true,
    });
    if (!seguir) return;
    await eliminar.mutateAsync(c.id);
  };

  const filtrosPuestos = [tipoId, rotacion, equipoIt, verInactivas].filter(Boolean).length;

  return (
    <>
      <CabeceraPagina
        titulo="Contraseñas"
        detalle="Se guardan cifradas. Para ver una hay que pedirla, y queda registrado quién la vio."
      >
        {puedeEditar && (
          <Button onClick={abrirNueva}>
            <Plus aria-hidden />
            Nueva credencial
          </Button>
        )}
      </CabeceraPagina>

      <BarraFiltros
        activos={filtrosPuestos}
        buscador={
          <CampoBuscar
            valor={buscar}
            onCambio={setBuscar}
            placeholder="Buscar por nombre, usuario o notas…"
            buscando={isFetching}
          />
        }
      >
        <Campo etiqueta="Tipo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={tipoId}
              onChange={(e) => {
                setTipoId(e.target.value);
                setPagina(1);
              }}
            >
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {(tipos ?? []).map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>

        <Campo etiqueta="Rotación">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={rotacion}
              onChange={(e) => {
                setRotacion(e.target.value as FiltrosCredenciales['rotacion']);
                setPagina(1);
              }}
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              <NativeSelectOption value="pendiente">Hay que cambiarlas</NativeSelectOption>
              <NativeSelectOption value="vencida">Vencidas</NativeSelectOption>
              <NativeSelectOption value="por-vencer">Vencen esta semana</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>

        <CampoCompuesto etiqueta="Equipo de informática">
          <ComboEquipoIt
            etiqueta="Equipo de informática"
            onCambio={(e) => {
              setEquipoIt(e);
              setPagina(1);
            }}
          />
        </CampoCompuesto>

        <Casilla
          etiqueta="Mostrar también las desactivadas"
          marcada={verInactivas}
          onCambio={(marcada) => {
            setVerInactivas(marcada);
            setPagina(1);
          }}
        />
      </BarraFiltros>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}
      {actualizar.error && !formulario && <MensajeError error={actualizar.error} />}

      {data && data.datos.length > 0 && (
        <ul
          data-slot="credenciales"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,27rem),1fr))] gap-4 max-sm:gap-3"
        >
          {data.datos.map((c) => (
            <li key={c.id} data-slot="credencial" className="flex">
              <TarjetaCredencial
                credencial={c}
                puedeEditar={puedeEditar}
                onVer={() => setViendo(c)}
                onCambiar={() => setRotando(c)}
                onHistorial={() => setHistorial(c)}
                onEditar={() => abrirEdicion(c)}
                onActivar={() => actualizar.mutate({ id: c.id, activo: !c.activo })}
                onEliminar={() => void borrar(c)}
              />
            </li>
          ))}
        </ul>
      )}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {busqueda || tipoId || rotacion || equipoIt
            ? 'Ninguna credencial cumple con ese filtro.'
            : 'Todavía no hay ninguna credencial guardada.'}
        </EstadoVacio>
      )}

      {data && (
        <Paginacion
          pagina={pagina}
          paginas={totalPaginas}
          total={`${data.total} credenciales`}
          onCambiar={setPagina}
        />
      )}

      {formulario && (
        <FormularioCredencial
          editando={formulario === 'nueva' ? null : formulario}
          onCerrar={() => setFormulario(null)}
        />
      )}

      {viendo && <VerSecreto credencial={viendo} onCerrar={() => setViendo(null)} />}
      {rotando && <RotarCredencial credencial={rotando} onCerrar={() => setRotando(null)} />}
      {historial && (
        <HistorialCredencial credencial={historial} onCerrar={() => setHistorial(null)} />
      )}
    </>
  );
}

/**
 * Una credencial: qué es, el usuario, dónde se usa, de qué equipo y las notas a
 * la vista. Las acciones de todos los días a mano, y el resto en «Más».
 */
function TarjetaCredencial({
  credencial: c,
  puedeEditar,
  onVer,
  onCambiar,
  onHistorial,
  onEditar,
  onActivar,
  onEliminar,
}: {
  credencial: Credencial;
  puedeEditar: boolean;
  onVer: () => void;
  onCambiar: () => void;
  onHistorial: () => void;
  onEditar: () => void;
  onActivar: () => void;
  onEliminar: () => void;
}) {
  const estado = ROTACION[c.estadoRotacion];
  return (
    <Card size="sm" className={cn('w-full', !c.activo && 'opacity-65')}>
      <CardContent className="flex-row items-start">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <KeyRound className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <strong className="text-base">{c.nombre}</strong>
          <span className="mt-1 flex flex-wrap gap-1.5">
            {c.tipoNombre && <Badge variant="outline">{c.tipoNombre}</Badge>}
            {!c.activo && <Badge variant="peligro">desactivada</Badge>}
          </span>
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1 text-right">
          <Badge variant={estado.variante}>{estado.texto}</Badge>
          {c.proximaRotacion && (
            <span className="text-xs text-muted-foreground">
              cambiarla el {fechaCorta(c.proximaRotacion)}
            </span>
          )}
        </span>
      </CardContent>

      <CardContent>
        <Datos enColumna>
          <Dato etiqueta="Usuario">
            <Correo valor={c.usuario ?? '—'} />
          </Dato>
          <Dato etiqueta="Dónde se usa">{c.url ? <TextoOEnlace valor={c.url} /> : '—'}</Dato>
          <Dato etiqueta="Equipo">
            {c.equipoItNombre && (
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {c.equipoItNombre}
              </span>
            )}
          </Dato>
        </Datos>
        {c.notas && (
          <p
            data-slot="notas"
            className="flex gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm whitespace-pre-line wrap-anywhere"
          >
            <StickyNote className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0">{c.notas}</span>
          </p>
        )}
      </CardContent>

      <CardFooter className="mt-auto gap-2 max-sm:*:h-11 max-sm:*:flex-1">
        <Button onClick={onVer}>
          <Eye aria-hidden />
          Ver
        </Button>
        {puedeEditar && (
          <Button variant="outline" className="bg-card" onClick={onCambiar}>
            <KeyRound aria-hidden />
            Cambiar
          </Button>
        )}
        <MenuDesplegable
          texto="Más"
          Icono={MoreHorizontal}
          opciones={[
            { texto: 'Historial', Icono: History, onElegir: onHistorial },
            ...(puedeEditar
              ? [
                  { texto: 'Editar', Icono: Pencil, onElegir: onEditar },
                  {
                    texto: c.activo ? 'Desactivar' : 'Activar',
                    Icono: Power,
                    onElegir: onActivar,
                  },
                  { texto: 'Eliminar', Icono: Trash2, onElegir: onEliminar },
                ]
              : []),
          ]}
        />
      </CardFooter>
    </Card>
  );
}
