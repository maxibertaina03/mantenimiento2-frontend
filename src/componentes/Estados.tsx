import { CircleX, Hourglass } from 'lucide-react';
import type { ReactNode } from 'react';
import { ErrorServidorNoDisponible } from '@/lib/apiClient';
import { useServidorDespertando } from '@/lib/estadoServidor';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';

/** Indicador de carga simple. */
export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  const despertando = useServidorDespertando();
  // Durante un arranque en frío la espera es larga: conviene explicar por qué.
  if (despertando) return <AvisoDespertando />;
  return <p className="texto-suave">{texto}</p>;
}

/**
 * Cartel para el arranque en frío del servidor (plan free de Render: la
 * instancia se apaga tras ~15 min sin uso y tarda hasta un minuto en volver).
 * Es un aviso, no un error: el apiClient reintenta solo y la pantalla carga
 * cuando el servidor responde.
 */
export function AvisoDespertando() {
  return (
    <Alert variant="aviso" role="status" aria-live="polite" className="mb-4">
      <Hourglass className="girando" aria-hidden />
      <AlertDescription>
        Iniciando el servidor… La primera carga del día puede tardar hasta un minuto. Esto se
        reintenta solo, no hace falta recargar.
      </AlertDescription>
    </Alert>
  );
}

/** Banner global: aparece en cualquier pantalla mientras el servidor arranca. */
export function BannerServidor() {
  const despertando = useServidorDespertando();
  if (!despertando) return null;
  return <AvisoDespertando />;
}

/** Caja de error legible (usa el mensaje del backend si está disponible). */
export function MensajeError({ error }: { error: unknown }) {
  // Servidor caído/arrancando: es un aviso con salida, no un error de la app.
  if (error instanceof ErrorServidorNoDisponible) {
    return (
      <Alert variant="aviso" role="status" className="mb-4">
        <Hourglass aria-hidden />
        <AlertDescription>
          {error.message}{' '}
          <Button
            variant="link"
            className="h-auto p-0 text-current underline"
            onClick={() => window.location.reload()}
          >
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const mensaje = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
  return (
    <Alert variant="error" className="mb-4">
      <CircleX aria-hidden />
      <AlertDescription className="wrap-anywhere">{mensaje}</AlertDescription>
    </Alert>
  );
}

/** Estado vacío para listados sin datos. */
export function EstadoVacio({ children }: { children: ReactNode }) {
  return <div className="p-10 text-center text-muted-foreground">{children}</div>;
}
