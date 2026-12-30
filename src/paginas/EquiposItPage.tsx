import { Plus, QrCode, Settings, Upload, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEquipo, useEquipos, useResumenEquipos, useTiposEquipo } from '@/api/equiposIt';
import { useCatalogoIt } from '@/api/catalogosEquipo';
import { useResponsables } from '@/api/responsables';
import { AccionesFila } from '@/componentes/AccionesFila';
import { EtiquetasQrEquiposIt } from '@/componentes/EtiquetasQrEquiposIt';
import { ResponsablesEquipo } from '@/componentes/ResponsablesEquipo';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { ImportarEquipos } from '@/componentes/ImportarEquipos';
import { TiposEquipo } from '@/componentes/TiposEquipo';
import { ETIQUETA_ESTADO } from '@/tipos/equipoIt';
import type { EquipoIt, EstadoEquipoIt } from '@/tipos/equipoIt';
import { ESTADOS, nombreDelEquipo } from '@/componentes/equiposIt/comun';
import { ModalAltaEquipo } from '@/componentes/equiposIt/ModalAltaEquipo';
import { ModalDetalleEquipo } from '@/componentes/equiposIt/ModalDetalleEquipo';
import { ModalAsignar } from '@/componentes/equiposIt/ModalAsignar';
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
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';

const LIMITE = 20;

/** El color según el estado, para que se lea de un vistazo. */
const VARIANTE_ESTADO = {
  EN_USO: 'exito',
  EN_DEPOSITO: 'outline',
  EN_REPARACION: 'alerta',
  DADO_DE_BAJA: 'peligro',
} as const satisfies Record<EstadoEquipoIt, string>;

