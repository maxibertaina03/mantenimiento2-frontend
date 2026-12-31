import { Camera } from 'lucide-react';
import { useState } from 'react';
import { useCambiarFotoEquipo } from '@/api/equipos';
import { comprimirImagen, formatearBytes } from '@/lib/comprimirImagen';
import { MensajeError } from './Estados';
import { SelectorArchivo } from './SelectorArchivo';
import { Alert, AlertDescription } from './ui/alert';
import type { Equipo } from '@/tipos/equipo';

/**
 * Foto de un equipo, con carga desde el celular o la computadora.
 *
 * La imagen se comprime en el navegador ANTES de subirla: las fotos de la
 * planta son de celular y pesan casi 400 KB de media, que llenarían el giga del
 * plan gratuito de Supabase en poco tiempo. Redimensionadas quedan en una
 * fracción, sin que se note en pantalla.
 */
export function FotoEquipo({ equipo }: { equipo: Equipo }) {
  const cambiar = useCambiarFotoEquipo();
  const [comprimiendo, setComprimiendo] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [ahorro, setAhorro] = useState<string | null>(null);

  const elegir = async (archivos: File[]) => {
    const archivo = archivos[0];
    if (!archivo) return;

    setErrorLocal(null);
    setAhorro(null);
    setComprimiendo(true);
    try {
      const img = await comprimirImagen(archivo);
      await cambiar.mutateAsync({
        id: equipo.id,
        imagenBase64: img.base64,
        nombreArchivo: img.nombreArchivo,
      });
      setAhorro(`${formatearBytes(img.bytesOriginales)} → ${formatearBytes(img.bytesFinales)}`);
    } catch (error) {
      setErrorLocal(error instanceof Error ? error.message : 'No se pudo procesar la imagen.');
    } finally {
      setComprimiendo(false);
    }
  };

  return (
    <div data-slot="foto-equipo" className="grid justify-items-start gap-2.5">
      <span className="text-sm font-medium">Foto</span>

      {equipo.fotoUrl && (
        <img
          src={equipo.fotoUrl}
          alt={equipo.nombre}
          className="block max-h-65 w-full rounded-lg border bg-background object-contain"
          loading="lazy"
        />
      )}

      <SelectorArchivo
        accept="image/*"
        icono={<Camera />}
        compacto={Boolean(equipo.fotoUrl)}
        titulo={equipo.fotoUrl ? 'Cambiar la foto' : 'Subí una foto de la máquina'}
        ayuda="Desde el celular o la computadora · JPG o PNG, se achica sola"
        ocupado={comprimiendo ? 'Achicando la imagen…' : cambiar.isPending ? 'Subiendo…' : null}
        onElegir={elegir}
      />
      {ahorro && (
        <span role="status" className="text-xs text-muted-foreground">
          Subida: {ahorro}
        </span>
      )}
      {errorLocal && (
        <Alert variant="error">
          <AlertDescription>{errorLocal}</AlertDescription>
        </Alert>
      )}
      {cambiar.error && <MensajeError error={cambiar.error} />}
    </div>
  );
}
