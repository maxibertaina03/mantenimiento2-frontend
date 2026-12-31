import { useEdicionesMovimiento } from '@/api/movimientos';
import { CuerpoVentana, Nota, Recuadro } from '@/componentes/Campos';
import { Cargando, MensajeError } from '@/componentes/Estados';
import { formatearFecha } from '@/lib/formato';
import type { Movimiento } from '@/tipos/movimiento';

const ETIQUETAS: Record<string, string> = {
  tipo: 'Tipo',
  motivo: 'Motivo',
  cantidad: 'Cantidad',
  fecha: 'Fecha',
  proveedorId: 'Proveedor',
  referenciaTrabajo: 'Referencia',
  notas: 'Notas',
};

/** Muestra el historial de ediciones (auditoría) de un movimiento. */
export function CambiosMovimiento({ movimiento }: { movimiento: Movimiento }) {
  const { data, isLoading, error } = useEdicionesMovimiento(movimiento.id, true);

  if (isLoading) return <Cargando />;
  if (error) return <MensajeError error={error} />;
  if (!data || data.length === 0) return <Nota>Este movimiento no tiene ediciones.</Nota>;

  return (
    <CuerpoVentana>
      {data.map((ed) => {
        const campos = Object.keys(ed.cambios.despues).filter(
          (k) => String(ed.cambios.antes[k]) !== String(ed.cambios.despues[k]),
        );
        return (
          <Recuadro key={ed.id} className="gap-2 text-sm">
            <span className="text-xs text-muted-foreground">
              {formatearFecha(ed.creadoEn)} · {ed.usuarioNombre ?? 'usuario desconocido'}
            </span>
            <span>
              <strong>Motivo:</strong> {ed.motivo}
            </span>
            {campos.length > 0 ? (
              <ul data-slot="cambios" className="grid list-disc gap-1 pl-5">
                {campos.map((k) => (
                  <li key={k} className="wrap-anywhere">
                    {ETIQUETAS[k] ?? k}:{' '}
                    <span className="text-muted-foreground">
                      {String(ed.cambios.antes[k] ?? '—')}
                    </span>{' '}
                    → <strong>{String(ed.cambios.despues[k] ?? '—')}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-muted-foreground">Sin cambios en los datos.</span>
            )}
          </Recuadro>
        );
      })}
    </CuerpoVentana>
  );
}