export function EquiposItPage() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  const [tipoId, setTipoId] = useState('');
  const [estado, setEstado] = useState<EstadoEquipoIt | ''>('');
  const [marcaId, setMarcaId] = useState('');
  const [ubicacionId, setUbicacionId] = useState('');
  const [responsableId, setResponsableId] = useState('');

  const [modalAlta, setModalAlta] = useState(false);
  const [modalImportar, setModalImportar] = useState(false);
  const [modalTipos, setModalTipos] = useState(false);
  const [modalResponsables, setModalResponsables] = useState(false);
  const [equipoDetalle, setEquipoDetalle] = useState<EquipoIt | null>(null);
  const [equipoAsignar, setEquipoAsignar] = useState<EquipoIt | null>(null);
  const [equipoEditar, setEquipoEditar] = useState<EquipoIt | null>(null);
  const [modalEtiquetas, setModalEtiquetas] = useState(false);

  // El QR pegado en el equipo lleva a /equipos-it?equipo=<id>. Sin esto la
  // dirección abría el listado y no la ficha, que es lo que necesita ver el que
  // escaneó la etiqueta parado delante de la máquina.
  const [parametros, setParametros] = useSearchParams();
  const idPedido = parametros.get('equipo') ?? '';
  const equipoPedido = useEquipo(idPedido);

  useEffect(() => {
    if (equipoPedido.data) setEquipoDetalle(equipoPedido.data);
  }, [equipoPedido.data]);

  /** Cierra la ficha y saca el id de la dirección, para que no vuelva a abrirse. */
  const cerrarDetalle = () => {
    setEquipoDetalle(null);
    if (idPedido) {
      parametros.delete('equipo');
      setParametros(parametros, { replace: true });
    }
  };

  // Debounce de la búsqueda para no pegarle a la API en cada tecla.
  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaDebounced(busqueda);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const { data, isLoading, error } = useEquipos(pagina, LIMITE, {
    buscar: busquedaDebounced,
    tipoId,
    estado,
    marcaId,
    ubicacionId,
    // "sin" es un valor especial del mismo desplegable: filtrar por responsable
    // y "sin responsable" a la vez es contradictorio, y un desplegable no deja
    // elegir las dos cosas.
    responsableId: responsableId === 'sin' ? undefined : responsableId,
    sinResponsable: responsableId === 'sin',
  });
  const { data: tiposCatalogo } = useTiposEquipo();
  const { data: resumen } = useResumenEquipos();
  const { marcas: marcasCatalogo, ubicaciones: ubicacionesCatalogo } = useCatalogoIt();
  const { data: responsablesCatalogo } = useResponsables(true);

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  const filtrosPuestos = [tipoId, estado, marcaId, ubicacionId, responsableId].filter(Boolean).length;

  return (
    <div>
      <CabeceraPagina
        titulo="Equipos IT"
        detalle="Inventario de equipos informáticos: PCs, notebooks, servidores, celulares y cámaras."
      >
        <Button variant="outline" className="bg-card" onClick={() => setModalTipos(true)}>
          <Settings aria-hidden />
          Tipos
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setModalResponsables(true)}>
          <Users aria-hidden />
          Responsables
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setModalEtiquetas(true)}>
          <QrCode aria-hidden />
          Etiquetas QR
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setModalImportar(true)}>
          <Upload aria-hidden />
          Importar CSV
        </Button>
        <Button onClick={() => setModalAlta(true)}>
          <Plus aria-hidden />
          Nuevo equipo
        </Button>
      </CabeceraPagina>

      {resumen && resumen.total > 0 && (
        <div className="mb-5">
          <Resumen
            datos={[
              { numero: resumen.total, texto: 'equipos' },
              ...resumen.porEstado.map((e) => ({
                numero: e.cantidad,
                texto: ETIQUETA_ESTADO[e.estado],
              })),
            ]}
          />
        </div>
      )}

      <BarraFiltros
        activos={filtrosPuestos}
        buscador={
          <CampoBuscar
            valor={busqueda}
            onCambio={setBusqueda}
            placeholder="Buscar por código, marca, modelo, serie, IP o nombre de red…"
          />
        }
      >
        <NativeSelect
          className="w-full"
          value={tipoId}
          onChange={(e) => {
            setTipoId(e.target.value);
            setPagina(1);
          }}
          aria-label="Filtrar por tipo"
        >
          <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
          {(tiposCatalogo ?? []).map((t) => (
            <NativeSelectOption key={t.id} value={t.id}>
              {t.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value as EstadoEquipoIt | '');
            setPagina(1);
          }}
          aria-label="Filtrar por estado"
        >
          <NativeSelectOption value="">Todos los estados</NativeSelectOption>
          {ESTADOS.map((e) => (
            <NativeSelectOption key={e} value={e}>
              {ETIQUETA_ESTADO[e]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={marcaId}
          onChange={(e) => {
            setMarcaId(e.target.value);
            setPagina(1);
          }}
          aria-label="Filtrar por marca"
        >
          <NativeSelectOption value="">Todas las marcas</NativeSelectOption>
          {(marcasCatalogo.data ?? []).map((m) => (
            <NativeSelectOption key={m.id} value={m.id}>
              {m.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={ubicacionId}
          onChange={(e) => {
            setUbicacionId(e.target.value);
            setPagina(1);
          }}
          aria-label="Filtrar por ubicación"
        >
          <NativeSelectOption value="">Todas las ubicaciones</NativeSelectOption>
          {(ubicacionesCatalogo.data ?? []).map((u) => (
            <NativeSelectOption key={u.id} value={u.id}>
              {u.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          className="w-full"
          value={responsableId}
          onChange={(e) => {
            setResponsableId(e.target.value);
            setPagina(1);
          }}
          aria-label="Filtrar por responsable"
        >
          <NativeSelectOption value="">Todos los responsables</NativeSelectOption>
          <NativeSelectOption value="sin">— Sin responsable (en depósito) —</NativeSelectOption>
          {(responsablesCatalogo ?? []).map((r) => (
            <NativeSelectOption key={r.id} value={r.id}>
              {r.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </BarraFiltros>

      {error && <MensajeError error={error} />}
      {isLoading && <Cargando />}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {busquedaDebounced || filtrosPuestos > 0
            ? 'No hay equipos que coincidan con el filtro.'
            : 'Todavía no cargaste ningún equipo.'}
        </EstadoVacio>
      )}

      {data && data.datos.length > 0 && (
        <TablaTarjetas
          columnas={['Código', 'Tipo', 'Equipo', 'Responsable', 'Ubicación', 'Estado', '']}
        >
          {data.datos.map((equipo) => (
            <Fila key={equipo.id}>
              <CeldaTitulo>{equipo.codigoInterno ?? '—'}</CeldaTitulo>
              <Celda etiqueta="Tipo">{equipo.tipoNombre ?? '—'}</Celda>
              <Celda etiqueta="Equipo">
                <strong className="font-medium">{equipo.marcaNombre ?? 'Sin marca'}</strong>{' '}
                {equipo.modeloNombre ?? ''}
                {equipo.direccionIp && (
                  <span className="block text-xs text-muted-foreground">{equipo.direccionIp}</span>
                )}
              </Celda>
              <Celda etiqueta="Responsable">
                {equipo.responsableNombre ?? (
                  <span className="text-muted-foreground">Depósito</span>
                )}
              </Celda>
              <Celda etiqueta="Ubicación">{equipo.ubicacionNombre ?? '—'}</Celda>
              <Celda etiqueta="Estado">
                <Badge variant={VARIANTE_ESTADO[equipo.estado]}>
                  {ETIQUETA_ESTADO[equipo.estado]}
                </Badge>
                {equipo.garantiaVencida && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Garantía vencida
                  </span>
                )}
              </Celda>
              <CeldaAcciones>
                <AccionesFila
                  descripcion={nombreDelEquipo(equipo)}
                  onVer={() => setEquipoDetalle(equipo)}
                  onEditar={() => setEquipoEditar(equipo)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-card"
                  onClick={() => setEquipoAsignar(equipo)}
                  title="Asignar o devolver a depósito"
                >
                  Asignar
                </Button>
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
          onCambiar={setPagina}
        />
      )}

      <ImportarEquipos abierto={modalImportar} onCerrar={() => setModalImportar(false)} />
      {modalEtiquetas && <EtiquetasQrEquiposIt onCerrar={() => setModalEtiquetas(false)} />}
      <TiposEquipo abierto={modalTipos} onCerrar={() => setModalTipos(false)} />
      {modalResponsables && <ResponsablesEquipo onCerrar={() => setModalResponsables(false)} />}
      {modalAlta && <ModalAltaEquipo alCerrar={() => setModalAlta(false)} />}
      {equipoEditar && (
        <ModalAltaEquipo equipo={equipoEditar} alCerrar={() => setEquipoEditar(null)} />
      )}
      {equipoDetalle && (
        <ModalDetalleEquipo
          equipo={equipoDetalle}
          alCerrar={cerrarDetalle}
          alEditar={() => {
            const e = equipoDetalle;
            cerrarDetalle();
            setEquipoEditar(e);
          }}
        />
      )}
      {equipoAsignar && (
        <ModalAsignar equipo={equipoAsignar} alCerrar={() => setEquipoAsignar(null)} />
      )}
    </div>
  );
}
