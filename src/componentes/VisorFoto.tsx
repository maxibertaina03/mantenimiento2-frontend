import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from './ui/button';
import { Dialog, DialogOverlay, DialogPortal } from './ui/dialog';

/**
 * Una foto a pantalla completa. Se cierra tocando en cualquier lado, con la ✕
 * o con Escape.
 *
 * Escape se atrapa antes que nadie: si no, además de cerrar la foto cerraría
 * lo de abajo (el buscador, o la ventana con lo que se estaba cargando).
 */
export function VisorFoto({
  url,
  titulo,
  alCerrar,
}: {
  url: string;
  titulo: string;
  alCerrar: () => void;
}) {
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      alCerrar();
    };
    window.addEventListener('keydown', alPresionar, true);
    return () => window.removeEventListener('keydown', alPresionar, true);
  }, [alCerrar]);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogPortal>
        <DialogOverlay forceRender className="z-100 bg-black/80" />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          aria-label={`Foto de ${titulo}`}
          aria-labelledby={undefined}
          className="fixed inset-0 z-100 flex cursor-zoom-out items-center justify-center p-4 outline-none"
          onClick={(e) => {
            e.stopPropagation();
            alCerrar();
          }}
        >
          <figure data-slot="visor-foto" className="grid justify-items-center gap-2.5">
            <img
              src={url}
              alt={titulo}
              className="max-h-[80vh] max-w-[min(92vw,1100px)] rounded-lg bg-card object-contain"
            />
            <figcaption className="text-center font-semibold text-white">{titulo}</figcaption>
          </figure>
          <Button
            variant="outline"
            size="icon"
            className="absolute top-3 right-3 rounded-full max-sm:size-11"
            aria-label="Cerrar"
          >
            <X aria-hidden />
          </Button>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  );
}
