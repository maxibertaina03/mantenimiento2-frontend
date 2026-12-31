import { X } from 'lucide-react';
import { useCategorias } from '@/api/categorias';
import { useUnidadesMedida } from '@/api/unidadesMedida';
import { useEstanterias } from '@/api/estanterias';
import { CampoNumero } from './CampoNumero';
import { Campo, Casilla } from './Campos';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import type { FiltrosMateriales as Filtros } from '@/api/materiales';

/** Cuántos filtros están puestos: sirve para avisar que el listado está acotado. */
export function contarFiltros(f: Filtros): number {
  return [
    f.categoriaId,
    f.unidadId,
    f.stockMin,
    f.stockMax,
    f.bajoStock || undefined,
    f.sinUnidad || undefined,
    // 'activos' es lo normal, no cuenta como filtro puesto.
    f.mostrar && f.mostrar !== 'activos' ? f.mostrar : undefined,
    f.estanteriaId,
    f.sinUbicacion || undefined,
  ].filter((v) => v !== undefined && v !== '').length;
}

/**
 * Filtros del listado de materiales.
 *
 * El filtrado y el orden los resuelve el backend, no el navegador: son 870
 * materiales y traerlos todos para ordenarlos acá rompería la paginación —
 * ordenaría solo la página que se está viendo.
 */
export function FiltrosMateriales({
  filtros,
  onCambio,
}: {
  filtros: Filtros;
  onCambio: (f: Filtros) => void;
}) {
  const { data: categorias } = useCategorias();
  const { data: unidades } = useUnidadesMedida();
  const { data: estanterias } = useEstanterias();

  const cambiar = (parcial: Partial<Filtros>) => onCambio({ ...filtros, ...parcial });
  const puestos = contarFiltros(filtros);

  return (
    <Card className="mb-4 [--card-spacing:--spacing(4)]">
      <CardContent>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))] items-end gap-3 max-sm:grid-cols-2">
          <Campo etiqueta="Categoría">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.categoriaId ?? ''}
                onChange={(e) => cambiar({ categoriaId: e.target.value || undefined })}
              >
                <NativeSelectOption value="">Todas</NativeSelectOption>
                {(categorias ?? []).map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {c.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Unidad">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.sinUnidad ? 'SIN' : (filtros.unidadId ?? '')}
                onChange={(e) => {
                  const v = e.target.value;
                  // Son excluyentes: pedir una unidad Y "sin unidad" a la vez
                  // devolvería siempre vacío sin explicar por qué.
                  cambiar(
                    v === 'SIN'
                      ? { sinUnidad: true, unidadId: undefined }
                      : { sinUnidad: false, unidadId: v || undefined },
                  );
                }}
              >
                <NativeSelectOption value="">Todas</NativeSelectOption>
                {(unidades ?? []).map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {u.nombre} ({u.simbolo})
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value="SIN">— Sin unidad cargada —</NativeSelectOption>
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Stock desde">
            {(p) => (
              <CampoNumero
                {...p}
                min={0}
                step="0.001"
                placeholder="cualquiera"
                valor={filtros.stockMin}
                onCambio={(v) => cambiar({ stockMin: v })}
              />
            )}
          </Campo>

          <Campo etiqueta="Stock hasta">
            {(p) => (
              <CampoNumero
                {...p}
                min={0}
                step="0.001"
                placeholder="cualquiera"
                valor={filtros.stockMax}
                onCambio={(v) => cambiar({ stockMax: v })}
              />
            )}
          </Campo>

          <Campo etiqueta="Estantería">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.estanteriaId ?? ''}
                onChange={(e) => cambiar({ estanteriaId: e.target.value || undefined })}
              >
                <NativeSelectOption value="">Todas</NativeSelectOption>
                {(estanterias ?? []).map((e) => (
                  <NativeSelectOption key={e.id} value={e.id}>
                    {e.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Mostrar">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.mostrar ?? 'activos'}
                onChange={(e) => cambiar({ mostrar: e.target.value as Filtros['mostrar'] })}
              >
                <NativeSelectOption value="activos">Solo los que están en uso</NativeSelectOption>
                <NativeSelectOption value="inactivos">Solo los fuera de circulación</NativeSelectOption>
                <NativeSelectOption value="todos">Todos</NativeSelectOption>
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Ordenar por">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.ordenarPor ?? 'nombre'}
                onChange={(e) => cambiar({ ordenarPor: e.target.value as Filtros['ordenarPor'] })}
              >
                <NativeSelectOption value="nombre">Nombre</NativeSelectOption>
                <NativeSelectOption value="stock">Stock</NativeSelectOption>
                <NativeSelectOption value="categoria">Categoría</NativeSelectOption>
                <NativeSelectOption value="unidad">Unidad</NativeSelectOption>
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Orden">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={filtros.direccion ?? 'asc'}
                onChange={(e) => cambiar({ direccion: e.target.value as 'asc' | 'desc' })}
              >
                <NativeSelectOption value="asc">Ascendente (menor primero)</NativeSelectOption>
                <NativeSelectOption value="desc">Descendente (mayor primero)</NativeSelectOption>
              </NativeSelect>
            )}
          </Campo>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Casilla
            etiqueta="Solo los que están bajo su stock mínimo"
            marcada={filtros.bajoStock ?? false}
            onCambio={(bajoStock) => cambiar({ bajoStock })}
          />
          <Casilla
            etiqueta="Solo los que todavía no tienen ubicación"
            marcada={filtros.sinUbicacion ?? false}
            onCambio={(sinUbicacion) => cambiar({ sinUbicacion })}
          />
          {puestos > 0 && (
            <Button
              variant="outline"
              className="max-sm:h-11 max-sm:w-full sm:ml-auto"
              onClick={() => onCambio({ buscar: filtros.buscar })}
            >
              <X aria-hidden />
              Limpiar filtros ({puestos})
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
