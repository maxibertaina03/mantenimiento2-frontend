import { Mail, MessageCircle } from 'lucide-react';
import type { EnvioDeOrden } from '@/api/ordenesCompra';
import { formatearFecha } from '@/lib/formato';
import { Lista, Renglon } from './Datos';

/** Cuándo, a quién y por dónde se mandó una orden de compra. */
export function ListaEnvios({ envios }: { envios: EnvioDeOrden[] }) {
  return (
    <Lista>
      {envios.map((e) => {
        const Icono = e.via === 'CORREO' ? Mail : MessageCircle;
        return (
          <Renglon key={e.id} className="max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
            <span className="flex min-w-0 items-start gap-2 wrap-anywhere">
              <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                {e.esReclamo ? 'Reclamo · ' : ''}
                {e.destinatarios}
                {!e.automatico && <span className="text-muted-foreground"> (a mano)</span>}
              </span>
            </span>
            <span className="shrink-0 text-muted-foreground max-sm:pl-6">
              {formatearFecha(e.enviadoEn)}
              {e.usuarioNombre && ` · ${e.usuarioNombre}`}
            </span>
          </Renglon>
        );
      })}
    </Lista>
  );
}
