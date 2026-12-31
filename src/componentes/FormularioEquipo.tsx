import { useState } from 'react';
import {
  useCatalogoEquipos,
  useCrearItemCatalogo,
  useCrearModelo,
  useModelosDeMarca,
} from '@/api/catalogosEquipo';
import { P, usePuede } from '@/lib/permisos';
import { useActualizarEquipo, useCrearEquipo } from '@/api/equipos';
import { ETIQUETA_ESTADO_EQUIPO, TRANSICIONES_ESTADO } from '@/tipos/equipo';
import type { CrearEquipoInput, Equipo, EstadoEquipo } from '@/tipos/equipo';
import {
  CLASIFICACIONES_EQUIPO,
  ETIQUETA_CLASIFICACION,
  type ClasificacionEquipo,
} from '@/tipos/ordenCompra';
import { CampoNumero } from './CampoNumero';
import { AccionesVentana, Campo, CampoCompuesto, CuerpoVentana, GrillaCampos } from './Campos';
import { MensajeError } from './Estados';
import { Modal } from './Modal';
import { SelectConAlta } from './SelectConAlta';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import { Textarea } from './ui/textarea';

export function FormularioEquipo({ equipo, alCerrar }: { equipo?: Equipo; alCerrar: () => void }) {
  const esEdicion = equipo !== undefined;
  const { ubicaciones, tipos, marcas } = useCatalogoEquipos();
  const crear = useCrearEquipo();
  const actualizar = useActualizarEquipo();
  const guardando = crear.isPending || actualizar.isPending;
  const error = crear.error ?? actualizar.error;

  const [form, setForm] = useState<CrearEquipoInput & { estado?: EstadoEquipo }>({
    nombre: equipo?.nombre ?? '',
    codigoInterno: equipo?.codigoInterno ?? '',
    descripcion: equipo?.descripcion ?? '',
    marcaId: equipo?.marcaId ?? '',
    modeloId: equipo?.modeloId ?? '',
    numeroSerie: equipo?.numeroSerie ?? '',
    ubicacionId: equipo?.ubicacionId ?? '',
    tipoId: equipo?.tipoId ?? '',
    horasUso: equipo?.horasUso ?? undefined,
    fechaAlta: equipo?.fechaAlta?.slice(0, 10) ?? '',
    garantiaHasta: equipo?.garantiaHasta?.slice(0, 10) ?? '',
    estado: equipo?.estado,
    clasificacion: equipo?.clasificacion ?? 'EQUIPO',
  });

  const cambiar = (parcial: Partial<typeof form>) => setForm((f) => ({ ...f, ...parcial }));

  // Los modelos de la marca elegida. Sin marca no se pide nada: la lista de
  // todos los modelos de todas las marcas no le sirve a nadie.
  const modelos = useModelosDeMarca(form.marcaId);
  // Marcas y modelos se cargan desde acá mismo, si se tiene el permiso.
  const puedeCatalogos = usePuede()(P.CATALOGOS_EDITAR);
  const crearMarca = useCrearItemCatalogo('marcas-equipo');
  const crearModelo = useCrearModelo();

  // Los campos vacíos viajan como null (borrar) y no como "": el backend
  // normaliza igual, pero mandar "" ensucia el cuerpo de la request.
  const oNull = (v: string | null | undefined) => (v && v.trim() !== '' ? v.trim() : null);

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const datos = {
      nombre: form.nombre.trim(),
      codigoInterno: oNull(form.codigoInterno),
      descripcion: oNull(form.descripcion),
      marcaId: oNull(form.marcaId),
      modeloId: oNull(form.modeloId),
      numeroSerie: oNull(form.numeroSerie),
      ubicacionId: oNull(form.ubicacionId),
      tipoId: oNull(form.tipoId),
      horasUso: form.horasUso ?? null,
      fechaAlta: oNull(form.fechaAlta),
      garantiaHasta: oNull(form.garantiaHasta),
    };

    if (esEdicion) {
      await actualizar.mutateAsync({ id: equipo.id, ...datos, estado: form.estado });
    } else {
      await crear.mutateAsync(datos);
    }
    alCerrar();
  };

  // Solo los estados a los que se puede llegar desde el actual: el backend
  // rechaza el resto, y ofrecerlos sería prometer algo que no se cumple.
  const estadosPosibles = equipo
    ? [equipo.estado, ...TRANSICIONES_ESTADO[equipo.estado]]
    : ([] as EstadoEquipo[]);

  return (
    <Modal
      titulo={esEdicion ? `Editar ${equipo.nombre}` : 'Nuevo equipo'}
      abierto
      tamano="ancho"
      onCerrar={alCerrar}
    >
      <CuerpoVentana onEnviar={enviar}>
        <GrillaCampos>
          <Campo etiqueta="Nombre *">
            {(p) => (
              <Input
                {...p}
                value={form.nombre}
                onChange={(e) => cambiar({ nombre: e.target.value })}
                required
                maxLength={120}
                autoFocus
                placeholder="Compresor 1"
              />
            )}
          </Campo>

          {/* Una categoria por encima del tipo: una prensa es un EQUIPO de
              tipo "Prensa"; una amoladora es una HERRAMIENTA. Las
              herramientas chicas y de consumo van al paniol como material. */}
          <Campo etiqueta="Qué es">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={form.clasificacion}
                onChange={(e) => cambiar({ clasificacion: e.target.value as ClasificacionEquipo })}
              >
                {CLASIFICACIONES_EQUIPO.map((c) => (
                  <NativeSelectOption key={c} value={c}>
                    {ETIQUETA_CLASIFICACION[c]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Código interno">
            {(p) => (
              <Input
                {...p}
                value={form.codigoInterno ?? ''}
                onChange={(e) => cambiar({ codigoInterno: e.target.value })}
                maxLength={40}
                placeholder="COMP-01"
              />
            )}
          </Campo>
        </GrillaCampos>

        <GrillaCampos>
          <Campo etiqueta="Ubicación">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={form.ubicacionId ?? ''}
                onChange={(e) => cambiar({ ubicacionId: e.target.value })}
              >
                <NativeSelectOption value="">Sin ubicación</NativeSelectOption>
                {(ubicaciones.data ?? []).map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {u.nombre}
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
                value={form.tipoId ?? ''}
                onChange={(e) => cambiar({ tipoId: e.target.value })}
              >
                <NativeSelectOption value="">Sin tipo</NativeSelectOption>
                {(tipos.data ?? []).map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {esEdicion && (
            <Campo
              etiqueta="Estado"
              ayuda={
                equipo.estado === 'DADO_DE_BAJA' && 'Un equipo dado de baja no vuelve a otro estado.'
              }
            >
              {(p) => (
                <NativeSelect
                  {...p}
                  className="w-full"
                  value={form.estado ?? equipo.estado}
                  onChange={(e) => cambiar({ estado: e.target.value as EstadoEquipo })}
                >
                  {estadosPosibles.map((e) => (
                    <NativeSelectOption key={e} value={e}>
                      {ETIQUETA_ESTADO_EQUIPO[e]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          )}
        </GrillaCampos>

        <GrillaCampos>
          <CampoCompuesto etiqueta="Marca">
            <SelectConAlta
              etiqueta="Marca"
              valor={form.marcaId ?? ''}
              vacio="Sin marca"
              textoAgregar="+ Agregar marca…"
              puedeAgregar={puedeCatalogos}
              opciones={(marcas.data ?? []).filter((m) => m.activo || m.id === form.marcaId)}
              // Cambiar de marca vacía el modelo: el que estaba elegido
              // pertenece a la marca anterior y no existe en la nueva.
              onCambio={(id) => cambiar({ marcaId: id, modeloId: '' })}
              onAgregar={async (nombre) => (await crearMarca.mutateAsync({ nombre })).id}
            />
          </CampoCompuesto>
          <CampoCompuesto etiqueta="Modelo">
            <SelectConAlta
              etiqueta="Modelo"
              masculino
              valor={form.modeloId ?? ''}
              vacio={form.marcaId ? 'Sin modelo' : 'Elegí la marca'}
              textoAgregar="+ Agregar modelo…"
              puedeAgregar={puedeCatalogos && Boolean(form.marcaId)}
              disabled={!form.marcaId}
              title={form.marcaId ? undefined : 'Elegí primero la marca'}
              opciones={(modelos.data ?? []).filter((m) => m.activo || m.id === form.modeloId)}
              onCambio={(id) => cambiar({ modeloId: id })}
              onAgregar={async (nombre) =>
                (await crearModelo.mutateAsync({ marcaId: form.marcaId as string, nombre })).id
              }
            />
          </CampoCompuesto>
          <Campo etiqueta="N° de serie">
            {(p) => (
              <Input
                {...p}
                value={form.numeroSerie ?? ''}
                onChange={(e) => cambiar({ numeroSerie: e.target.value })}
              />
            )}
          </Campo>
        </GrillaCampos>

        <GrillaCampos>
          <Campo etiqueta="Horas de uso">
            {(p) => (
              <CampoNumero
                {...p}
                min={0}
                step="0.1"
                placeholder="opcional"
                valor={form.horasUso ?? undefined}
                onCambio={(v) => cambiar({ horasUso: v })}
              />
            )}
          </Campo>
          <Campo etiqueta="Fecha de alta">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.fechaAlta ?? ''}
                onChange={(e) => cambiar({ fechaAlta: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Garantía hasta">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.garantiaHasta ?? ''}
                onChange={(e) => cambiar({ garantiaHasta: e.target.value })}
              />
            )}
          </Campo>
        </GrillaCampos>

        <Campo etiqueta="Descripción">
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              value={form.descripcion ?? ''}
              onChange={(e) => cambiar({ descripcion: e.target.value })}
              placeholder="Para qué se usa, particularidades, dónde está exactamente…"
            />
          )}
        </Campo>

        {error && <MensajeError error={error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear equipo'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
