import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';

/** Los datos de una ficha, en las columnas que entren. */
export function Datos({
  enColumna = false,
  children,
}: {
  /** Uno debajo del otro, para correos y direcciones largas. */
  enColumna?: boolean;
  children: ReactNode;
}) {
  return (
    <dl
      data-slot="datos"
      className={cn(
        'grid gap-x-4 gap-y-3',
        !enColumna && 'grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] max-sm:grid-cols-2',
      )}
    >
      {children}
    </dl>
  );
}

/** Un dato con su nombre arriba. Sin valor no se muestra. */
export function Dato({ etiqueta, children }: { etiqueta: string; children?: ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div className="min-w-0">
      <dt data-slot="dato-nombre" className="text-xs text-muted-foreground">
        {etiqueta}
      </dt>
      <dd data-slot="dato-valor" className="text-sm wrap-anywhere">
        {children}
      </dd>
    </div>
  );
}

/** Un correo. Si no entra en el renglón se corta en la arroba, no en la última letra. */
export function Correo({ valor }: { valor: string }) {
  const arroba = valor.indexOf('@');
  if (arroba < 1) return <>{valor}</>;
  return (
    <>
      {valor.slice(0, arroba)}
      <wbr />
      {valor.slice(arroba)}
    </>
  );
}

/** Si es una dirección web, un enlace que se abre aparte; si no, el texto. */
export function TextoOEnlace({ valor }: { valor: string }) {
  if (!/^https?:\/\//i.test(valor)) return <>{valor}</>;
  return (
    <a
      data-slot="enlace"
      href={valor}
      target="_blank"
      rel="noreferrer noopener"
      className="text-primary underline-offset-4 hover:underline"
    >
      {valor}
    </a>
  );
}

/** Unas pocas cifras en un renglón: «12 trabajos · 3 preventivos». */
export function Cifras({
  cifras,
}: {
  cifras: ({ numero: ReactNode; texto: string } | false)[];
}) {
  return (
    <div
      data-slot="cifras"
      className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-y py-3 text-sm"
    >
      {cifras.map(
        (c) =>
          c && (
            <span key={c.texto}>
              <b className="text-lg tabular-nums">{c.numero}</b> {c.texto}
            </span>
          ),
      )}
    </div>
  );
}

/** Una lista de renglones separados por una línea. */
export function Lista(props: ComponentProps<'ul'>) {
  return <ul data-slot="lista" {...props} />;
}

/** Un renglón: qué es a la izquierda, y el dato o el botón a la derecha. */
export function Renglon({ className, ...resto }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="renglon"
      className={cn(
        'flex items-center justify-between gap-4 border-b py-2.5 text-sm last:border-b-0',
        className,
      )}
      {...resto}
    />
  );
}
