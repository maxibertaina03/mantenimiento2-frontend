import { Check, Printer } from 'lucide-react';
import { useAnularToma, useCerrarToma } from '@/api/inventario';
import { MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Progress } from '@/componentes/ui/progress';
import { confirmar as preguntar, pedirTexto } from '@/lib/confirmar';
import { formatearFecha } from '@/lib/formato';
import { descargarPlanilla } from '@/lib/pdfTomaInventario';
import { alcanceDeToma, ETIQUETA_ESTADO_TOMA, type DetalleToma } from '@/tipos/inventario';
import { VARIANTE_ESTADO_TOMA } from './conteo';

/** Qué toma es, cuánto va contado y lo que se puede hacer con ella. */
export function CabeceraToma({
  detalle,
  puedeConfirmar,
  porConfirmar,
  onConfirmar,
  onInforme,
}: {
  detalle: DetalleToma;
  /** Está abierta y tiene permiso de ajustar. */
  puedeConfirmar: boolean;
  /** Contados que todavía no se confirmaron. */
  porConfirmar: number;
  onConfirmar: () => void;
  onInforme: () => void;
}) {
  const { toma, resumen } = detalle;
  const anular = useAnularToma(toma.id);
  const cerrar = useCerrarToma(toma.id);

  return (
    <>
      <CabeceraPagina
        titulo={toma.numero}
        volver={{ a: '/inventario', texto: 'Tomas de inventario' }}
        insignia={
          <Badge variant={VARIANTE_ESTADO_TOMA[toma.estado]}>
            {ETIQUETA_ESTADO_TOMA[toma.estado]}
          </Badge>
        }
        detalle={
          <>
            {alcanceDeToma(toma)} · abierta el {formatearFecha(toma.abiertaEn)}
            {toma.abiertaPorNombre ? ` por ${toma.abiertaPorNombre}` : ''}
            {toma.cerradaEn && toma.estado === 'CERRADA'
              ? ` · cerrada el ${formatearFecha(toma.cerradaEn)}${toma.cerradaPorNombre ? ` por ${toma.cerradaPorNombre}` : ''}`
              : ''}
            {toma.notas ? ` · ${toma.notas}` : ''}
            {toma.estado === 'ANULADA' && (
              <span className="block">Anulada: {toma.motivoAnulacion}</span>
            )}
          </>
        }
      >
        {puedeConfirmar && resumen.ajustados === 0 && (
          <Button
            variant="destructive"
            className="max-sm:order-1"
            disabled={anular.isPending}
            onClick={async () => {
              const motivo = await pedirTexto({
                titulo: '¿Por qué se anula esta toma?',
                etiqueta: 'Motivo',
                aceptar: 'Anular la toma',
                peligro: true,
              });
              if (motivo) anular.mutate(motivo);
            }}
          >
            Anular
          </Button>
        )}
        {puedeConfirmar && resumen.contados > 0 && (
          <Button
            variant="outline"
            className="bg-card"
            disabled={cerrar.isPending}
            onClick={async () => {
              const seguir = await preguntar({
                titulo: '¿Dar por terminada la toma?',
                detalle:
                  resumen.sinContar > 0
                    ? `Quedan ${resumen.sinContar} materiales sin contar: su stock no se toca.`
                    : undefined,
                aceptar: 'Cerrar la toma',
              });
              if (seguir) cerrar.mutate();
            }}
          >
            Cerrar la toma
          </Button>
        )}
        {resumen.contados > 0 && (
          <Button variant="outline" className="bg-card" onClick={onInforme}>
            <Printer aria-hidden />
            Informe
          </Button>
        )}
        <Button
          variant="outline"
          className="bg-card"
          onClick={() => void descargarPlanilla(detalle)}
        >
          <Printer aria-hidden />
          Planilla para contar
        </Button>
        {puedeConfirmar && (
          <Button
            disabled={porConfirmar === 0}
            title={porConfirmar === 0 ? 'No hay conteos nuevos para confirmar' : undefined}
            onClick={onConfirmar}
          >
            <Check aria-hidden />
            Confirmar y ajustar
          </Button>
        )}
      </CabeceraPagina>

      {anular.error && <MensajeError error={anular.error} />}
      {cerrar.error && <MensajeError error={cerrar.error} />}

      <div className="mb-4 grid gap-1.5">
        <Progress
          aria-label={`${resumen.contados} de ${resumen.total} contados`}
          value={resumen.contados}
          max={Math.max(1, resumen.total)}
          className="[&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-track]]:bg-(--borde)"
        />
        <p data-slot="avance" className="text-sm text-muted-foreground">
          <strong className="text-foreground">
            {resumen.contados} de {resumen.total}
          </strong>{' '}
          contados · {resumen.conDiferencia} con diferencia
          {resumen.ajustados > 0 && ` · ${resumen.ajustados} ajustados`}
          {resumen.recontar > 0 && ` · ${resumen.recontar} para volver a contar`}
        </p>
      </div>
    </>
  );
}
