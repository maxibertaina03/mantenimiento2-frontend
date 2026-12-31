import { FileText, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  MAXIMO_BYTES_MANUAL,
  useBorrarManual,
  useEnlaceManual,
  useManuales,
  useSubirManual,
  type Manual,
} from '@/api/manuales';
import { formatearFecha } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { confirmar } from '@/lib/confirmar';
import { BotonArchivo } from './BotonArchivo';
import { Nota } from './Campos';
import { Lista, Renglon } from './Datos';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';

const pesa = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Los manuales en PDF de un equipo o una herramienta: el de uso, el de
 * servicio, el despiece. Para tenerlos a mano frente a la máquina, desde el
 * celular, sin ir a buscar la carpeta.
 */
export function ManualesEquipo({ equipoId }: { equipoId: string }) {
  const puede = usePuede();
  const puedeSubir = puede(P.EQUIPOS_EDITAR);

  const { data, isLoading, error } = useManuales(equipoId);
  const subir = useSubirManual(equipoId);
  const borrar = useBorrarManual(equipoId);
  const enlace = useEnlaceManual();

  const [aviso, setAviso] = useState<string | null>(null);

  const manuales = data?.manuales ?? [];
  // Si el servidor no tiene dónde guardar archivos, no se ofrece subir: prometer
  // algo que va a fallar es peor que no ofrecerlo.
  const disponible = data?.disponible ?? false;

  const alElegir = async (archivo: File) => {
    setAviso(null);
    try {
      // Se avisa antes de subir: un PDF de 40 MB tarda en subir desde el
      // celular, y enterarse recién al final de que no entraba es peor.
      if (!archivo.name.toLowerCase().endsWith('.pdf')) {
        setAviso('El manual tiene que ser un PDF.');
        return;
      }
      if (archivo.size > MAXIMO_BYTES_MANUAL) {
        setAviso(
          `El PDF pesa ${pesa(archivo.size)} y el máximo son 25 MB. ` +
            'Si es un escaneo, probá guardarlo con menos calidad.',
        );
        return;
      }
      await subir.mutateAsync(archivo);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo subir el manual.');
    }
  };

  const abrir = async (m: Manual) => {
    setAviso(null);
    // La pestaña se abre YA, en el mismo toque, y después se le carga el
    // enlace. Si se abriera recién cuando llega el enlace, el navegador del
    // celular lo toma como una ventana que nadie pidió y la bloquea.
    const pestania = window.open('', '_blank');
    // Que la pestaña nueva no pueda tocar la del sistema.
    if (pestania) pestania.opener = null;
    try {
      const { url } = await enlace.mutateAsync({ equipoId, id: m.id });
      if (pestania) pestania.location.href = url;
      else window.location.href = url;
    } catch {
      pestania?.close();
      setAviso('No se pudo abrir el manual. Probá de nuevo.');
    }
  };

  const quitar = async (m: Manual) => {
    if (!(await confirmar({
      titulo: `¿Borrar el manual "${m.nombre}"?`,
      detalle: 'El archivo se elimina y no se recupera.',
      aceptar: 'Borrar',
      peligro: true,
    }))) {
      return;
    }
    setAviso(null);
    try {
      await borrar.mutateAsync(m.id);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo borrar el manual.');
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>Manuales</TituloSeccion>
        {puedeSubir && disponible && (
          <BotonArchivo
            accept="application/pdf,.pdf"
            disabled={subir.isPending}
            onElegir={(archivo) => void alElegir(archivo)}
          >
            <Plus aria-hidden />
            {subir.isPending ? 'Subiendo…' : 'Subir manual (PDF)'}
          </BotonArchivo>
        )}
      </div>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {!isLoading && manuales.length === 0 && (
        <Nota>
          {disponible
            ? 'Todavía no tiene ningún manual cargado.'
            : 'La carga de manuales no está configurada en el servidor.'}
        </Nota>
      )}

      {manuales.length > 0 && (
        <Lista>
          {manuales.map((m) => (
            <Renglon key={m.id} className="flex-wrap gap-x-4 gap-y-2">
              <span className="flex min-w-0 flex-[1_1_12rem] items-start gap-2.5">
                <FileText className="mt-0.5 size-4 flex-none text-primary" aria-hidden />
                <span className="min-w-0 wrap-anywhere">
                  <strong>{m.nombre}</strong>
                  <span className="block text-xs text-muted-foreground">
                    {pesa(m.tamanoBytes)} · {formatearFecha(m.subidoEn)}
                    {m.subidoPor ? ` · ${m.subidoPor}` : ''}
                  </span>
                </span>
              </span>
              <span className="flex gap-2 max-sm:w-full max-sm:*:h-11 max-sm:*:flex-1">
                <Button
                  variant="outline"
                  className="bg-card"
                  title={`Abrir ${m.nombre}`}
                  disabled={enlace.isPending}
                  onClick={() => abrir(m)}
                >
                  Abrir
                </Button>
                {puedeSubir && (
                  <Button
                    variant="destructive"
                    title={`Borrar ${m.nombre}`}
                    disabled={borrar.isPending}
                    onClick={() => quitar(m)}
                  >
                    Borrar
                  </Button>
                )}
              </span>
            </Renglon>
          ))}
        </Lista>
      )}

      {aviso && (
        <Alert variant="error">
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}
    </>
  );
}
