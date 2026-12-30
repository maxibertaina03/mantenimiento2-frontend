import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useActualizarProveedor,
  useCrearProveedor,
  useEliminarProveedor,
  useProveedores,
  type FiltrosProveedores,
} from '@/api/proveedores';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { AccionesFila } from '@/componentes/AccionesFila';
import {
  AccionesVentana,
  Campo,
  CuerpoVentana,
  GrillaCampos,
  Nota,
} from '@/componentes/Campos';
import { Correo, Dato, Datos } from '@/componentes/Datos';
import { Modal } from '@/componentes/Modal';
import {
  Atajos,
  CabeceraPagina,
  CampoBuscar,
  Paginacion,
  TituloSeccion,
} from '@/componentes/Pagina';
import {
  Celda,
  CeldaAcciones,
  CeldaTitulo,
  Fila,
  TablaTarjetas,
} from '@/componentes/TablaTarjetas';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { Textarea } from '@/componentes/ui/textarea';
import type { CrearProveedorInput, Proveedor } from '@/tipos/proveedor';
import { tieneMouse } from '@/lib/dispositivo';
import { confirmar } from '@/lib/confirmar';

const FORM_VACIO: CrearProveedorInput = {
  nombre: '',
  cuit: '',
  email: '',
  telefono: '',
  direccion: '',
  notas: '',
};
const LIMITE = 20;

/** Los atajos: clave del filtro, lo que dice y qué muestra. */
const ATAJOS: [clave: keyof FiltrosProveedores, texto: string, ayuda: string][] = [
  [
    'conOrdenesSinPrecio',
    'Con órdenes sin precio',
    'Tienen órdenes emitidas o recibidas a las que les falta algún precio',
  ],
  ['sinCorreo', 'Sin correo', 'No se les puede mandar la orden por mail'],
  ['sinTelefono', 'Sin teléfono', 'No se les puede mandar la orden por WhatsApp'],
];

