import { Images, List, Plus, QrCode, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useEliminarEquipo, useEquipos, useResumenEquipos } from '@/api/equipos';
import { AccionesFila } from '@/componentes/AccionesFila';
import { Casilla } from '@/componentes/Campos';
import { EstadoDelEquipo } from '@/componentes/equipos/Insignias';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import {
  BarraFiltros,
  CabeceraPagina,
  CampoBuscar,
  Paginacion,
  Resumen,
} from '@/componentes/Pagina';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Button } from '@/componentes/ui/button';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { ToggleGroup, ToggleGroupItem } from '@/componentes/ui/toggle-group';
import { FormularioEquipo } from '@/componentes/FormularioEquipo';
import { ImportarEquiposPlanta } from '@/componentes/ImportarEquiposPlanta';
import { CatalogosEquipo } from '@/componentes/CatalogosEquipo';
import { EtiquetasQr } from '@/componentes/EtiquetasQr';
import { CargarFotosPlanta } from '@/componentes/CargarFotosPlanta';
import { ESTADOS_EQUIPO, ETIQUETA_ESTADO_EQUIPO } from '@/tipos/equipo';
import type { Equipo, EstadoEquipo, FiltrosEquipos } from '@/tipos/equipo';
import { ETIQUETA_CLASIFICACION_PLURAL, type ClasificacionEquipo } from '@/tipos/ordenCompra';
import {
  estadoParaVolver,
  useBusquedaDemorada,
  useListaEnUrl,
  type EsquemaFiltros,
} from '@/lib/listaEnUrl';
import { confirmar } from '@/lib/confirmar';

const LIMITE = 20;

/** Los filtros que van en la dirección. «Hoy» enlaza con `?estado=EN_REPARACION`. */
const ESQUEMA: EsquemaFiltros<FiltrosEquipos> = {
  buscar: 'texto',
  ubicacionId: 'texto',
  tipoId: 'texto',
  marcaId: 'texto',
  modeloId: 'texto',
  estado: 'texto',
  clasificacion: 'texto',
  garantiaVencida: 'si',
  sinQr: 'si',
  ordenarPor: 'texto',
  direccion: 'texto',
};

/** Cuántos filtros achican el listado. El orden no cuenta: no saca filas. */
function contarFiltros(f: FiltrosEquipos): number {
  return [f.ubicacionId, f.tipoId, f.estado, f.garantiaVencida || undefined].filter(
    (v) => v !== undefined && v !== '',
  ).length;
}

