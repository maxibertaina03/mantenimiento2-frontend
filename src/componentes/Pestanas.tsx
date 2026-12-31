import type { ReactNode } from 'react';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

export interface Pestana<Id extends string> {
  id: Id;
  titulo: string;
  /** Cuántas cosas hay adentro; en 0 o sin dato no se muestra. */
  cuenta?: number;
  /** Hay algo para mirar: el número va en ámbar. */
  alerta?: boolean;
}

/**
 * Las secciones de una ficha, una a la vez. Se recorren con las flechas, y si
 * no entran en el celular se deslizan de costado.
 *
 * Con una sola pestaña no hay nada que elegir: se ve solo el contenido.
 */
export function Pestanas<Id extends string>({
  etiqueta,
  pestanas,
  elegida,
  onCambio,
  children,
}: {
  /** Qué se está eligiendo, para los lectores de pantalla. */
  etiqueta: string;
  pestanas: Pestana<Id>[];
  elegida: Id;
  onCambio: (id: Id) => void;
  /** El contenido de la elegida. */
  children: ReactNode;
}) {
  return (
    <Tabs value={elegida} onValueChange={(id) => onCambio(id as Id)} className="gap-4">
      {pestanas.length > 1 && (
        <div
          data-slot="pestanas"
          className="overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <TabsList
            variant="line"
            aria-label={etiqueta}
            className="p-0 group-data-horizontal/tabs:h-10 max-sm:group-data-horizontal/tabs:h-11"
          >
            {pestanas.map((p) => (
              <TabsTrigger
                key={p.id}
                value={p.id}
                className="h-full px-3 focus-visible:ring-inset group-data-horizontal/tabs:after:bottom-0 after:bg-primary data-active:text-primary"
              >
                {/* El espacio no se ve: es para que no se lea «Detalle3». */}
                {p.titulo}{' '}
                {p.cuenta ? (
                  <Badge
                    variant={p.alerta ? 'alerta' : 'secondary'}
                    data-alerta={p.alerta || undefined}
                  >
                    {p.cuenta}
                  </Badge>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      )}
      <TabsContent value={elegida} className="flex flex-col gap-4">
        {children}
      </TabsContent>
    </Tabs>
  );
}
