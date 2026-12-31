import { useId } from 'react';
import { LUNES_A_VIERNES, ORDEN_SEMANA, TODOS_LOS_DIAS, describirDias } from '@/lib/diasDeTrabajo';
import { Button } from './ui/button';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';

const LETRA: Record<number, string> = { 1: 'L', 2: 'M', 3: 'M', 4: 'J', 5: 'V', 6: 'S', 0: 'D' };
const NOMBRE: Record<number, string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
  0: 'domingo',
};

/**
 * Qué días de la semana se trabaja: L M M J V S D.
 *
 * La planta no trabaja sábados ni domingos, y una tarea diaria tiene que
 * saltarlos. Cada plan y cada rutina dice los suyos; por defecto, de lunes a
 * viernes.
 */
export function SelectorDias({
  dias,
  onCambio,
}: {
  dias: number[];
  onCambio: (dias: number[]) => void;
}) {
  const id = useId();
  const igual = (a: readonly number[]) =>
    a.length === dias.length && a.every((d) => dias.includes(d));

  const atajo = (texto: string, valor: readonly number[]) => (
    <Button
      size="sm"
      variant={igual(valor) ? 'default' : 'outline'}
      className="max-sm:h-11"
      onClick={() => onCambio([...valor])}
    >
      {texto}
    </Button>
  );

  return (
    <div className="mb-3.5 grid gap-1.5">
      <span id={id} className="font-semibold">
        ¿Qué días se hace?
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          multiple
          variant="outline"
          spacing={1}
          aria-labelledby={id}
          value={dias.map(String)}
          onValueChange={(elegidos) => {
            // Nunca vacío: un plan que no se hace ningún día no tiene sentido.
            if (elegidos.length > 0) onCambio(elegidos.map(Number).sort((a, b) => a - b));
          }}
        >
          {ORDEN_SEMANA.map((d) => (
            <ToggleGroupItem
              key={d}
              value={String(d)}
              aria-label={NOMBRE[d]}
              title={NOMBRE[d]}
              className="size-10 rounded-full bg-card font-semibold text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {LETRA[d]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="inline-flex gap-1.5">
          {atajo('Lunes a viernes', LUNES_A_VIERNES)}
          {atajo('Todos', TODOS_LOS_DIAS)}
        </span>
      </div>
      <span className="texto-suave texto-chico">
        {describirDias(dias)}. Si toca un día que no está marcado, pasa al siguiente que sí.
      </span>
    </div>
  );
}
