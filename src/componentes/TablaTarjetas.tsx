import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';

/**
 * Una tabla que, donde no entra, se vuelve tarjetas: en el celular, y también
 * en una tablet o en una ventana angosta (variante `tarjeta:` de index.css).
 *
 * Siete columnas en un teléfono obligan a mover la pantalla de costado y se
 * pierde a qué fila es cada dato. Ahí cada fila pasa a ser una tarjeta: arriba
 * el título, y abajo cada dato con el nombre de su columna al lado.
 *
 *   <TablaTarjetas columnas={['Usuario', 'Email', '']}>
 *     <Fila key={…}>
 *       <CeldaTitulo>Ana</CeldaTitulo>
 *       <Celda etiqueta="Email">ana@…</Celda>
 *       <CeldaAcciones>…</CeldaAcciones>
 *     </Fila>
 *   </TablaTarjetas>
 */
export function TablaTarjetas({
  columnas,
  angosta = false,
  children,
}: {
  /** Los encabezados, en orden. Vacío, para la columna de los botones. */
  columnas: string[];
  /** Pocas columnas o adentro de una ventana: sigue siendo tabla con menos lugar. */
  angosta?: boolean;
  children: ReactNode;
}) {
  return (
    <div data-slot="tabla-tarjetas" className={angosta ? '@container/tabla-angosta' : '@container/tabla'}>
      <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10 tarjeta:overflow-visible tarjeta:bg-transparent tarjeta:shadow-none tarjeta:ring-0">
        <Table className="tarjeta:block">
          <TableHeader className="bg-muted/50 tarjeta:hidden">
            <TableRow className="hover:bg-transparent">
              {columnas.map((c, i) => (
                <TableHead key={c || i} className="px-3 text-muted-foreground first:pl-4 last:pr-4">
                  {c || <span className="sr-only">Acciones</span>}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="tarjeta:grid tarjeta:grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] tarjeta:gap-3 tarjeta:p-px">
            {children}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function Fila({ className, ...resto }: ComponentProps<'tr'>) {
  return (
    <TableRow
      className={cn(
        'tarjeta:relative tarjeta:block tarjeta:rounded-xl tarjeta:border-0 tarjeta:bg-card tarjeta:px-4 tarjeta:py-3 tarjeta:shadow-xs tarjeta:ring-1 tarjeta:ring-foreground/10 tarjeta:hover:bg-card',
        resto.onClick && 'cursor-pointer',
        className,
      )}
      {...resto}
    />
  );
}

/** La primera celda: dice qué es la fila. En la tarjeta es el título. */
export function CeldaTitulo({ className, ...resto }: ComponentProps<'td'>) {
  return (
    <TableCell
      className={cn(
        'px-3 py-3 first:pl-4 last:pr-4 font-semibold whitespace-normal tarjeta:mb-1.5 tarjeta:block tarjeta:border-b tarjeta:px-0! tarjeta:pt-0 tarjeta:pb-2.5 tarjeta:text-base tarjeta:wrap-anywhere tarjeta:in-[tr:has(>[data-menu])]:pr-11!',
        className,
      )}
      {...resto}
    />
  );
}

/** Un dato. En la tarjeta lleva al lado el nombre de su columna. */
export function Celda({
  etiqueta,
  className,
  children,
  ...resto
}: ComponentProps<'td'> & { etiqueta: string }) {
  return (
    <TableCell
      className={cn(
        'px-3 py-3 first:pl-4 last:pr-4 whitespace-normal tarjeta:flex tarjeta:items-baseline tarjeta:justify-between tarjeta:gap-4 tarjeta:px-0! tarjeta:py-1',
        className,
      )}
      {...resto}
    >
      <span aria-hidden className="hidden shrink-0 text-xs font-medium text-muted-foreground tarjeta:inline">
        {etiqueta}
      </span>
      {/* El dato va junto en un solo bloque: si no, «TP-Link» y «C-100»
          quedaban uno en cada punta, y un correo largo se cortaba. */}
      <div className="min-w-0 tarjeta:text-right tarjeta:wrap-anywhere">{children}</div>
    </TableCell>
  );
}

/**
 * Los botones de la fila. En la tarjeta van abajo, a todo el ancho; con `menu`
 * es un solo «⋯» arriba a la derecha, al lado del título.
 */
export function CeldaAcciones({
  menu = false,
  className,
  children,
  ...resto
}: ComponentProps<'td'> & {
  /** Adentro va `AccionesFila menuEnTarjeta`. */
  menu?: boolean;
}) {
  return (
    <TableCell
      data-menu={menu || undefined}
      className={cn(
        'px-3 py-2 last:pr-4',
        menu
          ? 'tarjeta:absolute tarjeta:top-1 tarjeta:right-1 tarjeta:block tarjeta:p-0!'
          : 'tarjeta:mt-2 tarjeta:block tarjeta:border-t tarjeta:px-0! tarjeta:pt-2 tarjeta:pb-0',
        className,
      )}
      {...resto}
    >
      <div
        className={cn(
          'flex items-center justify-end gap-1.5',
          !menu && 'tarjeta:gap-2 tarjeta:*:h-11 tarjeta:*:flex-1',
        )}
      >
        {children}
      </div>
    </TableCell>
  );
}
