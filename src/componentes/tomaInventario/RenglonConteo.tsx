import { cn } from 'cn';
import { MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useContar } from '@/api/inventario';
import { MensajeError } from '@/componentes/Estados';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { formatearNumero } from '@/lib/formato';
import { ubicacionDe } from '@/lib/pdfTomaInventario';
import type { RenglonToma } from '@/tipos/inventario';
import { iguales } from './conteo';

const RESULTADO = {
  AJUSTADO: { texto: 'Ajustado', variante: 'exito' },
  SIN_DIFERENCIA: { texto: 'Sin diferencia', variante: 'outline' },
  RECONTAR: { texto: 'Volver a contar', variante: 'peligro' },
} as const;

/** Un material: dónde está, el campo para lo contado y, si ya se contó, la diferencia. */
export function RenglonConteo({
  tomaId,
  renglon,
  editable,
  mostrarFigura,
  onReubicar,
}: {
  tomaId: string;
  renglon: RenglonToma;
  editable: boolean;
  mostrarFigura: boolean;
  /** Si se puede cambiar de lugar (toma abierta y permiso de contar). */
  onReubicar?: () => void;
}) {
  const contar = useContar(tomaId);
  const guardado = renglon.contado === null ? '' : String(renglon.contado);
  const [valor, setValor] = useState(guardado);
  useEffect(() => setValor(guardado), [guardado]);

  const guardar = () => {
    const limpio = valor.trim().replace(',', '.');
    if (limpio === guardado) return;
    const numero = limpio === '' ? null : Number(limpio);
    if (numero !== null && (!Number.isFinite(numero) || numero < 0)) return;
    contar.mutate({ renglonId: renglon.id, contado: numero });
  };

  const diferencia =
    renglon.contado !== null && renglon.stockAlContar !== null
      ? renglon.contado - renglon.stockAlContar
      : null;
  const hayDiferencia = diferencia !== null && !iguales(diferencia, 0);
  const estado = contar.isPending
    ? 'Guardando…'
    : contar.isError
      ? 'No se guardó'
      : contar.isSuccess
        ? '✓ Guardado'
        : '';

  return (
    <li
      data-slot="renglon-toma"
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border bg-card px-4 py-3 text-sm max-sm:px-3',
        hayDiferencia && 'border-alerta-borde bg-alerta-suave',
      )}
    >
      <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5">
        <strong className="font-semibold wrap-anywhere">{renglon.materialNombre}</strong>
        <span className="text-xs text-muted-foreground">
          {ubicacionDe(renglon)} · {renglon.unidad}
          {renglon.contadoPorNombre && ` · contó ${renglon.contadoPorNombre}`}
        </span>
        {mostrarFigura && renglon.stockAlContar !== null && (
          <span className="text-xs">
            Figuraba {formatearNumero(renglon.stockAlContar)}
            {diferencia !== null && hayDiferencia && (
              <strong>
                {' '}
                · {diferencia > 0 ? 'sobran' : 'faltan'} {formatearNumero(Math.abs(diferencia))}
              </strong>
            )}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 max-sm:w-full">
        {onReubicar && (
          <Button
            variant="ghost"
            className="text-primary max-sm:-ml-2 max-sm:h-11"
            aria-label={`Reubicar ${renglon.materialNombre}`}
            onClick={onReubicar}
          >
            <MapPin aria-hidden />
            Reubicar
          </Button>
        )}
        <span
          className={cn(
            'min-w-20 text-right text-xs max-sm:ml-auto',
            contar.isError ? 'font-medium text-destructive' : 'text-muted-foreground',
          )}
          aria-live="polite"
        >
          {estado}
        </span>
        {renglon.resultado && (
          <Badge variant={RESULTADO[renglon.resultado].variante}>
            {RESULTADO[renglon.resultado].texto}
          </Badge>
        )}
        {editable ? (
          <Input
            type="text"
            inputMode="decimal"
            className="w-28 bg-card text-right text-base font-medium tabular-nums"
            aria-label={`Contado de ${renglon.materialNombre}`}
            placeholder="Contado"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            onBlur={guardar}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
        ) : (
          <span className="min-w-12 text-right text-base font-bold tabular-nums">
            {renglon.contado === null ? '—' : formatearNumero(renglon.contado)}
          </span>
        )}
      </div>
      {contar.error && (
        <div className="basis-full">
          <MensajeError error={contar.error} />
        </div>
      )}
    </li>
  );
}
