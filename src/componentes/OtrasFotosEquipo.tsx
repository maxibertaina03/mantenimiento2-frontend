import { cn } from 'cn';
import { Camera, Pencil, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  MAXIMO_FOTOS_POR_EQUIPO,
  useBorrarFotoDeEquipo,
  useDescribirFoto,
  useFotosDeEquipo,
  useSubirFotoDeEquipo,
  useUsarComoPrincipal,
  type FotoDeEquipo,
} from '@/api/fotos';
import { comprimirImagen } from '@/lib/comprimirImagen';
import { P, usePuede } from '@/lib/permisos';
import { confirmar } from '@/lib/confirmar';
import { MensajeError } from './Estados';
import { SelectorArchivo } from './SelectorArchivo';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { VisorFoto } from './VisorFoto';

/**
 * Una chapa característica se lee, no se mira: hay que distinguir un 3 de un 8
 * en la potencia o el número de serie. Por eso estas fotos se achican menos
 * que la principal.
 */
const COMPRESION = { lado: 2400, calidad: 0.85 };

const SUGERENCIAS = ['Chapa característica', 'Placa del motor', 'Tablero', 'Vista de atrás'];

/**
 * Las otras fotos de un equipo, además de la principal: la chapa con los
 * datos, el tablero, lo que haga falta tener a mano.
 *
 * Tocar una la abre grande. Cualquiera puede pasar a ser la principal, y la
 * que era principal queda acá: no se pierde ninguna.
 */
