import { cn } from 'cn';
import {
  Download,
  ImageIcon,
  Plus,
  QrCode,
  Ruler,
  Settings,
  SlidersHorizontal,
  Tags,
  Warehouse,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  obtenerTodosLosMateriales,
  useEliminarMaterial,
  useJubilarMaterial,
  useMateriales,
} from '@/api/materiales';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { MenuDesplegable } from '@/componentes/MenuDesplegable';
import { AccionesFila } from '@/componentes/AccionesFila';
import { CategoriasMaterial } from '@/componentes/CategoriasMaterial';
import { UnidadesMedida } from '@/componentes/UnidadesMedida';
import { FiltrosMateriales, contarFiltros } from '@/componentes/FiltrosMateriales';
import type { FiltrosMateriales as Filtros } from '@/api/materiales';
import { FormularioMaterial } from '@/componentes/FormularioMaterial';
import { EtiquetasQrMateriales } from '@/componentes/EtiquetasQrMateriales';
import { EstanteriasMaterial } from '@/componentes/EstanteriasMaterial';
import { Modal } from '@/componentes/Modal';
import { CabeceraPagina, CampoBuscar, Paginacion } from '@/componentes/Pagina';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { descargarCsv, generarCsv, sufijoFechaArchivo } from '@/lib/csv';
import { exportarPdf } from '@/lib/pdf';
import { armarTabla, type ColumnaReporte } from '@/lib/columnasReporte';
import { ElegirColumnas, type FormatoExportacion } from '@/componentes/ElegirColumnas';
import { formatearNumero } from '@/lib/formato';
import type { Material } from '@/tipos/material';
import { tieneMouse } from '@/lib/dispositivo';
import {
  estadoParaVolver,
  useBusquedaDemorada,
  useListaEnUrl,
  type EsquemaFiltros,
} from '@/lib/listaEnUrl';
import { confirmar } from '@/lib/confirmar';

const LIMITE = 20;

/** Los filtros que van en la dirección, y de qué tipo es cada uno. */
const ESQUEMA: EsquemaFiltros<Filtros> = {
  buscar: 'texto',
  categoriaId: 'texto',
  unidadId: 'texto',
  stockMin: 'numero',
  stockMax: 'numero',
  bajoStock: 'si',
  sinUnidad: 'si',
  mostrar: 'texto',
  sinQr: 'si',
  estanteriaId: 'texto',
  sinUbicacion: 'si',
  ordenarPor: 'texto',
  direccion: 'texto',
};

/** Lo que puede llevar la planilla de materiales; cada uno elige qué. */
const COLUMNAS_EXPORTAR: ColumnaReporte<Material>[] = [
  { clave: 'material', titulo: 'Material', valor: (m) => m.nombre },
  { clave: 'categoria', titulo: 'Categoría', valor: (m) => m.categoriaNombre ?? '' },
  { clave: 'unidad', titulo: 'Unidad', valor: (m) => m.unidad },
  { clave: 'stock', titulo: 'Stock actual', valor: (m) => formatearNumero(m.stockActual) },
  { clave: 'minimo', titulo: 'Stock mínimo', valor: (m) => formatearNumero(m.stockMinimo) },
  { clave: 'bajoStock', titulo: 'Bajo stock', valor: (m) => (m.bajoStock ? 'SÍ' : 'NO') },
  {
    clave: 'ubicacion',
    titulo: 'Ubicación',
    valor: (m) =>
      m.estanteriaNombre ? `${m.estanteriaNombre}${m.fila !== null ? ` · fila ${m.fila}` : ''}` : '',
    porDefecto: false,
  },
  { clave: 'notas', titulo: 'Notas', valor: (m) => m.notas ?? '' },
];

