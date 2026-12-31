import { cn } from 'cn';
import { useId, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { Checkbox } from './ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from './ui/field';

/** Lo que el control tiene que recibir para quedar atado a su etiqueta. */
interface Atado {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

/**
 * Un campo de formulario: la etiqueta arriba, el control, y abajo la ayuda o
 * el error. Los ata entre sí para que tocar la etiqueta enfoque el control y
 * un lector de pantalla lea la ayuda.
 *
 *   <Campo etiqueta="Motivo" ayuda="Opcional">
 *     {(p) => <Input {...p} value={…} onChange={…} />}
 *   </Campo>
 */
export function Campo({
  etiqueta,
  ayuda,
  error,
  id: idPropio,
  className,
  children,
}: {
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  error?: ReactNode;
  /** Solo si hace falta uno conocido; si no, se arma solo. */
  id?: string;
  className?: string;
  children: (atado: Atado) => ReactNode;
}) {
  const idArmado = useId();
  const id = idPropio ?? idArmado;
  const idAbajo = `${id}-ayuda`;
  const abajo = error || ayuda;
  return (
    <Field role={undefined} className={cn('gap-1.5', className)}>
      <FieldLabel htmlFor={id}>{etiqueta}</FieldLabel>
      {children({
        id,
        'aria-describedby': abajo ? idAbajo : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {error ? (
        <FieldError id={idAbajo}>{error}</FieldError>
      ) : (
        ayuda && (
          <FieldDescription id={idAbajo} className="text-xs">
            {ayuda}
          </FieldDescription>
        )
      )}
    </Field>
  );
}

/**
 * Como `Campo`, para los controles que ya dicen solos qué son (`SelectConAlta`
 * y los buscadores reciben su `etiqueta`): acá el nombre es solo para verlo.
 */
export function CampoCompuesto({
  etiqueta,
  ayuda,
  className,
  children,
}: {
  etiqueta: string;
  ayuda?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Field role={undefined} className={cn('gap-1.5', className)}>
      <FieldTitle aria-hidden>{etiqueta}</FieldTitle>
      {children}
      {ayuda && <FieldDescription className="text-xs">{ayuda}</FieldDescription>}
    </Field>
  );
}

/** Una casilla con su texto al lado. Se marca tocando cualquiera de los dos. */
export function Casilla({
  etiqueta,
  marcada,
  onCambio,
  disabled,
  className,
}: {
  etiqueta: ReactNode;
  marcada: boolean;
  onCambio: (marcada: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <FieldLabel
      className={cn(
        'min-h-9 cursor-pointer items-center gap-2.5 font-normal max-sm:min-h-11 has-data-checked:bg-transparent has-disabled:cursor-not-allowed has-disabled:opacity-60',
        className,
      )}
    >
      <Checkbox
        nativeButton
        render={<button type="button" />}
        className="size-4.5 bg-card"
        checked={marcada}
        disabled={disabled}
        onCheckedChange={(v) => onCambio(v)}
      />
      {etiqueta}
    </FieldLabel>
  );
}

/** Los campos de un formulario, en las columnas que entren. */
export function GrillaCampos({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="grilla-campos"
      className={cn(
        'grid grid-cols-[repeat(auto-fit,minmax(min(100%,12.5rem),1fr))] items-start gap-4',
        className,
      )}
      {...resto}
    />
  );
}

/**
 * Lo que va adentro de un `Modal`: una cosa debajo de la otra, con el mismo
 * aire. Con `onEnviar` es un formulario, y Enter lo manda.
 */
export function CuerpoVentana({
  onEnviar,
  className,
  children,
}: {
  onEnviar?: (e: FormEvent) => void;
  className?: string;
  children: ReactNode;
}) {
  const clase = cn(
    'flex flex-col gap-4 [&>[data-slot=titulo-seccion]:not(:first-child)]:mt-2',
    className,
  );
  return onEnviar ? (
    <form data-slot="cuerpo-ventana" className={clase} onSubmit={onEnviar}>
      {children}
    </form>
  ) : (
    <div data-slot="cuerpo-ventana" className={clase}>
      {children}
    </div>
  );
}

/** Una aclaración en gris, entre los campos. */
export function Nota({ className, ...resto }: ComponentProps<'p'>) {
  return (
    <p data-slot="nota" className={cn('text-sm text-muted-foreground', className)} {...resto} />
  );
}

/**
 * Un paso adentro de una ventana, separado del resto: recibir, devolver, cargar
 * un dato que falta. Termina con `Acciones`.
 */
export function Recuadro({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="recuadro"
      className={cn('flex flex-col gap-4 rounded-xl border bg-muted/40 p-4 max-sm:p-3', className)}
      {...resto}
    />
  );
}

/** Los botones de un `Recuadro` o de una parte de la pantalla. */
export function Acciones({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="acciones"
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 max-sm:[&>a]:h-11 max-sm:[&>a]:flex-1 max-sm:[&>button]:h-11 max-sm:[&>button]:flex-1',
        className,
      )}
      {...resto}
    />
  );
}

/**
 * Los botones del final de una ventana. En el celular quedan pegados abajo,
 * siempre a la vista aunque el formulario sea largo.
 *
 * Va como último hijo de `CuerpoVentana`: los márgenes
 * negativos compensan el relleno de la ventana.
 */
export function AccionesVentana({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="acciones-ventana"
      className={cn(
        'flex flex-wrap justify-end gap-2 border-t pt-4 max-sm:sticky max-sm:bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] max-sm:z-2 max-sm:-mx-[1.1rem] max-sm:mb-[calc(-1.25rem-env(safe-area-inset-bottom))] max-sm:bg-popover max-sm:px-[1.1rem] max-sm:pt-3 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:*:h-11 max-sm:*:flex-1',
        className,
      )}
      {...resto}
    />
  );
}