export function OtrasFotosEquipo({
  equipoId,
  nombreEquipo,
  almacenDisponible,
}: {
  equipoId: string;
  nombreEquipo: string;
  almacenDisponible: boolean;
}) {
  const puedeEditar = usePuede()(P.EQUIPOS_EDITAR);
  const fotos = useFotosDeEquipo(equipoId);
  const subir = useSubirFotoDeEquipo(equipoId);
  const describir = useDescribirFoto(equipoId);
  const principal = useUsarComoPrincipal(equipoId);
  const borrar = useBorrarFotoDeEquipo(equipoId);

  const [descripcion, setDescripcion] = useState('');
  const [progreso, setProgreso] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [viendo, setViendo] = useState<FotoDeEquipo | null>(null);
  const [editando, setEditando] = useState<{
    id: string;
    texto: string;
  } | null>(null);

  const lista = fotos.data ?? [];
  if (!almacenDisponible && lista.length === 0) return null;

  const titulo = (f: FotoDeEquipo) => f.descripcion ?? `Foto de ${nombreEquipo}`;
  const lugar = MAXIMO_FOTOS_POR_EQUIPO - lista.length;

  const elegir = async (archivos: File[]) => {
    setErrorLocal(null);
    const aSubir = archivos.slice(0, lugar);
    try {
      for (const [i, archivo] of aSubir.entries()) {
        setProgreso(aSubir.length > 1 ? `Subiendo ${i + 1} de ${aSubir.length}…` : 'Subiendo…');
        const img = await comprimirImagen(archivo, COMPRESION);
        await subir.mutateAsync({
          imagenBase64: img.base64,
          nombreArchivo: img.nombreArchivo,
          descripcion: descripcion.trim() || undefined,
        });
      }
      setDescripcion('');
      if (archivos.length > aSubir.length) {
        setErrorLocal(
          `Se subieron ${aSubir.length}; el máximo son ${MAXIMO_FOTOS_POR_EQUIPO} por equipo.`,
        );
      }
    } catch (error) {
      setErrorLocal(error instanceof Error ? error.message : 'No se pudo procesar la imagen.');
    } finally {
      setProgreso(null);
    }
  };

  const guardarDescripcion = async () => {
    if (!editando) return;
    await describir.mutateAsync({
      id: editando.id,
      descripcion: editando.texto,
    });
    setEditando(null);
  };

  const quitar = async (f: FotoDeEquipo) => {
    if (!(await confirmar({
      titulo: `¿Borrar la foto «${titulo(f)}»?`,
      aceptar: 'Borrar',
      peligro: true,
    }))) return;
    borrar.mutate(f.id);
  };

  const error = subir.error ?? describir.error ?? principal.error ?? borrar.error;

  return (
    <div data-slot="otras-fotos" className="grid gap-3">
      <span className="text-sm font-medium">
        Más fotos
        <span className="font-normal text-muted-foreground"> · la chapa con los datos, el tablero…</span>
      </span>

      {lista.length > 0 && (
        <ul
          data-slot="galeria"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3 max-sm:grid-cols-1"
        >
          {lista.map((f) => (
            <li key={f.id} className="flex min-w-0 flex-col gap-1.5">
              <button
                type="button"
                data-slot="foto"
                className="block cursor-zoom-in overflow-hidden rounded-lg border bg-background outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={() => setViendo(f)}
                aria-label={`Ver grande: ${titulo(f)}`}
              >
                <img
                  src={f.url}
                  alt={titulo(f)}
                  className="block aspect-4/3 w-full object-cover"
                  loading="lazy"
                />
              </button>

              {editando?.id === f.id ? (
                <form
                  data-slot="editar-foto"
                  className="flex flex-wrap gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void guardarDescripcion();
                  }}
                >
                  <Input
                    aria-label="Qué se ve en la foto"
                    list="sugerencias-foto"
                    maxLength={100}
                    autoFocus
                    value={editando.texto}
                    onChange={(e) => setEditando({ id: f.id, texto: e.target.value })}
                    onKeyDown={(e) => e.key === 'Escape' && setEditando(null)}
                  />
                  <Button type="submit" size="sm" className="max-sm:h-11" disabled={describir.isPending}>
                    Guardar
                  </Button>
                </form>
              ) : (
                <span
                  className={cn('text-sm wrap-anywhere', !f.descripcion && 'text-muted-foreground')}
                >
                  {f.descripcion ?? 'Sin descripción'}
                </span>
              )}

              {puedeEditar && editando?.id !== f.id && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground max-sm:size-11"
                    title="Escribir qué se ve"
                    aria-label={`Escribir qué se ve en ${titulo(f)}`}
                    onClick={() => setEditando({ id: f.id, texto: f.descripcion ?? '' })}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground max-sm:h-11"
                    title="Que sea la foto de la lista. La que está ahora queda acá."
                    disabled={principal.isPending}
                    onClick={() => principal.mutate(f.id)}
                  >
                    <Star aria-hidden />
                    Principal
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon-sm"
                    className="ml-auto bg-transparent text-muted-foreground hover:text-destructive max-sm:size-11"
                    aria-label={`Borrar ${titulo(f)}`}
                    title="Borrar"
                    disabled={borrar.isPending}
                    onClick={() => quitar(f)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {puedeEditar && almacenDisponible && lugar > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-auto min-w-0 flex-[1_1_13.75rem]"
            aria-label="Qué se ve en la foto nueva"
            placeholder="¿Qué se ve? Ej: Chapa característica"
            list="sugerencias-foto"
            maxLength={100}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
          <SelectorArchivo
            accept="image/*"
            icono={<Camera />}
            compacto
            multiple
            titulo="Agregar fotos"
            ayuda="La chapa con los datos, el tablero… Se puede elegir varias."
            ocupado={progreso}
            onElegir={elegir}
          />
        </div>
      )}

      <datalist id="sugerencias-foto">
        {SUGERENCIAS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {errorLocal && (
        <Alert variant="error">
          <AlertDescription>{errorLocal}</AlertDescription>
        </Alert>
      )}
      {error && <MensajeError error={error} />}
      {viendo && (
        <VisorFoto url={viendo.url} titulo={titulo(viendo)} alCerrar={() => setViendo(null)} />
      )}
    </div>
  );
}
