import type { ReactNode } from 'react';
import { Renglon } from './Datos';
import { Button } from './ui/button';

/**
 * Un renglón de una lista que se administra (sectores, marcas, responsables):
 * qué es, cuántos lo usan, y los botones para desactivarlo o borrarlo.
 */
export function RenglonCatalogo({
  nombre,
  uso,
  activo,
  onAlternar,
  onEliminar,
  children,
}: {
  /** Para que un lector de pantalla diga qué se desactiva o se borra. */
  nombre: string;
  /** «3 equipo(s)», «sin uso». */
  uso: string;
  activo: boolean;
  onAlternar: () => void;
  /** Solo si se puede borrar. */
  onEliminar?: () => void;
  children: ReactNode;
}) {
  return (
    <Renglon className="flex-wrap gap-x-4 gap-y-1.5">
      <span className={activo ? 'min-w-0 wrap-anywhere' : 'min-w-0 text-muted-foreground wrap-anywhere'}>
        {children}
        {!activo && <span className="text-xs text-muted-foreground"> · desactivado</span>}
      </span>
      <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <span className="text-xs text-muted-foreground">{uso}</span>
        <Button
          variant="outline"
          size="sm"
          className="bg-card max-sm:h-11"
          title={`${activo ? 'Desactivar' : 'Activar'} ${nombre}`}
          onClick={onAlternar}
        >
          {activo ? 'Desactivar' : 'Activar'}
        </Button>
        {onEliminar && (
          <Button
            variant="destructive"
            size="sm"
            className="max-sm:h-11"
            title={`Eliminar ${nombre}`}
            onClick={onEliminar}
          >
            Eliminar
          </Button>
        )}
      </span>
    </Renglon>
  );
}