export function EquiposPage() {
  // Los filtros, la búsqueda y la página viven en la dirección: entrar a una
  // ficha y volver deja la lista como estaba.
  const { filtros: filtrosConBusqueda, pagina, cambiarFiltros, reemplazarFiltros, irAPagina } =
    useListaEnUrl<FiltrosEquipos>(ESQUEMA);
  const { buscar: busquedaDebounced = '', ...filtros } = filtrosConBusqueda;
  const [buscar, setBuscar] = useBusquedaDemorada(busquedaDebounced, (b) =>
    cambiarFiltros({ buscar: b }),
  );
  const [editando, setEditando] = useState<Equipo | null>(null);
  const [creando, setCreando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [catalogos, setCatalogos] = useState(false);
  const [etiquetas, setEtiquetas] = useState(false);
  const [fotos, setFotos] = useState(false);

  const navegar = useNavigate();
  const ubicacion = useLocation();
  // Las etiquetas QR ya impresas y pegadas en las máquinas llevan a
  // /equipos?equipo=<id>. La ficha ahora es una página propia: esa dirección
  // tiene que seguir sirviendo, así que lleva a /equipos/<id>.
  const [parametros] = useSearchParams();
  const idPedido = parametros.get('equipo') ?? '';

  const { data, isLoading, error, isFetching } = useEquipos(pagina, LIMITE, {
    ...filtros,
    buscar: busquedaDebounced,
  });
  // Con el filtro puesto: de este resumen salen las opciones que ofrecen los
  // desplegables, y tienen que ser las que existen DENTRO de lo ya filtrado.
  const { data: resumen } = useResumenEquipos(true, {
    clasificacion: filtros.clasificacion,
    estado: filtros.estado,
    buscar: busquedaDebounced,
  });
  const eliminar = useEliminarEquipo();

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;
  const puestos = contarFiltros(filtros);

  // Con el filtro nuevo vuelve a la página 1: la de antes puede ya no existir.
  const cambiarFiltro = (parcial: Partial<FiltrosEquipos>) => cambiarFiltros(parcial);

  const borrar = async (e: Equipo) => {
    const seguir = await confirmar({
      titulo: `¿Eliminar "${e.nombre}"?`,
      detalle:
        'Si el equipo dejó de usarse, lo correcto es darlo de baja: conserva el historial. ' +
        'Eliminar es para las cargas equivocadas.',
      aceptar: 'Eliminar',
      peligro: true,
    });
    if (!seguir) return;
    await eliminar.mutateAsync(e.id);
  };

  // `desde=qr`: en el celular, la página abre en el modo de botones grandes.
  if (idPedido) return <Navigate to={`/equipos/${idPedido}?desde=qr`} replace />;

  return (
    <>
      <CabeceraPagina
        titulo="Equipos y herramientas"
        detalle="Las máquinas e instalaciones de la planta y las herramientas con ficha propia: sus fotos, su historial y sus planes de mantenimiento."
      >
        <Button variant="outline" className="bg-card" onClick={() => setFotos(true)}>
          <Images aria-hidden />
          Cargar fotos
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setEtiquetas(true)}>
          <QrCode aria-hidden />
          Etiquetas QR
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setCatalogos(true)}>
          <List aria-hidden />
          Listas
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setImportando(true)}>
          <Upload aria-hidden />
          Importar carpeta
        </Button>
        <Button onClick={() => setCreando(true)}>
          <Plus aria-hidden />
          Nuevo equipo
        </Button>
      </CabeceraPagina>

      {/* Las tarjetas dicen lo que en este modulo se puede accionar. Copiar las
          de informatica tal cual daria "326 equipos, 326 Operativo", que ocupa
          lugar sin decir nada: aca los 326 estan en el mismo estado. Lo que si
          hay para hacer es cargar los planes de mantenimiento. */}
      {resumen && (resumen.total ?? 0) > 0 && (
        <div className="mb-5">
          <Resumen
            datos={[
              {
                numero: resumen.total,
                // La etiqueta sigue a lo elegido: estando en Herramientas, decir
                // "18 equipos" es contradecir lo que la persona acaba de elegir.
                texto: filtros.clasificacion
                  ? ETIQUETA_CLASIFICACION_PLURAL[filtros.clasificacion].toLowerCase()
                  : 'en total',
              },
              // `?? {}`: una pantalla no puede romperse porque una parte del
              // resumen no vino. Antes reventaba entera y no se veia ni la tabla.
              ...Object.entries(resumen.porEstado ?? {})
                .filter(([, cantidad]) => cantidad > 0)
                .map(([estado, cantidad]) => ({
                  numero: cantidad,
                  texto: ETIQUETA_ESTADO_EQUIPO[estado as EstadoEquipo] ?? estado,
                })),
              ...((resumen.sinPlan ?? 0) > 0
                ? [{ numero: resumen.sinPlan, texto: 'sin plan de mantenimiento' }]
                : []),
            ]}
          />
        </div>
      )}

      {/* Maquinas y herramientas son dos cosas distintas y se buscan por
          separado. Van a la vista y no como un desplegable mas: es un clic, y
          de entrada se ve cuantas hay de cada una. */}
      <ToggleGroup
        aria-label="Qué mostrar"
        variant="outline"
        className="mb-3 max-w-full flex-wrap"
        value={[filtros.clasificacion ?? 'todos']}
        onValueChange={([elegida]) => {
          // Tocar la que ya está puesta no la saca: siempre hay una elegida.
          if (!elegida) return;
          cambiarFiltro({
            clasificacion: elegida === 'todos' ? undefined : (elegida as ClasificacionEquipo),
            tipoId: undefined,
            ubicacionId: undefined,
          });
        }}
      >
        {([undefined, 'EQUIPO', 'HERRAMIENTA'] as const).map((c) => (
          <ToggleGroupItem
            key={c ?? 'todos'}
            value={c ?? 'todos'}
            className="bg-card px-3.5 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground max-sm:h-11 max-sm:px-3"
          >
            {c === undefined ? 'Todos' : ETIQUETA_CLASIFICACION_PLURAL[c]}{' '}
            <span className="text-xs tabular-nums opacity-75">
              {c === undefined
                ? Object.values(resumen?.porClasificacion ?? {}).reduce((a, b) => a + b, 0)
                : (resumen?.porClasificacion?.[c] ?? 0)}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <BarraFiltros
        activos={puestos}
        buscador={
          <CampoBuscar
            valor={buscar}
            onCambio={setBuscar}
            buscando={isFetching}
            placeholder="Buscar por nombre o código…"
          />
        }
      >
        <NativeSelect
          className="w-full"
          value={filtros.tipoId ?? ''}
          onChange={(e) => cambiarFiltro({ tipoId: e.target.value || undefined })}
          aria-label="Filtrar por tipo"
        >
          <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
          {(resumen?.tipos ?? []).map((t) => (
            <NativeSelectOption key={t.id} value={t.id}>
              {t.nombre} ({t.cantidad})
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={filtros.estado ?? ''}
          onChange={(e) => cambiarFiltro({ estado: (e.target.value || undefined) as EstadoEquipo })}
          aria-label="Filtrar por estado"
        >
          <NativeSelectOption value="">Todos los estados</NativeSelectOption>
          {ESTADOS_EQUIPO.map((e) => (
            <NativeSelectOption key={e} value={e}>
              {ETIQUETA_ESTADO_EQUIPO[e]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={filtros.ubicacionId ?? ''}
          onChange={(e) => cambiarFiltro({ ubicacionId: e.target.value || undefined })}
          aria-label="Filtrar por ubicación"
        >
          <NativeSelectOption value="">Todas las ubicaciones</NativeSelectOption>
          {(resumen?.ubicaciones ?? []).map((u) => (
            <NativeSelectOption key={u.id} value={u.id}>
              {u.nombre} ({u.cantidad})
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={filtros.ordenarPor ?? 'nombre'}
          onChange={(e) => 
            cambiarFiltro({ ordenarPor: e.target.value as FiltrosEquipos['ordenarPor'] })
          }
          aria-label="Ordenar por"
        >
          <NativeSelectOption value="nombre">Ordenar por nombre</NativeSelectOption>
          <NativeSelectOption value="codigo">Ordenar por código</NativeSelectOption>
          <NativeSelectOption value="ubicacion">Ordenar por ubicación</NativeSelectOption>
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={filtros.direccion ?? 'asc'}
          onChange={(e) => cambiarFiltro({ direccion: e.target.value as 'asc' | 'desc' })}
          aria-label="Orden"
        >
          <NativeSelectOption value="asc">Ascendente</NativeSelectOption>
          <NativeSelectOption value="desc">Descendente</NativeSelectOption>
        </NativeSelect>
        <div className="col-span-full flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Casilla
            etiqueta="Solo los que ya no están en garantía"
            marcada={filtros.garantiaVencida ?? false}
            onCambio={(garantiaVencida) => cambiarFiltro({ garantiaVencida })}
          />
          {puestos > 0 && (
            <Button
              variant="outline"
              className="bg-card max-sm:h-11 max-sm:w-full"
              onClick={() => reemplazarFiltros({ buscar: busquedaDebounced || undefined })}
            >
              <X aria-hidden />
              Limpiar filtros ({puestos})
            </Button>
          )}
        </div>
      </BarraFiltros>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {puestos > 0 || busquedaDebounced
            ? 'Ningún equipo coincide con la búsqueda.'
            : 'Todavía no hay equipos cargados.'}
        </EstadoVacio>
      )}

      {data && data.datos.length > 0 && (
        <TablaTarjetas
          columnas={['Equipo', 'Tipo', 'Marca y modelo', 'Ubicación', 'Estado', '']}
        >
          {data.datos.map((e) => (
            <Fila
              key={e.id}
              onClick={() => navegar(`/equipos/${e.id}`, { state: estadoParaVolver(ubicacion) })}
            >
              <CeldaTitulo>
                {/* Con enlace, y no solo el clic en la fila: así también se
                    entra con el teclado. */}
                <Link
                  data-slot="enlace"
                  to={`/equipos/${e.id}`}
                  state={estadoParaVolver(ubicacion)}
                  onClick={(ev) => ev.stopPropagation()}
                  className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {e.nombre}
                </Link>
                {e.codigoInterno && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {e.codigoInterno}
                  </span>
                )}
                {e.equipoPadreNombre && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    en {e.equipoPadreNombre}
                  </span>
                )}
              </CeldaTitulo>
              <Celda etiqueta="Tipo">{e.tipoNombre ?? '—'}</Celda>
              <Celda etiqueta="Marca y modelo">
                {e.marcaNombre ? (
                  <>
                    <strong className="font-medium">{e.marcaNombre}</strong> {e.modeloNombre ?? ''}
                  </>
                ) : (
                  '—'
                )}
              </Celda>
              <Celda etiqueta="Ubicación">{e.ubicacionNombre ?? '—'}</Celda>
              <Celda etiqueta="Estado">
                <EstadoDelEquipo estado={e.estado} />
              </Celda>
              <CeldaAcciones menu onClick={(ev) => ev.stopPropagation()}>
                <AccionesFila
                  menuEnTarjeta
                  descripcion={`el equipo ${e.nombre}`}
                  onEditar={() => setEditando(e)}
                  onEliminar={() => borrar(e)}
                />
              </CeldaAcciones>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      {data && (
        <Paginacion
          pagina={pagina}
          paginas={totalPaginas}
          total={`${data.total} equipos`}
          onCambiar={irAPagina}
        />
      )}

      {(creando || editando) && (
        <FormularioEquipo
          equipo={editando ?? undefined}
          alCerrar={() => {
            setCreando(false);
            setEditando(null);
          }}
        />
      )}

      {importando && <ImportarEquiposPlanta onCerrar={() => setImportando(false)} />}
      <CatalogosEquipo abierto={catalogos} onCerrar={() => setCatalogos(false)} />
      {etiquetas && <EtiquetasQr onCerrar={() => setEtiquetas(false)} />}
      {fotos && <CargarFotosPlanta onCerrar={() => setFotos(false)} />}
    </>
  );
}
