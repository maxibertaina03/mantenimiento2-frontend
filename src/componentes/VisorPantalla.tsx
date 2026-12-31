import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Button } from './ui/button';
import { Dialog, DialogOverlay, DialogPortal } from './ui/dialog';

/**
 * Algo para mirar a pantalla completa: una foto, el logo. Se cierra tocando en
 * cualquier lado, con la ✕ o con Escape.
 *
 * Escape se atrapa antes que nadie: si no, además de cerrar esto cerraría lo
 * de abajo (el buscador, o la ventana con lo que se estaba cargando).
 */
export function VisorPantalla({
  etiqueta,
  alCerrar,
  children,
}: {
  /** Qué se está mirando, para los lectores de pantalla. */
  etiqueta: string;
  alCerrar: () => void;
  children: ReactNode;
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
          aria-label={etiqueta}
          aria-labelledby={undefined}
          className="fixed inset-0 z-100 flex cursor-zoom-out items-center justify-center p-4 outline-none"
          onClick={(e) => {
            e.stopPropagation();
            alCerrar();
          }}
        >
          {children}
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
