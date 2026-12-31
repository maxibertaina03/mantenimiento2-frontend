import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { Label } from '@/componentes/ui/label';
import { preguntas, type Pendiente } from '@/lib/confirmar';

/** Donde se dibujan las preguntas de `confirmar()` y `pedirTexto()`. */
export function Confirmaciones() {
  const [yo] = useState(() => Symbol('confirmaciones'));
  useEffect(() => preguntas.anotar(yo), [yo]);
  const pendiente = useSyncExternalStore(preguntas.suscribir, () => preguntas.para(yo));

  if (!pendiente) return null;
  return <Cartel pendiente={pendiente} />;
}

function Cartel({ pendiente: { pregunta, responder } }: { pendiente: Pendiente }) {
  const [texto, setTexto] = useState('');
  const conTexto = 'etiqueta' in pregunta;
  const cancelar = useRef<HTMLButtonElement>(null);
  const aceptar = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  return (
    <AlertDialog open onOpenChange={(abierto) => !abierto && responder(null)}>
      <AlertDialogContent
        className="max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto"
        // Lo que borra no queda a un Enter de distancia.
        initialFocus={conTexto ? campo : pregunta.peligro ? cancelar : aceptar}
        onClick={(e) => e.stopPropagation()}
      >
        <form
          data-slot="confirmacion"
          className="grid gap-6"
          onSubmit={(e) => {
            // Un portal burbujea por React: sin esto, también se enviaría el
            // formulario de la ventana de abajo.
            e.preventDefault();
            e.stopPropagation();
            if (conTexto && !texto.trim()) return;
            responder(texto.trim());
          }}
        >
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="wrap-anywhere">{pregunta.titulo}</AlertDialogTitle>
            {pregunta.detalle && (
              <AlertDialogDescription className="whitespace-pre-line">
                {pregunta.detalle}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          {conTexto && (
            <div data-slot="confirmacion-campo" className="grid gap-2">
              <Label htmlFor="confirmacion-texto">{pregunta.etiqueta}</Label>
              <Input
                id="confirmacion-texto"
                ref={campo}
                value={texto}
                autoComplete="off"
                onChange={(e) => setTexto(e.target.value)}
              />
            </div>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancelar}
              variant="outline"
              className="max-sm:h-11"
              onClick={() => responder(null)}
            >
              {pregunta.cancelar ?? 'Cancelar'}
            </Button>
            <Button
              ref={aceptar}
              type="submit"
              variant={pregunta.peligro ? 'destructive' : 'default'}
              className="max-sm:h-11"
              disabled={conTexto && !texto.trim()}
            >
              {pregunta.aceptar}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
