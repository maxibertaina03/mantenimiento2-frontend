import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { useMateriales } from '@/api/materiales';
import { ComboProveedor } from '@/componentes/ComboProveedor';
import { obtenerTodosLosMovimientos, useMovimientos } from '@/api/movimientos';
import { useUsuarioActual } from '@/api/usuarios';
import { BadgeMovimiento } from '@/componentes/BadgeMovimiento';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { AccionesFila } from '@/componentes/AccionesFila';
import { Campo, CampoCompuesto } from '@/componentes/Campos';
import { Modal } from '@/componentes/Modal';
import { CambiosMovimiento } from '@/componentes/movimientos/CambiosMovimiento';
import { EditarMovimiento } from '@/componentes/movimientos/EditarMovimiento';
import { BarraFiltros, CabeceraPagina, CampoBuscar, Paginacion } from '@/componentes/Pagina';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { descargarCsv, generarCsv, sufijoFechaArchivo } from '@/lib/csv';
import { exportarPdf } from '@/lib/pdf';
import { armarTabla, posicionDe, type ColumnaReporte } from '@/lib/columnasReporte';
import { ElegirColumnas, type FormatoExportacion } from '@/componentes/ElegirColumnas';
import { formatearFecha, formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import {
  ETIQUETA_MOTIVO,
  type FiltrosMovimientos,
  MOTIVOS_MOVIMIENTO,
  type MotivoMovimiento,
  type Movimiento,
  TIPOS_MOVIMIENTO,
  type TipoMovimiento,
} from '@/tipos/movimiento';

const LIMITE = 20;

/** Lo que puede llevar el historial exportado; cada uno elige qué. */
const COLUMNAS_EXPORTAR: ColumnaReporte<Movimiento>[] = [
  { clave: 'fecha', titulo: 'Fecha', valor: (m) => formatearFecha(m.fecha) },
  { clave: 'material', titulo: 'Material', valor: (m) => m.materialNombre ?? m.materialId },
  { clave: 'tipo', titulo: 'Tipo', valor: (m) => m.tipo },
  { clave: 'motivo', titulo: 'Motivo', valor: (m) => m.motivo },
  { clave: 'cantidad', titulo: 'Cantidad', valor: (m) => formatearNumero(m.cantidad) },
  { clave: 'proveedor', titulo: 'Proveedor', valor: (m) => m.proveedorNombre ?? '' },
  { clave: 'usuario', titulo: 'Usuario', valor: (m) => m.usuarioNombre ?? '' },
  { clave: 'referencia', titulo: 'Referencia', valor: (m) => m.referenciaTrabajo ?? '' },
  { clave: 'notas', titulo: 'Notas', valor: (m) => m.notas ?? '' },
];

export function MovimientosPage() {
  const { data: materiales } = useMateriales(1, 100);
  const { data: usuarioActual } = useUsuarioActual();
  const puede = usePuede();

  // Modales de edición y de auditoría.
  const [editando, setEditando] = useState<Movimiento | null>(null);
  const [viendo, setViendo] = useState<Movimiento | null>(null);

  // Puede corregir quien lo cargó, o quien tenga el permiso de corregir.
  const puedeEditar = (m: Movimiento) =>
    // Cada uno corrige lo que cargó. Quien además tiene el permiso de
    // corregir movimientos puede tocar los de cualquiera: es lo que hace
    // falta para arreglar el dedazo de otro sin pedirle que entre.
    (!!usuarioActual && m.usuarioId === usuarioActual.id) || puede(P.MOVIMIENTOS_EDITAR);

  // Estado de filtros + paginación.
  const [materialId, setMaterialId] = useState('');
  const [tipo, setTipo] = useState<TipoMovimiento | ''>('');
  const [motivo, setMotivo] = useState<MotivoMovimiento | ''>('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [proveedor, setProveedor] = useState<{ id: string; nombre: string } | null>(null);
  const [referencia, setReferencia] = useState('');
  const [pagina, setPagina] = useState(1);
  const [exportando, setExportando] = useState(false);
  const [errorExport, setErrorExport] = useState<string | null>(null);
  const [eligiendoColumnas, setEligiendoColumnas] = useState(false);

  // Construye los filtros para la API (fechaHasta inclusiva hasta fin del día).
  const filtros = (): FiltrosMovimientos => ({
    materialId: materialId || undefined,
    tipo: tipo || undefined,
    motivo: motivo || undefined,
    fechaDesde: fechaDesde || undefined,
    fechaHasta: fechaHasta ? `${fechaHasta}T23:59:59.999` : undefined,
    proveedorId: proveedor?.id,
    referencia: referencia.trim() || undefined,
  });

  const { data, isLoading, error, isFetching } = useMovimientos({ ...filtros(), pagina, limite: LIMITE });

  const enFiltro = <T,>(setter: (v: T) => void) => (v: T) => {
    setPagina(1); // al cambiar un filtro, volvemos a la primera página
    setter(v);
  };

  const limpiar = () => {
    setMaterialId('');
    setTipo('');
    setMotivo('');
    setFechaDesde('');
    setFechaHasta('');
    setProveedor(null);
    setReferencia('');
    setPagina(1);
  };

  /** Cuántos hay puestos, sin contar el buscador. */
  const puestos = [materialId, tipo, motivo, fechaDesde, fechaHasta, proveedor].filter(Boolean).length;

  // Resumen legible de los filtros activos (para el subtítulo del PDF).
  const resumenFiltros = (): string => {
    const partes: string[] = [];
    if (materialId) partes.push(`Material: ${materiales?.datos.find((m) => m.id === materialId)?.nombre ?? materialId}`);
    if (tipo) partes.push(`Tipo: ${tipo}`);
    if (motivo) partes.push(`Motivo: ${motivo}`);
    if (fechaDesde) partes.push(`Desde: ${fechaDesde}`);
    if (fechaHasta) partes.push(`Hasta: ${fechaHasta}`);
    if (proveedor) partes.push(`Proveedor: ${proveedor.nombre}`);
    if (referencia.trim()) partes.push(`Referencia: ${referencia.trim()}`);
    return partes.length ? partes.join(' · ') : 'Sin filtros';
  };

  const exportar = async (formato: FormatoExportacion, elegidas: string[]) => {
    setErrorExport(null);
    setExportando(true);
    try {
      const todos = await obtenerTodosLosMovimientos(filtros());
      const { encabezados, filas, claves } = armarTabla(COLUMNAS_EXPORTAR, todos, elegidas);

      if (formato === 'csv') {
        descargarCsv(`movimientos_${sufijoFechaArchivo()}.csv`, generarCsv(encabezados, filas));
      } else {
        await exportarPdf({
          titulo: 'Historial de movimientos',
          subtitulo: `${todos.length} movimiento(s) · ${resumenFiltros()}`,
          encabezados,
          filas,
          nombreArchivo: `movimientos_${sufijoFechaArchivo()}.pdf`,
          orientacion: encabezados.length > 5 ? 'landscape' : 'portrait',
          // El tipo se pinta donde haya quedado, si se eligió.
          columnaTipo: posicionDe(claves, 'tipo'),
        });
      }
      setEligiendoColumnas(false);
    } catch (e) {
      setErrorExport(e instanceof Error ? e.message : 'No se pudo exportar.');
    } finally {
      setExportando(false);
    }
  };

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  return (
    <>
      <CabeceraPagina
        titulo="Historial de movimientos"
        detalle={
          data &&
          `${formatearNumero(data.total)} movimiento(s)${isFetching ? ' · actualizando…' : ''}`
        }
      >
        <Button onClick={() => setEligiendoColumnas(true)}>
          <Download aria-hidden />
          Exportar
        </Button>
      </CabeceraPagina>

      {errorExport && <MensajeError error={new Error(errorExport)} />}
      {eligiendoColumnas && (
        <ElegirColumnas
          titulo="Exportar movimientos"
          reporte="movimientos"
          columnas={COLUMNAS_EXPORTAR}
          muestra={data?.datos ?? []}
          totalFilas={data?.total}
          orientacion={(n) => (n > 5 ? 'apaisada' : 'vertical')}
          exportando={exportando}
          onExportar={(formato, elegidas) => void exportar(formato, elegidas)}
          onCerrar={() => setEligiendoColumnas(false)}
        />
      )}

      <BarraFiltros
        activos={puestos}
        buscador={
          <CampoBuscar
            valor={referencia}
            onCambio={enFiltro(setReferencia)}
            placeholder="Referencia: OC-2026-0036, OT-2026-0012…"
          />
        }
      >
        <Campo etiqueta="Material">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={materialId}
              onChange={(e) => enFiltro(setMaterialId)(e.target.value)}
            >
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {materiales?.datos.map((m) => (
                <NativeSelectOption key={m.id} value={m.id}>
                  {m.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Tipo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={tipo}
              onChange={(e) => enFiltro(setTipo)(e.target.value as TipoMovimiento | '')}
            >
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {TIPOS_MOVIMIENTO.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {t}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Motivo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={motivo}
              onChange={(e) => enFiltro(setMotivo)(e.target.value as MotivoMovimiento | '')}
            >
              <NativeSelectOption value="">Todos</NativeSelectOption>
              {MOTIVOS_MOVIMIENTO.map((m) => (
                <NativeSelectOption key={m} value={m}>
                  {m}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Desde">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={fechaDesde}
              onChange={(e) => enFiltro(setFechaDesde)(e.target.value)}
            />
          )}
        </Campo>
        <Campo etiqueta="Hasta">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={fechaHasta}
              onChange={(e) => enFiltro(setFechaHasta)(e.target.value)}
            />
          )}
        </Campo>
        <CampoCompuesto etiqueta="Proveedor">
          <ComboProveedor
            key={proveedor?.id ?? 'ninguno'}
            etiqueta="Proveedor"
            inicial={proveedor}
            onCambio={(p) => enFiltro(setProveedor)(p ? { id: p.id, nombre: p.nombre } : null)}
          />
        </CampoCompuesto>
        {(puestos > 0 || referencia) && (
          <Button variant="outline" className="bg-card max-sm:h-11" onClick={limpiar}>
            <X aria-hidden />
            Limpiar filtros
          </Button>
        )}
      </BarraFiltros>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {data && data.datos.length === 0 && (
        <EstadoVacio>No hay movimientos para los filtros seleccionados.</EstadoVacio>
      )}

      {data && data.datos.length > 0 && (
        <>
          <TablaTarjetas
            columnas={[
              'Fecha',
              'Material',
              'Tipo',
              'Motivo',
              'Cantidad',
              'Proveedor',
              'Usuario',
              'Referencia',
              'Notas',
              '',
            ]}
          >
            {data.datos.map((m: Movimiento) => (
              // En la tarjeta, primero qué material es; la fecha pasa abajo.
              <Fila key={m.id} className="tarjeta:flex tarjeta:flex-col">
                <Celda etiqueta="Fecha">
                  {formatearFecha(m.fecha)}
                  {m.editado && <span className="block text-xs text-muted-foreground">editado</span>}
                </Celda>
                <CeldaTitulo className="tarjeta:-order-1">{m.materialNombre ?? '—'}</CeldaTitulo>
                <Celda etiqueta="Tipo">
                  <BadgeMovimiento tipo={m.tipo} />
                </Celda>
                <Celda etiqueta="Motivo">{ETIQUETA_MOTIVO[m.motivo] ?? m.motivo}</Celda>
                <Celda etiqueta="Cantidad" className="font-semibold tabular-nums">
                  {formatearNumero(m.cantidad)}
                </Celda>
                {/* En la tarjeta, lo que está vacío no ocupa un renglón. */}
                <Celda etiqueta="Proveedor" className={m.proveedorNombre ? '' : 'tarjeta:hidden'}>
                  {m.proveedorNombre ?? '—'}
                </Celda>
                <Celda etiqueta="Usuario">{m.usuarioNombre ?? '—'}</Celda>
                <Celda
                  etiqueta="Referencia"
                  className={m.referenciaTrabajo ? '' : 'tarjeta:hidden'}
                >
                  {m.referenciaTrabajo ?? '—'}
                </Celda>
                <Celda etiqueta="Notas" className={m.notas ? '' : 'tarjeta:hidden'}>
                  {m.notas ?? '—'}
                </Celda>
                <CeldaAcciones menu>
                  <AccionesFila
                    menuEnTarjeta
                    descripcion={`el movimiento de ${m.materialNombre ?? 'material'}`}
                    onVer={m.editado ? () => setViendo(m) : undefined}
                    onEditar={puedeEditar(m) ? () => setEditando(m) : undefined}
                  />
                </CeldaAcciones>
              </Fila>
            ))}
          </TablaTarjetas>

          <Paginacion
            pagina={pagina}
            paginas={totalPaginas}
            total={`${data.total} movimiento(s)`}
            onCambiar={setPagina}
          />
        </>
      )}

      <Modal
        titulo="Editar movimiento"
        abierto={!!editando}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <EditarMovimiento movimiento={editando} onListo={() => setEditando(null)} />
        )}
      </Modal>

      <Modal
        titulo="Historial de cambios"
        abierto={!!viendo}
        onCerrar={() => setViendo(null)}
      >
        {viendo && <CambiosMovimiento movimiento={viendo} />}
      </Modal>
    </>
  );
}
