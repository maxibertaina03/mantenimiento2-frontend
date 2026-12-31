import { cn } from 'cn';
import { ArrowLeft, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { Children, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Toggle } from './ui/toggle';
import { InputGroup, InputGroupAddon, InputGroupInput } from './ui/input-group';

/*
 * Las partes que se repiten en todas las pantallas: la cabecera, el buscador,
 * los números de resumen y la paginación. La tabla está en `TablaTarjetas` y
 * los campos en `Campos`.
 */

/**
 * El título de la pantalla con sus botones.
 *
 * En el celular los botones van de a dos, y el principal (el último, relleno)
 * primero y a todo el ancho: es el que más se usa.
 */
export function CabeceraPagina({
  titulo,
  imagen,
  volver,
  insignia,
  detalle,
  children,
}: {
  titulo: string;
  /** La foto, a la izquierda del título. */
  imagen?: ReactNode;
  /** En una ficha, a qué listado se vuelve. */
  volver?: { a: string; texto: string };
  /** El estado, al lado del título. */
  insignia?: ReactNode;
  detalle?: ReactNode;
  /** Los botones; el principal, al final. */
  children?: ReactNode;
}) {
  return (
    <header
      data-slot="cabecera"
      className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3"
    >
      <div className="min-w-0">
        {volver && (
          <Link
            data-slot="volver"
            to={volver.a}
            className="mb-1 inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:-mt-2 max-sm:mb-0 max-sm:min-h-11"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {volver.texto}
          </Link>
        )}
        <div className={imagen ? 'flex items-center gap-4 max-sm:gap-3' : undefined}>
          {imagen}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1
                data-slot="titulo"
                className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere celular:text-xl"
              >
                {titulo}
              </h1>
              {insignia}
            </div>
            {detalle && (
              <p data-slot="detalle" className="mt-1 text-sm text-muted-foreground">
                {detalle}
              </p>
            )}
          </div>
        </div>
      </div>
      {Children.toArray(children).length > 0 && (
        <div
          data-slot="acciones"
          className="flex flex-wrap gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:*:h-11 max-sm:*:last:order-first max-sm:*:last:col-span-full"
        >
          {children}
        </div>
      )}
    </header>
  );
}

/** El título de una parte de la pantalla (`nivel={2}`) o de un formulario. */
export function TituloSeccion({
  nivel = 3,
  className,
  ...resto
}: ComponentProps<'h3'> & { nivel?: 2 | 3 }) {
  const Titulo = `h${nivel}` as const;
  return (
    <Titulo
      data-slot="titulo-seccion"
      className={cn(
        'flex items-center gap-2 border-l-3 border-l-primary pl-2.5 text-base leading-snug font-semibold [&>svg]:size-4',
        className,
      )}
      {...resto}
    />
  );
}

/** El buscador de un listado. */
export function CampoBuscar({
  valor,
  onCambio,
  placeholder,
  buscando = false,
  enfocar = false,
  className,
}: {
  valor: string;
  onCambio: (valor: string) => void;
  placeholder: string;
  /** Muestra «buscando…» mientras llega la respuesta. */
  buscando?: boolean;
  /** Que el cursor arranque acá. En el celular, no: abriría el teclado. */
  enfocar?: boolean;
  className?: string;
}) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <Search aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        inputMode="search"
        aria-label={placeholder}
        autoFocus={enfocar}
        placeholder={placeholder}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
      />
      {buscando && (
        <InputGroupAddon align="inline-end" role="status">
          buscando…
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/**
 * El buscador y los filtros de un listado. En el celular los filtros quedan
 * detrás de un botón, que dice cuántos hay puestos: todos a la vista
 * empujaban la lista media pantalla para abajo.
 */
export function BarraFiltros({
  buscador,
  activos,
  children,
}: {
  buscador: ReactNode;
  /** Cuántos filtros hay puestos, sin contar el buscador. */
  activos: number;
  children: ReactNode;
}) {
  const [abiertos, setAbiertos] = useState(false);
  const id = useId();
  return (
    <div data-slot="barra-filtros" className="mb-4 flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">{buscador}</div>
      <Button
        variant="outline"
        className="h-11 bg-card sm:hidden"
        aria-expanded={abiertos}
        aria-controls={id}
        onClick={() => setAbiertos((v) => !v)}
      >
        <SlidersHorizontal aria-hidden />
        Filtros
        {activos > 0 && <Badge aria-label={`${activos} puesto(s)`}>{activos}</Badge>}
      </Button>
      <div
        id={id}
        className={cn(
          'grid basis-full grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))] items-end gap-2 max-sm:grid-cols-1 max-sm:gap-3',
          !abiertos && 'max-sm:hidden',
        )}
      >
        {children}
      </div>
    </div>
  );
}

export interface Atajo {
  texto: string;
  /** Qué muestra, para el que pasa el mouse. */
  ayuda: string;
  activo: boolean;
  onCambiar: () => void;
}

/** Los filtros que más se usan, a un toque. Se combinan entre sí. */
export function Atajos({ atajos, children }: { atajos: Atajo[]; children?: ReactNode }) {
  return (
    <div
      role="group"
      aria-label="Atajos"
      data-slot="atajos"
      className="mb-4 flex flex-wrap items-center gap-2"
    >
      {atajos.map((a) => (
        <Toggle
          key={a.texto}
          variant="outline"
          size="sm"
          title={a.ayuda}
          pressed={a.activo}
          onPressedChange={a.onCambiar}
          className="rounded-full bg-card px-3.5 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary max-sm:h-11"
        >
          {a.texto}
        </Toggle>
      ))}
      {children}
    </div>
  );
}

/** Los números grandes de arriba: cuántos hay y en qué estado. */
export function Resumen({ datos }: { datos: { numero: ReactNode; texto: string }[] }) {
  return (
    <dl
      data-slot="resumen"
      className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3 max-sm:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] max-sm:gap-2"
    >
      {datos.map(({ numero, texto }) => (
        <Card key={texto} className="flex-col-reverse justify-end gap-0.5 px-4 max-sm:px-2.5 [--card-spacing:--spacing(3)]">
          <dt data-slot="resumen-texto" className="text-sm wrap-break-word hyphens-auto max-sm:text-xs text-muted-foreground">
            {texto}
          </dt>
          <dd data-slot="resumen-numero" className="text-2xl font-bold tracking-tight tabular-nums">
            {numero}
          </dd>
        </Card>
      ))}
    </dl>
  );
}

/** Anterior, en qué página se está, y siguiente. Con una sola página, nada. */
export function Paginacion({
  pagina,
  paginas,
  total,
  onCambiar,
}: {
  pagina: number;
  paginas: number;
  /** Cuántos hay en todas las páginas: «65 equipos». */
  total: string;
  onCambiar: (pagina: number) => void;
}) {
  if (paginas <= 1) return null;
  return (
    <nav
      data-slot="paginacion"
      aria-label="Páginas"
      className="mt-4 flex items-center justify-between gap-2"
    >
      <Button
        variant="outline"
        className="bg-card max-sm:h-11"
        disabled={pagina <= 1}
        onClick={() => onCambiar(pagina - 1)}
      >
        <ChevronLeft aria-hidden />
        Anterior
      </Button>
      <span className="text-center text-sm text-muted-foreground" aria-live="polite">
        Página {pagina} de {paginas} <span className="max-sm:block">· {total}</span>
      </span>
      <Button
        variant="outline"
        className="bg-card max-sm:h-11"
        disabled={pagina >= paginas}
        onClick={() => onCambiar(pagina + 1)}
      >
        Siguiente
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
