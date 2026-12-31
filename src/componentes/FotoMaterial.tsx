import { Camera } from 'lucide-react';
import { useState } from 'react';
import {
  useCambiarFotoMaterial,
  useFotosDeMaterialesDisponibles,
  useQuitarFotoMaterial,
} from '@/api/materiales';
import { comprimirImagen } from '@/lib/comprimirImagen';
import { P, usePuede } from '@/lib/permisos';
import type { Material } from '@/tipos/material';
import { confirmar } from '@/lib/confirmar';
import { MensajeError } from './Estados';
import { SelectorArchivo } from './SelectorArchivo';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';

/**
 * La foto de un material, para reconocerlo en el estante: hay repuestos que
 * por el nombre solo no se sabe qué son.
 *
 * Igual que la de los equipos, se achica en el navegador antes de subirla.
 * Tocarla la abre en grande.
 */
export function FotoMaterial({ material }: { material: Material }) {
  const puede = usePuede();
  const { data: almacen } = useFotosDeMaterialesDisponibles();
  const cambiar = useCambiarFotoMaterial(material.id);
  const quitar = useQuitarFotoMaterial(material.id);
  const [comprimiendo, setComprimiendo] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const puedeCargar = puede(P.MATERIALES_EDITAR) && almacen?.disponible === true;
  if (!material.fotoUrl && !puedeCargar) return null;

  const elegir = async (archivos: File[]) => {
    const archivo = archivos[0];
    if (!archivo) return;
    setErrorLocal(null);
    setComprimiendo(true);
    try {
      const img = await comprimirImagen(archivo);
      await cambiar.mutateAsync({ imagenBase64: img.base64, nombreArchivo: img.nombreArchivo });
    } catch (error) {
      setErrorLocal(error instanceof Error ? error.message : 'No se pudo procesar la imagen.');
    } finally {
      setComprimiendo(false);
    }
  };

  const sacar = async () => {
    if (await confirmar({
      titulo: '¿Sacarle la foto a este material?',
      aceptar: 'Sacar la foto',
      peligro: true,
    })) quitar.mutate();
  };

  return (
    <div data-slot="foto-material" className="flex flex-col items-start gap-2.5">
      {material.fotoUrl && (
        <a
          data-slot="ver-foto"
          href={material.fotoUrl}
          target="_blank"
          rel="noreferrer"
          title="Ver en grande"
          className="w-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <img
            src={material.fotoUrl}
            alt={material.nombre}
            className="max-h-65 w-full rounded-lg border bg-background object-contain"
          />
        </a>
      )}
      {puedeCargar && (
        <div className="flex flex-wrap items-center gap-2">
          <SelectorArchivo
            accept="image/*"
            icono={<Camera />}
            compacto={Boolean(material.fotoUrl)}
            titulo={material.fotoUrl ? 'Cambiar la foto' : 'Subí una foto del material'}
            ayuda="Para reconocerlo en el estante · desde el celular o la compu, se achica sola"
            ocupado={comprimiendo ? 'Achicando la imagen…' : cambiar.isPending ? 'Subiendo…' : null}
            onElegir={elegir}
          />
          {material.fotoUrl && (
            <Button
              variant="ghost"
              className="text-muted-foreground max-sm:h-11"
              disabled={quitar.isPending}
              onClick={sacar}
            >
              Sacar la foto
            </Button>
          )}
        </div>
      )}
      {errorLocal && (
        <Alert variant="error">
          <AlertDescription>{errorLocal}</AlertDescription>
        </Alert>
      )}
      {cambiar.error && <MensajeError error={cambiar.error} />}
      {quitar.error && <MensajeError error={quitar.error} />}
    </div>
  );
}
