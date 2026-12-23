import {
  Plus,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUsuarioActual } from '@/api/usuarios';
import { useOrdenesTrabajo, useAsignables } from '@/api/ordenesTrabajo';
import { useSectores } from '@/api/sectores';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { formatearFecha } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import {
  ESTADOS_ORDEN_TRABAJO,
  ETIQUETA_OBJETO_DE_TRABAJO,
  OBJETOS_DE_TRABAJO,
  ETIQUETA_ESTADO_TRABAJO,
  ETIQUETA_TIPO_TRABAJO,
  TIPOS_TRABAJO,
  sobreQue,
} from '@/tipos/ordenTrabajo';
import type { EstadoOrdenTrabajo, ObjetoDeTrabajo, TipoTrabajo } from '@/tipos/ordenTrabajo';
import { CLASE_ESTADO } from '@/componentes/ordenesTrabajo/estado';
import { ModalNuevaOrden } from '@/componentes/ordenesTrabajo/ModalNuevaOrden';
import { ModalDetalleOrden } from '@/componentes/ordenesTrabajo/ModalDetalleOrden';

const LIMITE = 20;

/**
 * Órdenes de trabajo: para qué se usó lo que salió del pañol.
 *
 * Antes una salida por trabajo era una fila de stock con una nota suelta y ahí
 * terminaba el rastro. Acá el trabajo, lo que se usó y la máquina quedan juntos.
 */
/** El `?sobre=` de la URL, si es uno que existe. */
function leerSobre(valor: string | null): ObjetoDeTrabajo | '' {
  return OBJETOS_DE_TRABAJO.find((o) => o === valor) ?? '';
}

/** El valor del filtro de responsable para las que nadie tomó. */
const SIN_TOMAR = 'sin-tomar';

