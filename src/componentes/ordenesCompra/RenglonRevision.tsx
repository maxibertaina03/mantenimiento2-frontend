import { cn } from 'cn';
import type { ReactNode } from 'react';

/**
 * Un renglón de la orden para revisar contra un papel (la factura, la nota de
 * crédito): qué es nuestro, qué dice el papel, y el precio. Uno al lado del
 * otro si hay lugar; si no, uno debajo del otro.
 */
export function RenglonRevision({
  titulo,
  detalle,
  incluido,
  children,
}: {
  titulo: ReactNode;
  detalle: ReactNode;
  /** Si va a guardarse: se destaca del resto. */
  incluido: boolean;
  /** Las otras dos columnas. */
  children: ReactNode;
}) {
  return (
    <li
      data-slot="renglon-revision"
      className={cn(
        '@container/renglon rounded-xl border bg-muted/40 px-3 py-2.5',
        incluido && 'border-primary/50 bg-card',
      )}
    >
      <div className="grid items-center gap-x-4 gap-y-2.5 @lg/renglon:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_11.5rem]">
        <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
          <strong className="text-sm">{titulo}</strong>
          <span className="text-xs text-muted-foreground">{detalle}</span>
        </div>
        {children}
      </div>
    </li>
  );
}

export function ListaRevision({ children }: { children: ReactNode }) {
  return (
    <ul data-slot="lista-revision" className="flex flex-col gap-2">
      {children}
    </ul>
  );
}
