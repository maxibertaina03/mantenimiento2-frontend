import { useEffect, useState } from 'react';
import { useActualizarEquipo, useCrearEquipo, useTiposEquipo } from '@/api/equiposIt';
import {
  useCatalogoIt,
  useCrearItemCatalogo,
  useCrearModelo,
  useModelosDeMarca,
} from '@/api/catalogosEquipo';
import { AccionesVentana, Campo, CuerpoVentana, GrillaCampos } from '@/componentes/Campos';
import { SelectorCatalogo } from '@/componentes/SelectorCatalogo';
import { MensajeError } from '@/componentes/Estados';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Modal } from '@/componentes/Modal';
import { TituloSeccion } from '@/componentes/Pagina';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { Textarea } from '@/componentes/ui/textarea';
import { ETIQUETA_ACCESO, ETIQUETA_ESTADO } from '@/tipos/equipoIt';
import type { CrearEquipoInput, EquipoIt, EstadoEquipoIt } from '@/tipos/equipoIt';
import { ESTADOS, nombreDelEquipo } from './comun';

/** El tipo se completa con el primero del catálogo al abrir el formulario. */
const FORMULARIO_VACIO: CrearEquipoInput = {
  tipoId: '',
};

type CampoDeTexto =
  | 'codigoInterno'
  | 'numeroSerie'
  | 'procesador'
  | 'sistemaOperativo'
  | 'direccionIp'
  | 'direccionMac'
  | 'nombreEnRed'
  | 'accesoRemotoId';

/** Toma del equipo solo los campos que el formulario edita. */
function aFormulario(equipo: EquipoIt): CrearEquipoInput {
  return {
    codigoInterno: equipo.codigoInterno ?? undefined,
    tipoId: equipo.tipoId,
    estado: equipo.estado,
    marcaId: equipo.marcaId ?? undefined,
    modeloId: equipo.modeloId ?? undefined,
    numeroSerie: equipo.numeroSerie ?? undefined,
    procesador: equipo.procesador ?? undefined,
    memoriaRamGb: equipo.memoriaRamGb ?? undefined,
    discoTipo: equipo.discoTipo ?? undefined,
    discoCapacidadGb: equipo.discoCapacidadGb ?? undefined,
    sistemaOperativo: equipo.sistemaOperativo ?? undefined,
    direccionIp: equipo.direccionIp ?? undefined,
    direccionMac: equipo.direccionMac ?? undefined,
    nombreEnRed: equipo.nombreEnRed ?? undefined,
    accesoRemoto: equipo.accesoRemoto,
    accesoRemotoId: equipo.accesoRemotoId ?? undefined,
    ubicacionId: equipo.ubicacionId ?? undefined,
    proveedorId: equipo.proveedorId ?? undefined,
    fechaCompra: equipo.fechaCompra ?? undefined,
    garantiaHasta: equipo.garantiaHasta ?? undefined,
    notas: equipo.notas ?? undefined,
  };
}

/**
 * Mismo formulario para dar de alta y para editar: los campos son los mismos y
 * mantener dos copias garantizaba que se desincronizaran.
 */
