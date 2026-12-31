import { Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useCategorias, useCrearCategoria } from '@/api/categorias';
import { useCrearMaterial } from '@/api/materiales';
import { useUnidadesMedida } from '@/api/unidadesMedida';
import { apiRequest } from '@/lib/apiClient';
import type { RespuestaPaginada } from '@/tipos/comunes';
import { AccionesVentana, Campo, CuerpoVentana, Nota } from './Campos';
import { MensajeError } from './Estados';
import { Modal } from './Modal';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import type { Material } from '@/tipos/material';

/**
 * El nombre que trae el rechazo «Ya existe un material llamado "X". Usá ese…».
 *
 * Hasta el `". Usá` y no hasta la primera comilla: medio catálogo va en
 * pulgadas («Union doble 1"») y el nombre corta mal.
 */
function nombreRepetido(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  return /Ya existe un material llamado "(.+)"\. Usá ese/.exec(error.message)?.[1] ?? null;
}

/**
 * Alta rápida de un material desde donde haga falta elegir uno.
 *
 * Nace de la orden de compra: es normal comprar algo que nunca se compró, y
 * mandar a la persona a la pantalla de Materiales le haría perder la orden que
 * venía cargando.
 *
 * Pide solo lo indispensable —nombre, categoría y unidad—. El stock mínimo y
 * las notas se completan después desde la ficha; exigirlos acá sería frenar a
 * alguien que está en el medio de otra tarea.
 */
export function NuevoMaterialRapido({
  nombreInicial,
  onCreado,
  onCerrar,
}: {
  /** El texto que se buscó y no apareció: casi siempre es el nombre buscado. */
  nombreInicial: string;
  onCreado: (material: Material) => void;
  onCerrar: () => void;
}) {
  const { data: categorias } = useCategorias();
  const { data: unidades } = useUnidadesMedida(true);
  const crear = useCrearMaterial();
  const crearCategoria = useCrearCategoria();

  const [nombre, setNombre] = useState(nombreInicial);
  const [categoriaId, setCategoriaId] = useState('');
  const [unidadId, setUnidadId] = useState('');
  const [modoNuevaCat, setModoNuevaCat] = useState(false);
  const [nombreCat, setNombreCat] = useState('');
  const [usandoExistente, setUsandoExistente] = useState(false);
  const [errorExistente, setErrorExistente] = useState<string | null>(null);

  /**
   * El material ya existe: casi siempre porque se creó en un intento anterior
   * que la persona no vio terminar. En vez de mandarla a buscarlo, se le
   * ofrece usarlo ahí mismo, igual que si lo acabara de crear.
   */
  const repetido = nombreRepetido(crear.error);
  const usarExistente = async (nombreExistente: string) => {
    setUsandoExistente(true);
    setErrorExistente(null);
    try {
      const encontrados = await apiRequest<RespuestaPaginada<Material>>('/materiales', {
        query: { buscar: nombreExistente, limite: 20, mostrar: 'todos' },
      });
      const existente = encontrados.datos.find((m) => m.nombre === nombreExistente);
      if (!existente) {
        setErrorExistente('No se encontró ese material. Buscalo por nombre en el combo.');
      } else if (!existente.activo) {
        setErrorExistente(
          `«${existente.nombre}» está desactivado. Reactivalo desde Materiales para poder usarlo.`,
        );
      } else {
        onCreado(existente);
      }
    } catch (error) {
      setErrorExistente(error instanceof Error ? error.message : 'No se pudo traer el material.');
    } finally {
      setUsandoExistente(false);
    }
  };

  const crearNuevaCategoria = () => {
    const limpio = nombreCat.trim();
    if (!limpio) return;
    crearCategoria.mutate(limpio, {
      onSuccess: (cat) => {
        setCategoriaId(cat.id); // queda elegida
        setNombreCat('');
        setModoNuevaCat(false);
      },
    });
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const material = await crear.mutateAsync({
        nombre: nombre.trim(),
        categoriaId,
        unidadId,
      });
      onCreado(material);
    } catch {
      // El rechazo ya se muestra desde `crear.error` (y si es un nombre
      // repetido, con la opción de usar el que existe). Sin este catch quedaba
      // una excepción suelta en el navegador.
    }
  };

  return (
    <Modal titulo="Nuevo material" abierto onCerrar={onCerrar}>
      <CuerpoVentana onEnviar={enviar}>
        <Nota>
          Se crea con stock 0. El stock se carga después con un movimiento o al recibir la orden.
        </Nota>

        <Campo etiqueta="Nombre *">
          {(p) => (
            <Input
              {...p}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              minLength={2}
              autoFocus
            />
          )}
        </Campo>

        <Campo etiqueta="Categoría *">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              required
              disabled={modoNuevaCat}
            >
              <NativeSelectOption value="">Elegí una categoría…</NativeSelectOption>
              {(categorias ?? []).map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>

        {modoNuevaCat ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Input
                autoFocus
                className="w-auto min-w-0 flex-[1_1_12rem]"
                aria-label="Nombre de la nueva categoría"
                placeholder="Nombre de la nueva categoría"
                value={nombreCat}
                onChange={(e) => setNombreCat(e.target.value)}
                onKeyDown={(e) => {
                  // Enter acá crearía la orden entera si no se frena.
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    crearNuevaCategoria();
                  }
                }}
              />
              <Button
                className="max-sm:h-11 max-sm:flex-1"
                onClick={crearNuevaCategoria}
                disabled={crearCategoria.isPending}
              >
                {crearCategoria.isPending ? '…' : 'Crear'}
              </Button>
              <Button
                variant="outline"
                className="max-sm:h-11 max-sm:flex-1"
                onClick={() => setModoNuevaCat(false)}
              >
                Cancelar
              </Button>
            </div>
            {crearCategoria.error && <MensajeError error={crearCategoria.error} />}
          </>
        ) : (
          <Button
            variant="ghost"
            className="-mt-2 self-start text-primary max-sm:h-11"
            onClick={() => setModoNuevaCat(true)}
          >
            <Plus aria-hidden />
            Crear una categoría nueva
          </Button>
        )}

        <Campo etiqueta="Unidad *">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={unidadId}
              onChange={(e) => setUnidadId(e.target.value)}
              required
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

        {repetido ? (
          <Alert variant="aviso">
            <TriangleAlert aria-hidden />
            <AlertDescription className="flex flex-col items-start gap-3">
              <div>
                Ya existe un material llamado <strong>«{repetido}»</strong>. Es el mismo: usá ese,
                así el stock queda en una sola ficha.
              </div>
              <Button
                className="h-auto min-h-9 py-1.5 text-left whitespace-normal max-sm:min-h-11"
                disabled={usandoExistente}
                onClick={() => usarExistente(repetido)}
              >
                {usandoExistente ? 'Trayéndolo…' : `Usar «${repetido}»`}
              </Button>
              {errorExistente && <div className="font-medium text-destructive">{errorExistente}</div>}
            </AlertDescription>
          </Alert>
        ) : (
          crear.error && <MensajeError error={crear.error} />
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending}>
            {crear.isPending ? 'Creando…' : 'Crear y usar'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
