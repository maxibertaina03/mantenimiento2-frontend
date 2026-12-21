/**
 * Aviso de errores de la pantalla a Sentry.
 *
 * Sin `VITE_SENTRY_DSN` no hace nada: en local y en los tests no sale nada, y
 * en producción se prende cargando la variable en Vercel.
 *
 * La librería de Sentry se baja recién si hay DSN. Pesa casi tanto como React
 * Router, e iba en el archivo principal aunque estuviera apagada: todos los
 * celulares la bajaban para nada. Lo que pase antes de que termine de llegar
 * (un instante, al abrir) no se reporta; es el precio de no cargarla siempre.
 *
 * Lo que se reporta desde acá es lo que solo el navegador ve: una pantalla que
 * se rompe al dibujarse, o un error que nadie atrapó. Los errores del servidor
 * los reporta el backend; repetirlos acá los duplicaría.
 *
 * Sin datos de nadie: ni la IP, ni lo que se escribe en los formularios, ni la
 * pantalla grabada (no se usa Session Replay).
 */
type Sentry = typeof import('@sentry/react');

let sentry: Sentry | null = null;

export function iniciarMonitoreo(dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined) {
  if (!dsn?.trim()) return false;
  void import('@sentry/react')
    .then((modulo) => {
      modulo.init({
        dsn,
        environment: import.meta.env.MODE,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        // Los avisos que Sentry junta por su cuenta («breadcrumbs») pueden traer
        // direcciones con búsquedas y textos de la consola: se dejan afuera.
        beforeBreadcrumb: () => null,
        beforeSend(evento) {
          delete evento.user;
          if (evento.request) {
            delete evento.request.headers;
            delete evento.request.cookies;
            delete evento.request.query_string;
          }
          return evento;
        },
      });
      sentry = modulo;
    })
    // Sin señal o bloqueado por el navegador: la app sigue igual, sin avisos.
    .catch(() => undefined);
  return true;
}

/**
 * Reporta una pantalla que se rompió al dibujarse, con el árbol de componentes.
 * Si Sentry no está prendido (o todavía no llegó), no hace nada.
 */
export function reportarErrorDePantalla(error: unknown, componentStack?: string | null): void {
  sentry?.captureException(error, {
    contexts: { react: { componentStack: componentStack ?? '' } },
  });
}