export function ProveedoresPage() {
  const [buscar, setBuscar] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaDebounced(buscar);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [buscar]);

  const [atajos, setAtajos] = useState<FiltrosProveedores>({});
  const { data, isLoading, error, isFetching } = useProveedores(
    pagina,
    LIMITE,
    busquedaDebounced,
    atajos,
  );
  const alternar = (clave: keyof FiltrosProveedores) => {
    setAtajos((a) => ({ ...a, [clave]: !a[clave] }));
    setPagina(1);
  };
  const hayAtajos = Object.values(atajos).some(Boolean);
  const eliminar = useEliminarProveedor();
  const [edicion, setEdicion] = useState<Proveedor | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [detalle, setDetalle] = useState<Proveedor | null>(null);

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMITE)) : 1;

  const abrirNuevo = () => {
    setEdicion(null);
    setModalAbierto(true);
  };
  const abrirEdicion = (p: Proveedor) => {
    setEdicion(p);
    setModalAbierto(true);
  };

  const borrar = async (p: Proveedor) => {
    if (await confirmar({
      titulo: `¿Eliminar el proveedor "${p.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    })) {
      eliminar.mutate(p.id);
    }
  };

  return (
    <>
      <CabeceraPagina titulo="Proveedores">
        <Button onClick={abrirNuevo}>
          <Plus aria-hidden />
          Nuevo proveedor
        </Button>
      </CabeceraPagina>

      <CampoBuscar
        className="mb-3"
        valor={buscar}
        onCambio={setBuscar}
        placeholder="Buscar proveedor por nombre o CUIT…"
        buscando={isFetching}
        // Solo con mouse: en el celular abriría el teclado apenas se entra.
        enfocar={tieneMouse()}
      />

      <Atajos
        atajos={ATAJOS.map(([clave, texto, ayuda]) => ({
          texto,
          ayuda,
          activo: Boolean(atajos[clave]),
          onCambiar: () => alternar(clave),
        }))}
      />

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}

      {data && data.datos.length > 0 && (
        <TablaTarjetas columnas={['Nombre', 'CUIT', 'Email', 'Teléfono', '']}>
          {data.datos.map((p) => (
            <Fila key={p.id} onClick={() => setDetalle(p)}>
              <CeldaTitulo>{p.nombre}</CeldaTitulo>
              <Celda etiqueta="CUIT">{p.cuit ?? '—'}</Celda>
              <Celda etiqueta="Email">{p.email ? <Correo valor={p.email} /> : '—'}</Celda>
              <Celda etiqueta="Teléfono">{p.telefono ?? '—'}</Celda>
              {/* stopPropagation: los botones no deben abrir la ficha. */}
              <CeldaAcciones onClick={(e) => e.stopPropagation()}>
                <AccionesFila
                  descripcion={p.nombre}
                  onVer={() => setDetalle(p)}
                  onEditar={() => abrirEdicion(p)}
                  onEliminar={() => borrar(p)}
                />
              </CeldaAcciones>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      {data && data.datos.length === 0 && (
        <EstadoVacio>
          {busquedaDebounced
            ? `No se encontraron proveedores para «${busquedaDebounced}».`
            : hayAtajos
              ? 'Ningún proveedor cumple con ese filtro.'
              : 'No hay proveedores cargados todavía.'}
        </EstadoVacio>
      )}

      {data && (
        <Paginacion
          pagina={pagina}
          paginas={totalPaginas}
          total={`${data.total} proveedor(es)`}
          onCambiar={setPagina}
        />
      )}

      <Modal
        titulo={detalle?.nombre ?? ''}
        abierto={detalle !== null}
        onCerrar={() => setDetalle(null)}
      >
        {detalle && (
          <CuerpoVentana>
            <Datos enColumna>
              <Dato etiqueta="Nombre">{detalle.nombre}</Dato>
              <Dato etiqueta="CUIT">{detalle.cuit}</Dato>
              <Dato etiqueta="Email">
                {detalle.email && <Correo valor={detalle.email} />}
              </Dato>
              <Dato etiqueta="Teléfono">{detalle.telefono}</Dato>
              <Dato etiqueta="Dirección">{detalle.direccion}</Dato>
            </Datos>
            {detalle.notas && (
              <>
                <TituloSeccion>Notas</TituloSeccion>
                <Nota className="whitespace-pre-line">{detalle.notas}</Nota>
              </>
            )}
            {!detalle.cuit &&
              !detalle.email &&
              !detalle.telefono &&
              !detalle.direccion &&
              !detalle.notas && (
                <Nota>Solo tiene cargado el nombre. Tocá «Editar» para completar los datos.</Nota>
              )}
            <AccionesVentana>
              <Button
                variant="destructive"
                className="sm:mr-auto"
                onClick={() => {
                  const p = detalle;
                  setDetalle(null);
                  borrar(p);
                }}
              >
                Eliminar
              </Button>
              <Button
                onClick={() => {
                  const p = detalle;
                  setDetalle(null);
                  abrirEdicion(p);
                }}
              >
                Editar
              </Button>
            </AccionesVentana>
          </CuerpoVentana>
        )}
      </Modal>

      <Modal
        titulo={edicion ? 'Editar proveedor' : 'Nuevo proveedor'}
        abierto={modalAbierto}
        onCerrar={() => setModalAbierto(false)}
      >
        <FormularioProveedor proveedor={edicion} onListo={() => setModalAbierto(false)} />
      </Modal>
    </>
  );
}

function FormularioProveedor({
  proveedor,
  onListo,
}: {
  proveedor: Proveedor | null;
  onListo: () => void;
}) {
  const crear = useCrearProveedor();
  const actualizar = useActualizarProveedor();
  const [form, setForm] = useState<CrearProveedorInput>(
    proveedor
      ? {
          nombre: proveedor.nombre,
          cuit: proveedor.cuit ?? '',
          email: proveedor.email ?? '',
          telefono: proveedor.telefono ?? '',
          direccion: proveedor.direccion ?? '',
          notas: proveedor.notas ?? '',
        }
      : FORM_VACIO,
  );

  const guardando = crear.isPending || actualizar.isPending;
  const errorMutacion = crear.error ?? actualizar.error;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    // Normalizamos vacíos a undefined para no mandar strings vacíos.
    const payload: CrearProveedorInput = {
      nombre: form.nombre,
      cuit: form.cuit || undefined,
      email: form.email || undefined,
      telefono: form.telefono || undefined,
      direccion: form.direccion || undefined,
      notas: form.notas || undefined,
    };
    if (proveedor) {
      actualizar.mutate({ id: proveedor.id, input: payload }, { onSuccess: onListo });
    } else {
      crear.mutate(payload, { onSuccess: onListo });
    }
  };

  return (
    <CuerpoVentana onEnviar={enviar}>
      {errorMutacion && <MensajeError error={errorMutacion} />}

      <Campo etiqueta="Nombre">
        {(p) => (
          <Input
            {...p}
            required
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          />
        )}
      </Campo>
      <GrillaCampos>
        <Campo etiqueta="CUIT">
          {(p) => (
            <Input
              {...p}
              value={form.cuit}
              onChange={(e) => setForm({ ...form, cuit: e.target.value })}
            />
          )}
        </Campo>
        <Campo etiqueta="Teléfono">
          {(p) => (
            <Input
              {...p}
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            />
          )}
        </Campo>
      </GrillaCampos>
      <Campo etiqueta="Email">
        {(p) => (
          <Input
            {...p}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        )}
      </Campo>
      <Campo etiqueta="Dirección">
        {(p) => (
          <Input
            {...p}
            maxLength={200}
            placeholder="Calle, número y localidad"
            value={form.direccion}
            onChange={(e) => setForm({ ...form, direccion: e.target.value })}
          />
        )}
      </Campo>
      <Campo etiqueta="Notas">
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            value={form.notas}
            onChange={(e) => setForm({ ...form, notas: e.target.value })}
          />
        )}
      </Campo>

      <AccionesVentana>
        <Button variant="outline" onClick={onListo}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : proveedor ? 'Guardar cambios' : 'Crear proveedor'}
        </Button>
      </AccionesVentana>
    </CuerpoVentana>
  );
}
