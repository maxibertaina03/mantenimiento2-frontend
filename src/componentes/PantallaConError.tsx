import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportarErrorDePantalla } from '@/lib/monitoreo';

/**
 * La red de seguridad de toda la app: si una pantalla se rompe al dibujarse,
 * en vez de quedar todo en blanco aparece este aviso, y (si Sentry está
 * configurado) el error queda reportado con su traza.
 *
 * Sin Sentry funciona igual: el aviso se muestra y el error va a la consola.
 * Es propio y no el de Sentry para no tener que bajar Sentry siempre (ver
 * `lib/monitoreo.ts`).
 */
export class PantallaConError extends Component<{ children: ReactNode }, { roto: boolean }> {
  state = { roto: false };

  static getDerivedStateFromError() {
    return { roto: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportarErrorDePantalla(error, info.componentStack);
  }

  render() {
    return this.state.roto ? avisoError() : this.props.children;
  }
}

/** El aviso, como función y no como componente: así el archivo exporta un solo componente. */
function avisoError() {
  return (
    <div className="pantalla-error" role="alert">
      <h1>Algo falló al mostrar esta pantalla</h1>
      <p>
        No se perdió nada de lo que ya estaba guardado. Recargá la página; si vuelve a pasar,
        avisale a sistemas qué estabas haciendo.
      </p>
      <div className="acciones-error">
        <button type="button" className="btn btn-primario" onClick={() => window.location.reload()}>
          Recargar
        </button>
        <a href="/" className="btn">
          Ir al inicio
        </a>
      </div>
    </div>
  );
}
