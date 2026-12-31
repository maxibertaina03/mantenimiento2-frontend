import { useState } from 'react';
import { useCategorias, useCrearCategoria } from '@/api/categorias';
import { useActualizarMaterial, useCrearMaterial } from '@/api/materiales';
import { useUnidadesMedida } from '@/api/unidadesMedida';
import { useEstanterias } from '@/api/estanterias';
import { CampoNumero } from './CampoNumero';
import { AccionesVentana, Campo, CuerpoVentana, GrillaCampos, Nota } from './Campos';
import { MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { SelectorCatalogo } from './SelectorCatalogo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import type { CrearMaterialInput, Material } from '@/tipos/material';

/**
 * Alta y edición de un material.
 *
 * Vive acá y no adentro del listado porque lo usan dos pantallas: el listado,
 * para crear y editar, y la ficha, para editar el material que se está mirando.
 * Quien escanea el QR de un estante cae en la ficha, y ahí tiene que poder
 * corregir el stock mínimo o las notas sin volver al listado a buscarlo.
 */
export function FormularioMaterial({
  onListo,
  material,
}: {
  onListo: () => void;
  /** Si viene, el formulario edita ese material en vez de crear uno nuevo. */
  material?: Material;
}) {
  const esEdicion = material !== undefined;
  const { data: categorias } = useCategorias();
  // soloActivas: las unidades dadas de baja no se ofrecen para cargar nuevas.
  const { data: unidades } = useUnidadesMedida(true);
  // soloActivas: las estanterías dadas de baja no se ofrecen para ubicar nuevas.
  const { data: estanterias } = useEstanterias(true);
  const crear = useCrearMaterial();
  const actualizar = useActualizarMaterial(material?.id ?? '');
  const crearCategoria = useCrearCategoria();
  const guardando = crear.isPending || actualizar.isPending;
  const errorGuardar = crear.error ?? actualizar.error;
  const [form, setForm] = useState<CrearMaterialInput>({
    nombre: material?.nombre ?? '',
    categoriaId: material?.categoriaId ?? '',
    unidadId: material?.unidadId ?? '',
    stockMinimo: material?.stockMinimo ?? 0,
    estanteriaId: material?.estanteriaId ?? null,
    fila: material?.fila ?? null,
    notas: material?.notas ?? undefined,
  });

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const datos = { ...form, stockMinimo: Number(form.stockMinimo) || 0 };
    if (esEdicion) await actualizar.mutateAsync(datos);
    else await crear.mutateAsync(datos);
    onListo();
  };

  return (
    <CuerpoVentana onEnviar={enviar}>
      {errorGuardar && <MensajeError error={errorGuardar} />}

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

      <SelectorCatalogo
        id="categoria-material"
        etiqueta="Categoría"
        placeholder="Elegí una categoría"
        placeholderNuevo="Nombre de la nueva categoría"
        requerido
        valor={form.categoriaId}
        opciones={categorias ?? []}
        onCambiar={(categoriaId) => setForm((f) => ({ ...f, categoriaId }))}
        creando={crearCategoria.isPending}
        onCrear={async (nombre) => (await crearCategoria.mutateAsync(nombre)).id}
      />

      <GrillaCampos>
        {/* Desplegable del catálogo, no texto libre: si cada uno escribiera la
            suya, "lt", "Lt" y "litros" volverían a ser tres unidades y los
            reportes por unidad no cerrarían. */}
        <Campo etiqueta="Unidad *">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              required
              value={form.unidadId}
              onChange={(e) => setForm({ ...form, unidadId: e.target.value })}
            >
              <NativeSelectOption value="">Elegí una unidad…</NativeSelectOption>
              {(unidades ?? []).map((u) => (
                <NativeSelectOption key={u.id} value={u.id}>
                  {u.nombre} ({u.simbolo})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Stock mínimo" ayuda="Umbral de alerta.">
          {(p) => (
            <CampoNumero
              {...p}
              min={0}
              step="0.001"
              valor={form.stockMinimo}
              onCambio={(v) => setForm({ ...form, stockMinimo: v })}
            />
          )}
        </Campo>
      </GrillaCampos>

      <TituloSeccion>Dónde está guardado</TituloSeccion>
      <Nota>Opcional. Sirve para encontrarlo en el depósito sin dar vueltas.</Nota>

      <GrillaCampos>
        <Campo etiqueta="Estantería">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={form.estanteriaId ?? ''}
              onChange={(e) =>
                // Sin estantería no hay fila: una fila sola no ubica nada, y el
                // servidor lo rechaza igual.
                setForm({
                  ...form,
                  estanteriaId: e.target.value || null,
                  fila: e.target.value ? form.fila : null,
                })
              }
            >
              <NativeSelectOption value="">Sin ubicar</NativeSelectOption>
              {(estanterias ?? [])
                .filter((es) => es.activo || es.id === form.estanteriaId)
                .map((es) => (
                  <NativeSelectOption key={es.id} value={es.id}>
                    {es.nombre}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo
          etiqueta="Fila"
          ayuda={!form.estanteriaId && 'Elegí primero la estantería.'}
        >
          {(p) => (
            <CampoNumero
              {...p}
              min={1}
              step="1"
              valor={form.fila ?? undefined}
              disabled={!form.estanteriaId}
              onCambio={(v) => setForm({ ...form, fila: v ?? null })}
            />
          )}
        </Campo>
      </GrillaCampos>

      <Nota>El stock inicial es 0. Se carga registrando movimientos.</Nota>

      <AccionesVentana>
        <Button variant="outline" onClick={onListo}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear material'}
        </Button>
      </AccionesVentana>
    </CuerpoVentana>
  );
}
