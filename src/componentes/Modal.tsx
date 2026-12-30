import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn } from 'cn';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AvisarCarga } from '@/lib/ventana';
import { Confirmaciones } from './Confirmaciones';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { Button } from './ui/button';
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from './ui/dialog';

const ANCHO = {
  normal: 'sm:max-w-[480px]',
  ancho: 'sm:max-w-[760px]',
  completo: 'sm:h-[92vh] sm:max-h-[92vh] sm:max-w-[min(1400px,96vw)]',
};

interface Props {
  titulo: string;
  abierto: boolean;
  onCerrar: () => void;
  /**
   * 'ancho' para formularios de varias columnas (alta de equipo, orden de
   * compra). 'completo' ocupa casi toda la pantalla: para lo que se mira
   * entero, como la vista previa de un reporte. Por defecto es angosto, que sirve para confirmaciones y ABMs
   * cortos.
   */
  tamano?: 'normal' | 'ancho' | 'completo';
  /**
   * Si se cargó algo, preguntar antes de cerrar con la ✕. Por defecto sí. Los
   * botones «Cancelar» del propio formulario cierran directo: ahí la intención
   * es clara.
   */
  avisarSiHayCambios?: boolean;
  children: ReactNode;
}

/**
 * Los modales abiertos, del de más abajo al de más arriba. Escape es solo del
 * de arriba: con un modal sobre otro (el material nuevo sobre la orden de
 * compra), no tiene que tocar los dos.
 */
const abiertos: symbol[] = [];

/**
 * Modal genérico con fondo oscuro, cabecera fija y cuerpo con scroll propio.
 *
 * **Solo se sale a propósito.** Tocar afuera y Escape no lo cierran nunca: los
 * usuarios perdían órdenes a medio cargar por un clic de más, y se enojaban
 * con razón. En vez de cerrar, preguntan: con algo cargado, «¿Salir sin
 * guardar?»; sin nada, «¿Cerrar?». Así nadie queda sin saber cómo salir.
 *
 * La ✕ cierra directo si no hay nada cargado, y si hay, pregunta. El
 * «Cancelar» de cada formulario cierra directo: ahí la intención es clara.
 */
export function Modal({
  titulo,
  abierto,
  onCerrar,
  tamano = 'normal',
  avisarSiHayCambios = true,
  children,
}: Props) {
  const yo = useRef(Symbol(titulo));
  /** Si se escribió o eligió algo adentro: ahí cerrar sin querer pierde trabajo. */
  const [tocado, setTocado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  /** Dónde empezó el clic: soltar afuera después de seleccionar texto no es «tocar afuera». */
  const empezoEnElFondo = useRef(false);
  const ventana = useRef<HTMLDivElement>(null);
  const seguir = useRef<HTMLButtonElement>(null);

  /** La ✕: con algo cargado pregunta; sin nada, cierra. */
  const intentarCerrar = () => {
    if (avisarSiHayCambios && tocado) setConfirmando(true);
    else onCerrar();
  };

  useEffect(() => {
    if (!abierto) return;
    const id = yo.current;
    abiertos.push(id);
    return () => {
      abiertos.splice(abiertos.indexOf(id), 1);
    };
  }, [abierto]);

  // Cerrado y vuelto a abrir, arranca de cero.
  useEffect(() => {
    if (!abierto) {
      setTocado(false);
      setConfirmando(false);
    }
  }, [abierto]);

  // Se desmonta al cerrar, sin animación de salida: muchos formularios se
  // dibujan con el dato que se está editando, que al cerrar ya no está.
  if (!abierto) return null;

  const marcarTocado = () => {
    if (!tocado) setTocado(true);
  };

  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(sigueAbierto, detalle) => {
        if (sigueAbierto) return;
        // Nunca se cierra solo: Escape pregunta.
        detalle.cancel();
        if (detalle.reason === 'escape-key' && abiertos[abiertos.length - 1] === yo.current) {
          setConfirmando(true);
        }
      }}
    >
      <DialogPortal>
        <DialogOverlay forceRender className="bg-foreground/45" />
        <DialogPrimitive.Viewport
          data-slot="dialog-viewport"
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:px-4 sm:pt-[7vh] sm:pb-4"
          onMouseDown={(e) => {
            empezoEnElFondo.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && empezoEnElFondo.current) setConfirmando(true);
            empezoEnElFondo.current = false;
          }}
        >
          <DialogPrimitive.Popup
            ref={ventana}
            data-slot="dialog-content"
            className={cn(
              // En el celular sale desde abajo y mide, como mucho, lo que se ve
              // (dvh): con vh, los botones quedaban detrás de la barra de Chrome.
              'flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-popover shadow-(--sombra-flotante) duration-200 outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-4 motion-reduce:animate-none sm:max-h-[86vh] sm:rounded-2xl',
              ANCHO[tamano],
            )}
            // El foco entra a la ventana sin abrir el teclado del celular ni la
            // lista de un buscador. Si un campo ya lo pidió (autoFocus), queda ahí.
            initialFocus={() =>
              ventana.current?.contains(document.activeElement) ? false : ventana.current
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div
              data-slot="dialog-header"
              className="flex shrink-0 items-center justify-between gap-4 border-b px-4.5 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5"
            >
              <DialogTitle className="text-(length:--texto-lg) leading-snug font-semibold wrap-anywhere">
                {titulo}
              </DialogTitle>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground max-sm:size-11"
                onClick={intentarCerrar}
                aria-label="Cerrar"
              >
                <X aria-hidden />
              </Button>
            </div>
            {/* `modal-cuerpo` sigue en legado.css: de ahí salen los botones
                pegados abajo de los formularios sin migrar. */}
            <div
              className={cn('modal-cuerpo', tamano === 'completo' && 'flex flex-col')}
              onInputCapture={marcarTocado}
              onChangeCapture={marcarTocado}
            >
              <AvisarCarga value={marcarTocado}>{children}</AvisarCarga>
            </div>

            <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
              <AlertDialogContent
                className="w-[calc(100%-2rem)] data-[size=default]:sm:max-w-sm"
                initialFocus={seguir}
              >
                <AlertDialogHeader className="place-items-start text-left">
                  <AlertDialogTitle className="wrap-anywhere">
                    {tocado ? '¿Salir sin guardar?' : `¿Cerrar «${titulo}»?`}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {tocado
                      ? `Lo que cargaste en «${titulo}» se pierde. Si querés terminarlo, seguí cargando.`
                      : 'Todavía no cargaste nada.'}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <Button variant="destructive" className="max-sm:h-11" onClick={onCerrar}>
                    {tocado ? 'Salir sin guardar' : 'Cerrar'}
                  </Button>
                  <Button ref={seguir} className="max-sm:h-11" onClick={() => setConfirmando(false)}>
                    {tocado ? 'Seguir cargando' : 'Seguir acá'}
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Confirmaciones />
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPortal>
    </Dialog>
  );
}