export function MaterialesPage() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const eliminar = useEliminarMaterial();
  const jubilar = useJubilarMaterial();

  // Los filtros, la búsqueda y la página viven en la dirección: entrar a un
  // material y volver deja la lista como estaba («Electricidad», página 4).
  const { filtros: filtrosConBusqueda, pagina, cambiarFiltros, reemplazarFiltros, irAPagina } =
    useListaEnUrl<Filtros>(ESQUEMA);
  const { buscar: busquedaDebounced = '', ...filtros } = filtrosConBusqueda;
  const [buscar, setBuscar] = useBusquedaDemorada(busquedaDebounced, (b) =>
    cambiarFiltros({ buscar: b }),
  );
  // Si se vuelve con filtros puestos, el panel aparece abierto: que se vea qué filtra.
  const [panelFiltros, setPanelFiltros] = useState(() => contarFiltros(filtros) > 0);
  /** Abre la ficha recordando la lista como está, para que «← Volver» la deje igual. */
  const abrir = (id: string) =>
    navegar(`/materiales/${id}`, { state: estadoParaVolver(ubicacion) });

  const { data, isLoading, error, isFetching } = useMateriales(pagina, LIMITE, filtrosConBusqueda);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Material | null>(null);
  const [modalCategorias, setModalCategorias] = useState(false);
  const [etiquetas, setEtiquetas] = useState(false);
  const [modalEstanterias, setModalEstanterias] = useState(false);
  const [modalUnidades, setModalUnidades] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [errorExport, setErrorExport] = useState<string | null>(null);
  const [eligiendoColumnas, setEligiendoColumnas] = useState(false);

  const puestos = contarFiltros(filtros);
  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  const exportar = async (formato: FormatoExportacion, elegidas: string[]) => {
    setErrorExport(null);
    setExportando(true);
    try {
      const todos = await obtenerTodosLosMateriales();
      const { encabezados, filas } = armarTabla(COLUMNAS_EXPORTAR, todos, elegidas);

      if (formato === 'csv') {
        descargarCsv(`materiales_stock_${sufijoFechaArchivo()}.csv`, generarCsv(encabezados, filas));
      } else {
        const bajos = todos.filter((m) => m.bajoStock).length;
        await exportarPdf({
          titulo: 'Materiales en stock',
          subtitulo: `${todos.length} material(es)`,
          encabezados,
          filas,
          nombreArchivo: `materiales_stock_${sufijoFechaArchivo()}.pdf`,
          // Con pocas columnas entra parada, que se lee mejor.
          orientacion: encabezados.length > 4 ? 'landscape' : 'portrait',
          resaltarFilas: todos.map((m) => m.bajoStock),
          leyenda: bajos > 0 ? `${bajos} bajo stock (resaltados)` : 'Todo OK',
        });
      }
      setEligiendoColumnas(false);
    } catch (e) {
      setErrorExport(e instanceof Error ? e.message : 'No se pudo exportar.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <>
      {/* Lo que se usa poco va en menús: eran siete botones y el que
          importa, «Nuevo material», se perdía entre los demás. */}
      <CabeceraPagina
        titulo="Materiales"
        detalle={
          <>
            {data ? `${formatearNumero(data.total)} materiales` : 'El pañol'}
            {' · '}stock, ubicación y lo que hay que reponer
          </>
        }
      >
        <Button variant="outline" className="bg-card" onClick={() => setEligiendoColumnas(true)}>
          <Download aria-hidden />
          Exportar
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setEtiquetas(true)}>
          <QrCode aria-hidden />
          Etiquetas QR
        </Button>
        <MenuDesplegable
          texto="Configurar"
          Icono={Settings}
          opciones={[
            { texto: 'Categorías', Icono: Tags, onElegir: () => setModalCategorias(true) },
            { texto: 'Unidades', Icono: Ruler, onElegir: () => setModalUnidades(true) },
            { texto: 'Estanterías', Icono: Warehouse, onElegir: () => setModalEstanterias(true) },
          ]}
        />
        <Button onClick={() => setModalAbierto(true)}>
          <Plus aria-hidden />
          Nuevo material
        </Button>
      </CabeceraPagina>

      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBuscar
          className="min-w-0 flex-[1_1_12rem]"
          valor={buscar}
          onCambio={setBuscar}
          placeholder="Buscar material por nombre…"
          buscando={isFetching}
          // Solo con mouse: en el celular abriría el teclado apenas se entra.
          enfocar={tieneMouse()}
        />
        <Button
          variant={puestos > 0 ? 'default' : 'outline'}
          className={cn('max-sm:h-11', puestos === 0 && 'bg-card')}
          aria-expanded={panelFiltros}
          onClick={() => setPanelFiltros((v) => !v)}
        >
          <SlidersHorizontal aria-hidden />
          Filtros{puestos > 0 ? ` (${puestos})` : ''}
        </Button>
      </div>

      {panelFiltros && (
        <FiltrosMateriales
          filtros={filtros}
          // Vuelve a la página 1: con el filtro nuevo, la de antes puede no
          // existir y la tabla saldría vacía.
          onCambio={(f) => reemplazarFiltros({ ...f, buscar: busquedaDebounced })}
        />
      )}

      {errorExport && <MensajeError error={new Error(errorExport)} />}

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}

      {data && data.datos.length > 0 && (
        <TablaTarjetas
          columnas={[
            'Material',
            'Categoría',
            'Unidad',
            'Stock actual',
            'Stock mínimo',
            'Estado',
            '',
          ]}
        >
          {data.datos.map((m) => (
            <Fila key={m.id} className="group/fila" onClick={() => abrir(m.id)}>
              <CeldaTitulo>
                <div className="flex items-center gap-3">
                  {m.fotoUrl ? (
                    <img
                      src={m.fotoUrl}
                      alt=""
                      className="size-9.5 flex-none rounded-md border bg-muted/50 object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span
                      className="grid size-9.5 flex-none place-items-center rounded-md border bg-muted/50 text-(--borde-fuerte)"
                      aria-hidden
                    >
                      <ImageIcon className="size-4.5" />
                    </span>
                  )}
                  {/* Solo el nombre es el enlace: así se lee «Cable 2,5 mm» y no
                      también dónde está guardado. */}
                  <span className="flex min-w-0 flex-col">
                    <Link
                      data-slot="nombre-material"
                      to={`/materiales/${m.id}`}
                      state={estadoParaVolver(ubicacion)}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-sm outline-none group-hover/fila:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {m.nombre}
                    </Link>
                    <span className="text-xs font-normal text-muted-foreground">
                      {m.estanteriaNombre
                        ? `Estantería ${m.estanteriaNombre}${m.fila ? ` · fila ${m.fila}` : ''}`
                        : 'Sin ubicar'}
                    </span>
                  </span>
                </div>
              </CeldaTitulo>
              <Celda etiqueta="Categoría">{m.categoriaNombre ?? '—'}</Celda>
              <Celda etiqueta="Unidad">{m.unidad || '—'}</Celda>
              <Celda etiqueta="Stock actual" className="font-semibold tabular-nums">
                {formatearNumero(m.stockActual)}
              </Celda>
              <Celda etiqueta="Stock mínimo" className="tabular-nums">
                {formatearNumero(m.stockMinimo)}
              </Celda>
              <Celda etiqueta="Estado">
                {/* Jubilado primero: si esta fuera de circulacion, que le
                    falte stock es lo de menos. */}
                {!m.activo ? (
                  <Badge variant="outline">Fuera de circulación</Badge>
                ) : m.bajoStock ? (
                  <Badge variant="peligro">Bajo stock</Badge>
                ) : (
                  <Badge variant="exito">OK</Badge>
                )}
              </Celda>
              {/* stopPropagation: los botones no deben navegar al detalle. */}
              <CeldaAcciones menu onClick={(e) => e.stopPropagation()}>
                <AccionesFila
                  menuEnTarjeta
                  descripcion={m.nombre}
                  jubilado={!m.activo}
                  onVer={() => abrir(m.id)}
                  onEditar={() => setEditando(m)}
                  onJubilar={async () => {
                    // Lo que hay que hacer con casi todo lo que ya se usó:
                    // sale de las listas y el historial queda.
                    const seguir = await confirmar(
                      m.activo
                        ? {
                            titulo: `¿Sacar "${m.nombre}" de circulación?`,
                            detalle:
                              'Deja de aparecer al cargar movimientos y órdenes, pero se conserva todo lo registrado.',
                            aceptar: 'Sacar de circulación',
                          }
                        : {
                            titulo: `¿Devolver "${m.nombre}" a circulación?`,
                            aceptar: 'Devolver',
                          },
                    );
                    if (seguir) jubilar.mutate({ id: m.id, activo: !m.activo });
                  }}
                  onEliminar={async () => {
                    if (await confirmar({
                      titulo: `¿Eliminar el material "${m.nombre}"?`,
                      aceptar: 'Eliminar',
                      peligro: true,
                    })) eliminar.mutate(m.id);
                  }}
                />
              </CeldaAcciones>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {busquedaDebounced
            ? `No se encontraron materiales para «${busquedaDebounced}».`
            : 'No hay materiales cargados todavía.'}
        </EstadoVacio>
      )}

      {data && (
        <Paginacion
          pagina={pagina}
          paginas={totalPaginas}
          total={`${data.total} material(es)`}
          onCambiar={irAPagina}
        />
      )}

      <Modal
        titulo={editando ? `Editar ${editando.nombre}` : 'Nuevo material'}
        abierto={modalAbierto || editando !== null}
        onCerrar={() => {
          setModalAbierto(false);
          setEditando(null);
        }}
      >
        {/* key: remonta el formulario al cambiar de material, para que no
            conserve los valores del anterior. */}
        <FormularioMaterial
          key={editando?.id ?? 'nuevo'}
          material={editando ?? undefined}
          onListo={() => {
            setModalAbierto(false);
            setEditando(null);
          }}
        />
      </Modal>

      {etiquetas && <EtiquetasQrMateriales onCerrar={() => setEtiquetas(false)} />}
      {eligiendoColumnas && (
        <ElegirColumnas
          titulo="Exportar materiales"
          reporte="materiales"
          columnas={COLUMNAS_EXPORTAR}
          muestra={data?.datos ?? []}
          totalFilas={data?.total}
          exportando={exportando}
          onExportar={(formato, elegidas) => void exportar(formato, elegidas)}
          onCerrar={() => setEligiendoColumnas(false)}
        />
      )}

      <EstanteriasMaterial
        abierto={modalEstanterias}
        onCerrar={() => setModalEstanterias(false)}
      />

      <CategoriasMaterial
        abierto={modalCategorias}
        onCerrar={() => setModalCategorias(false)}
      />

      <UnidadesMedida abierto={modalUnidades} onCerrar={() => setModalUnidades(false)} />
    </>
  );
}
