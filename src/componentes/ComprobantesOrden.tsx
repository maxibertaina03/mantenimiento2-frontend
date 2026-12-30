import { FileText, Images, Paperclip } from 'lucide-react';
import { useState } from 'react';
import {
  TIPOS_COMPROBANTE,
  useAdjuntarComprobante,
  useBorrarComprobante,
  useComprobantes,
  useEnlaceComprobante,
  type Comprobante,
  type TipoComprobante,
} from '@/api/comprobantes';
import { EXTENSIONES, esAceptado, leerComprobante } from '@/lib/leerComprobante';
import { formatearFecha } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { confirmar } from '@/lib/confirmar';
import { BotonArchivo } from './BotonArchivo';
import { Acciones, Nota } from './Campos';
import { Lista, Renglon } from './Datos';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

const pesa = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * El PDF o la foto del remito y de la factura de una orden.
 *
 * El número ya se guardaba; esto guarda el papel. Sirve para comparar contra el
 * físico sin tenerlo a mano, y para que quede algo cuando el original se
 * archiva, se pierde o se moja.
 */
export function ComprobantesOrden({ ordenId }: { ordenId: string }) {
  const puede = usePuede();
  const puedeAdjuntar = puede(P.ORDENES_RECIBIR);

  const { data, isLoading, error } = useComprobantes(ordenId);
  const adjuntar = useAdjuntarComprobante(ordenId);
  const borrar = useBorrarComprobante(ordenId);
  const enlace = useEnlaceComprobante();

  const [tipo, setTipo] = useState<TipoComprobante>('REMITO');
  const [aviso, setAviso] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);

  const comprobantes = data ?? [];

  const alElegir = async (archivo: File) => {
    setAviso(null);

    if (!esAceptado(archivo)) {
      setAviso(`Ese archivo no se puede adjuntar. Se aceptan: ${EXTENSIONES.join(', ')}.`);
      return;
    }

    setPreparando(true);
    try {
      const listo = await leerComprobante(archivo);
      await adjuntar.mutateAsync({
        archivoBase64: listo.archivoBase64,
        nombreArchivo: listo.nombreArchivo,
        tipo,
      });
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo subir el archivo.');
    } finally {
      setPreparando(false);
    }
  };

  const abrir = async (c: Comprobante) => {
    setAviso(null);
    try {
      const { url } = await enlace.mutateAsync({ ordenId, id: c.id });
      // En una pestaña nueva: el enlace vence, y si se abriera en la misma, al
      // volver atrás quedaría una dirección que ya no sirve.
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setAviso('No se pudo abrir el archivo. Probá de nuevo.');
    }
  };

  const quitar = async (c: Comprobante) => {
    if (!(await confirmar({
      titulo: `¿Borrar "${c.nombre}"?`,
      detalle: 'El archivo se elimina y no se recupera.',
      aceptar: 'Borrar',
      peligro: true,
    }))) return;
    await borrar.mutateAsync(c.id);
  };

  return (
    <>
      <TituloSeccion>Comprobantes adjuntos</TituloSeccion>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}

      {comprobantes.length === 0 && !isLoading && !error && (
        <Nota>
          Todavía no hay ningún remito ni factura adjunto.
          {puedeAdjuntar ? ' Sacale una foto o subí el PDF.' : ''}
        </Nota>
      )}

      {comprobantes.length > 0 && (
        <Lista>
          {comprobantes.map((c) => {
            const Icono = c.esImagen ? Images : FileText;
            return (
              <Renglon key={c.id} className="max-sm:flex-wrap max-sm:gap-2">
                <span className="flex min-w-0 items-start gap-2 max-sm:basis-full">
                  <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 wrap-anywhere">
                    <strong>{c.nombre}</strong>
                    <span className="block text-muted-foreground">
                      {TIPOS_COMPROBANTE.find((t) => t.valor === c.tipo)?.etiqueta ?? c.tipo} ·{' '}
                      {pesa(c.tamanoBytes)} · {formatearFecha(c.subidoEn)}
                      {c.subidoPor ? ` · ${c.subidoPor}` : ''}
                    </span>
                  </span>
                </span>
                <Acciones className="shrink-0 max-sm:w-full">
                  <Button variant="outline" onClick={() => abrir(c)} disabled={enlace.isPending}>
                    {enlace.isPending ? 'Abriendo…' : 'Ver'}
                  </Button>
                  {puedeAdjuntar && (
                    <Button
                      variant="outline"
                      onClick={() => quitar(c)}
                      disabled={borrar.isPending}
                    >
                      Borrar
                    </Button>
                  )}
                </Acciones>
              </Renglon>
            );
          })}
        </Lista>
      )}

      {puedeAdjuntar && (
        <>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoComprobante)}
              aria-label="Tipo de comprobante"
            >
              {TIPOS_COMPROBANTE.map((t) => (
                <NativeSelectOption key={t.valor} value={t.valor}>
                  {t.etiqueta}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <BotonArchivo
              accept=".pdf,image/*"
              disabled={preparando || adjuntar.isPending}
              onElegir={(archivo) => void alElegir(archivo)}
            >
              <Paperclip aria-hidden />
              {preparando || adjuntar.isPending ? 'Subiendo…' : 'Adjuntar archivo'}
            </BotonArchivo>
          </div>
          <Nota>
            PDF o foto, hasta 10 MB. Las fotos se achican solas antes de subirlas, con la
            resolución suficiente para leer los números.
          </Nota>
        </>
      )}

      {aviso && (
        <Alert variant="aviso">
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}
      {adjuntar.error && <MensajeError error={adjuntar.error} />}
      {borrar.error && <MensajeError error={borrar.error} />}
    </>
  );
}