export function ModalAltaEquipo({
  alCerrar,
  equipo,
}: {
  alCerrar: () => void;
  /** Si viene, el formulario edita ese equipo en vez de crear uno nuevo. */
  equipo?: EquipoIt;
}) {
  const esEdicion = equipo !== undefined;
  const [form, setForm] = useState<CrearEquipoInput>(
    equipo ? aFormulario(equipo) : FORMULARIO_VACIO,
  );
  const crear = useCrearEquipo();
  const actualizar = useActualizarEquipo(equipo?.id ?? '');
  const { data: tiposActivos } = useTiposEquipo(true);

  // Los catálogos del ámbito de informática: no se mezclan con los de planta.
  const { marcas, ubicaciones } = useCatalogoIt();
  const modelos = useModelosDeMarca(form.marcaId);
  const crearMarca = useCrearItemCatalogo('marcas-equipo', 'IT');
  const crearUbicacion = useCrearItemCatalogo('ubicaciones-equipo', 'IT');
  const crearModelo = useCrearModelo();

  // Al abrir el alta, se preselecciona el primer tipo del catálogo.
  useEffect(() => {
    if (!esEdicion && !form.tipoId && tiposActivos?.length) {
      setForm((f) => ({ ...f, tipoId: tiposActivos[0].id }));
    }
  }, [tiposActivos, esEdicion, form.tipoId]);
  const guardando = crear.isPending || actualizar.isPending;
  const errorGuardar = crear.error ?? actualizar.error;

  // Si el tipo elegido lleva especificaciones lo dice el catálogo: una cámara
  // o una impresora no tienen procesador ni RAM.
  const conEspecificaciones =
    (tiposActivos ?? []).find((t) => t.id === form.tipoId)?.llevaEspecificaciones ?? true;

  const cambiar = <K extends keyof CrearEquipoInput>(campo: K, valor: CrearEquipoInput[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  /** Los campos vacíos no se mandan: el backend rechaza strings vacíos. */
  const limpiar = (input: CrearEquipoInput): CrearEquipoInput => {
    const salida = { ...input };
    for (const clave of Object.keys(salida) as (keyof CrearEquipoInput)[]) {
      const valor = salida[clave];
      if (valor === '' || valor === undefined || Number.isNaN(valor)) delete salida[clave];
    }
    return salida;
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (esEdicion) {
      await actualizar.mutateAsync(limpiar(form));
    } else {
      await crear.mutateAsync(limpiar(form));
    }
    alCerrar();
  };

  /** Un campo de texto común: la mayoría de la ficha son estos. */
  const campoTexto = (campo: CampoDeTexto, etiqueta: string, placeholder?: string) => (
    <Campo etiqueta={etiqueta}>
      {(p) => (
        <Input
          {...p}
          value={form[campo] ?? ''}
          onChange={(e) => cambiar(campo, e.target.value)}
          placeholder={placeholder}
        />
      )}
    </Campo>
  );

  return (
    <Modal
      titulo={esEdicion ? `Editar ${nombreDelEquipo(equipo)}` : 'Nuevo equipo'}
      abierto
      tamano="ancho"
      onCerrar={alCerrar}
    >
      <CuerpoVentana onEnviar={enviar}>
        <GrillaCampos>
          <Campo etiqueta="Tipo *">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={form.tipoId}
                onChange={(e) => cambiar('tipoId', e.target.value)}
                required
              >
                {(tiposActivos ?? []).map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Estado">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={form.estado ?? 'EN_DEPOSITO'}
                onChange={(e) => cambiar('estado', e.target.value as EstadoEquipoIt)}
              >
                {ESTADOS.map((es) => (
                  <NativeSelectOption key={es} value={es}>
                    {ETIQUETA_ESTADO[es]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {campoTexto('codigoInterno', 'Código interno', 'IT-0042')}
          <SelectorCatalogo
            id="equipo-marca"
            etiqueta="Marca"
            valor={form.marcaId ?? ''}
            opciones={marcas.data ?? []}
            creando={crearMarca.isPending}
            onCambiar={(id) => {
              // Cambiar de marca invalida el modelo: un modelo pertenece a una
              // marca, y dejarlo colgado guardaria un par que no existe.
              setForm((f) => ({ ...f, marcaId: id || undefined, modeloId: undefined }));
            }}
            onCrear={async (nombre) => (await crearMarca.mutateAsync({ nombre })).id}
          />
          <SelectorCatalogo
            id="equipo-modelo"
            etiqueta="Modelo"
            valor={form.modeloId ?? ''}
            opciones={modelos.data ?? []}
            deshabilitado={!form.marcaId}
            creando={crearModelo.isPending}
            ayuda={form.marcaId ? undefined : 'Elegí la marca primero: el modelo cuelga de ella.'}
            onCambiar={(id) => cambiar('modeloId', id || undefined)}
            onCrear={async (nombre) =>
              (await crearModelo.mutateAsync({ marcaId: form.marcaId as string, nombre })).id
            }
          />
          {campoTexto('numeroSerie', 'Nº de serie')}
          <SelectorCatalogo
            id="equipo-ubicacion"
            etiqueta="Ubicación"
            valor={form.ubicacionId ?? ''}
            opciones={ubicaciones.data ?? []}
            creando={crearUbicacion.isPending}
            onCambiar={(id) => cambiar('ubicacionId', id || undefined)}
            onCrear={async (nombre) => (await crearUbicacion.mutateAsync({ nombre })).id}
          />
        </GrillaCampos>

        {conEspecificaciones && (
          <>
            <TituloSeccion>Especificaciones</TituloSeccion>
            <GrillaCampos>
              {campoTexto('procesador', 'Procesador', 'Intel Core i5-1135G7')}
              <Campo etiqueta="Memoria RAM (GB)">
                {(p) => (
                  <CampoNumero
                    {...p}
                    min={1}
                    valor={form.memoriaRamGb}
                    onCambio={(v) => cambiar('memoriaRamGb', v)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Tipo de disco">
                {(p) => (
                  <NativeSelect
                    {...p}
                    className="w-full"
                    value={form.discoTipo ?? ''}
                    onChange={(e) =>
                      cambiar(
                        'discoTipo',
                        (e.target.value || undefined) as CrearEquipoInput['discoTipo'],
                      )
                    }
                  >
                    <NativeSelectOption value="">—</NativeSelectOption>
                    <NativeSelectOption value="HDD">HDD</NativeSelectOption>
                    <NativeSelectOption value="SSD">SSD</NativeSelectOption>
                    <NativeSelectOption value="NVME">NVMe</NativeSelectOption>
                    <NativeSelectOption value="EMMC">eMMC</NativeSelectOption>
                  </NativeSelect>
                )}
              </Campo>
              <Campo etiqueta="Capacidad del disco (GB)">
                {(p) => (
                  <CampoNumero
                    {...p}
                    min={1}
                    valor={form.discoCapacidadGb}
                    onCambio={(v) => cambiar('discoCapacidadGb', v)}
                  />
                )}
              </Campo>
              {campoTexto('sistemaOperativo', 'Sistema operativo', 'Windows 11 Pro')}
            </GrillaCampos>
          </>
        )}

        <TituloSeccion>Red y acceso remoto</TituloSeccion>
        <GrillaCampos>
          {campoTexto('direccionIp', 'Dirección IP', '192.168.1.50')}
          {campoTexto('direccionMac', 'Dirección MAC', '00:1A:2B:3C:4D:5E')}
          {campoTexto('nombreEnRed', 'Nombre en la red', 'PC-ADMIN-01')}
          <Campo etiqueta="Acceso remoto">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={form.accesoRemoto ?? 'NINGUNO'}
                onChange={(e) =>
                  cambiar('accesoRemoto', e.target.value as CrearEquipoInput['accesoRemoto'])
                }
              >
                {(Object.keys(ETIQUETA_ACCESO) as (keyof typeof ETIQUETA_ACCESO)[]).map((a) => (
                  <NativeSelectOption key={a} value={a}>
                    {ETIQUETA_ACCESO[a]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {form.accesoRemoto &&
            form.accesoRemoto !== 'NINGUNO' &&
            campoTexto('accesoRemotoId', 'ID de acceso remoto', '123 456 789')}
        </GrillaCampos>

        <TituloSeccion>Compra y garantía</TituloSeccion>
        <GrillaCampos>
          <Campo etiqueta="Fecha de compra">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.fechaCompra?.slice(0, 10) ?? ''}
                onChange={(e) =>
                  cambiar('fechaCompra', e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined)
                }
              />
            )}
          </Campo>
          <Campo etiqueta="Garantía hasta">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.garantiaHasta?.slice(0, 10) ?? ''}
                onChange={(e) =>
                  cambiar('garantiaHasta', e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined)
                }
              />
            )}
          </Campo>
        </GrillaCampos>

        <Campo etiqueta="Notas">
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={form.notas ?? ''}
              onChange={(e) => cambiar('notas', e.target.value)}
            />
          )}
        </Campo>

        {errorGuardar && <MensajeError error={errorGuardar} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Guardar equipo'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