export function OrdenesTrabajoPage() {
  const puede = usePuede();
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<EstadoOrdenTrabajo | ''>('');
  const [tipo, setTipo] = useState<TipoTrabajo | ''>('');
  // Los trabajos cargados sobre un sector (los de sus máquinas están en la
  // pantalla del sector, aparte).
  const [sector, setSector] = useState('');
  const { data: sectores } = useSectores();
  const [modalAlta, setModalAlta] = useState(false);
  const [ordenAbierta, setOrdenAbierta] = useState<string | null>(null);
  const [soloMias, setSoloMias] = useState(false);
  const [responsable, setResponsable] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [demoradas, setDemoradas] = useState(false);
  const [conParada, setConParada] = useState(false);
  const { data: asignables } = useAsignables();
  // Lo que está en un taller de afuera. Desde «Hoy» se llega ya filtrado.
  const [parametros] = useSearchParams();
  const [afuera, setAfuera] = useState(parametros.get('afuera') === '1');
  // Sobre qué es: máquinas, informática o sectores. Informática entra así a ver
  // solo lo suyo (`?sobre=INFORMATICA`).
  const [sobre, setSobre] = useState<ObjetoDeTrabajo | ''>(leerSobre(parametros.get('sobre')));
  const { data: yo } = useUsuarioActual();

  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(buscar);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [buscar]);

  const { data, isLoading, error, isFetching } = useOrdenesTrabajo(pagina, LIMITE, {
    buscar: busqueda,
    estado: afuera ? 'ABIERTA' : estado || undefined,
    tipo: tipo || undefined,
    ubicacionId: sector || undefined,
    sobre: sobre || undefined,
    asignadoAId: soloMias
      ? (yo?.id ?? undefined)
      : responsable && responsable !== SIN_TOMAR
        ? responsable
        : undefined,
    // Lo que es para cualquiera de mantenimiento y nadie tomó todavía.
    sinAsignar: !soloMias && responsable === SIN_TOMAR,
    ejecutor: afuera ? 'EXTERNO' : undefined,
    fechaDesde: fechaDesde || undefined,
    fechaHasta: fechaHasta || undefined,
    demoradas,
    conParada,
  });

  const ordenes = data?.datos ?? [];
  const abiertas = ordenes.filter((o) => o.estado === 'ABIERTA').length;

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Órdenes de trabajo</h1>
          <p className="texto-suave">
            Para qué se usó lo que salió del pañol: qué se hizo, sobre qué máquina y con qué
            materiales.
          </p>
        </div>
        {puede(P.TRABAJOS_EDITAR) && (
          <div className="fila-acciones">
            <button className="btn btn-primario" onClick={() => setModalAlta(true)}>
              <Plus className="icono" aria-hidden />
              Nueva orden
            </button>
          </div>
        )}
      </div>

      {data && data.total > 0 && (
        <div className="tarjetas-resumen">
          <div className="tarjeta-resumen">
            <span className="tarjeta-numero">{data.total}</span>
            <span className="texto-suave">órdenes</span>
          </div>
          {abiertas > 0 && (
            <div className="tarjeta-resumen">
              <span className="tarjeta-numero">{abiertas}</span>
              <span className="texto-suave">abiertas en esta página</span>
            </div>
          )}
        </div>
      )}

      <div className="buscador">
        <input
          type="search"
          inputMode="search"
          placeholder="Buscar por número o por lo que se hizo…"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        {isFetching && <span className="texto-suave">buscando…</span>}
      </div>

      <div className="grilla-filtros">
        <select
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value as EstadoOrdenTrabajo | '');
            setPagina(1);
          }}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          {ESTADOS_ORDEN_TRABAJO.map((e) => (
            <option key={e} value={e}>
              {ETIQUETA_ESTADO_TRABAJO[e]}
            </option>
          ))}
        </select>
        <select
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value as TipoTrabajo | '');
            setPagina(1);
          }}
          aria-label="Filtrar por tipo"
        >
          <option value="">Todos los tipos</option>
          {TIPOS_TRABAJO.map((t) => (
            <option key={t} value={t}>
              {ETIQUETA_TIPO_TRABAJO[t]}
            </option>
          ))}
        </select>
        <select
          value={sobre}
          onChange={(e) => {
            setSobre(leerSobre(e.target.value));
            setPagina(1);
          }}
          aria-label="Filtrar por máquina, informática o sector"
        >
          <option value="">Sobre cualquier cosa</option>
          {OBJETOS_DE_TRABAJO.map((o) => (
            <option key={o} value={o}>
              {ETIQUETA_OBJETO_DE_TRABAJO[o]}
            </option>
          ))}
        </select>
        {sectores && sectores.length > 0 && (
          <select
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setPagina(1);
            }}
            aria-label="Filtrar por sector"
          >
            <option value="">Todos los sectores</option>
            {sectores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        )}
        {asignables && asignables.length > 0 && (
          <select
            value={soloMias ? '' : responsable}
            disabled={soloMias}
            onChange={(e) => {
              setResponsable(e.target.value);
              setPagina(1);
            }}
            aria-label="Filtrar por responsable"
          >
            <option value="">Todos los responsables</option>
            <option value={SIN_TOMAR}>Cualquiera de mantenimiento (sin tomar)</option>
            {asignables.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        )}
        <label className="campo-chico">
          Desde
          <input
            type="date"
            value={fechaDesde}
            max={fechaHasta || undefined}
            onChange={(e) => {
              setFechaDesde(e.target.value);
              setPagina(1);
            }}
          />
        </label>
        <label className="campo-chico">
          Hasta
          <input
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            onChange={(e) => {
              setFechaHasta(e.target.value);
              setPagina(1);
            }}
          />
        </label>
        {/* Lo primero que quiere ver cualquiera al entrar: qué le toca a él. */}
        {yo && (
          <label className="casilla">
            <input
              type="checkbox"
              checked={soloMias}
              onChange={(e) => {
                setSoloMias(e.target.checked);
                setPagina(1);
              }}
            />
            Solo las mías
          </label>
        )}
        <label className="casilla">
          <input
            type="checkbox"
            checked={afuera}
            onChange={(e) => {
              setAfuera(e.target.checked);
              setPagina(1);
            }}
          />
          <Truck className="icono" aria-hidden />
          En talleres externos
        </label>
        <label className="casilla" title="Siguen abiertas hace más de 7 días">
          <input
            type="checkbox"
            checked={demoradas}
            onChange={(e) => {
              setDemoradas(e.target.checked);
              setPagina(1);
            }}
          />
          Demoradas (más de 7 días)
        </label>
        <label className="casilla">
          <input
            type="checkbox"
            checked={conParada}
            onChange={(e) => {
              setConParada(e.target.checked);
              setPagina(1);
            }}
          />
          Con horas de parada
        </label>
      </div>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {data && ordenes.length === 0 && (
        <EstadoVacio>
          Todavía no hay órdenes de trabajo. Abrí una cuando arranques una reparación y cargale
          los materiales que vayas usando.
        </EstadoVacio>
      )}

      {ordenes.length > 0 && (
        <div className="tabla-scroll tabla-cards-contenedor">
          <table className="tabla tabla-cards">
            <thead>
              <tr>
                <th>Número</th>
                <th>Trabajo</th>
                <th>Tipo</th>
                <th>Asignada a</th>
                <th>Equipo</th>
                <th>Materiales</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ordenes.map((o) => (
                <tr key={o.id}>
                  <td data-etiqueta="Número">
                    <strong>{o.numero}</strong>
                    <div className="texto-suave texto-chico">{formatearFecha(o.abiertaEn)}</div>
                  </td>
                  <td data-etiqueta="Trabajo">{o.titulo}</td>
                  <td data-etiqueta="Tipo">{ETIQUETA_TIPO_TRABAJO[o.tipo]}</td>
                  <td data-etiqueta="Asignada a">
                    {o.asignadoAId === null ? 'Cualquiera de mantenimiento' : (o.asignadoANombre ?? '—')}
                    {yo && o.asignadoAId === yo.id && (
                      <span className="texto-suave texto-chico"> (vos)</span>
                    )}
                  </td>
                  <td data-etiqueta="Sobre qué">{sobreQue(o) ?? '—'}</td>
                  <td data-etiqueta="Materiales">
                    {o.materiales.length === 0 ? '—' : `${o.materiales.length}`}
                  </td>
                  <td data-etiqueta="Estado">
                    <span className={CLASE_ESTADO[o.estado]}>
                      {ETIQUETA_ESTADO_TRABAJO[o.estado]}
                    </span>
                  </td>
                  <td className="celda-acciones">
                    <button className="btn btn-sm" onClick={() => setOrdenAbierta(o.id)}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > LIMITE && (
        <div className="paginado">
          <button className="btn" disabled={pagina === 1} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </button>
          <span className="texto-suave">
            Página {pagina} de {Math.ceil(data.total / LIMITE)}
          </span>
          <button
            className="btn"
            disabled={pagina >= Math.ceil(data.total / LIMITE)}
            onClick={() => setPagina((p) => p + 1)}
          >
            Siguiente
          </button>
        </div>
      )}

      <ModalNuevaOrden abierto={modalAlta} onCerrar={() => setModalAlta(false)} />

      {ordenAbierta && (
        <ModalDetalleOrden id={ordenAbierta} onCerrar={() => setOrdenAbierta(null)} />
      )}
    </div>
  );
}

// ─────────────────────── Abrir una orden ───────────────────────
