import { cn } from 'cn';
import { TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportarErrorDePantalla } from '@/lib/monitoreo';
import { Button, buttonVariants } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from './ui/card';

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
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card role="alert" className="w-full max-w-lg">
        <CardHeader>
          <TriangleAlert className="mb-2 size-8 text-alerta" aria-hidden />
          <h1 data-slot="card-title" className="text-xl font-semibold tracking-tight">
            Algo falló al mostrar esta pantalla
          </h1>
        </CardHeader>
        <CardContent>
          <CardDescription>
            No se perdió nada de lo que ya estaba guardado. Recargá la página; si vuelve a pasar,
            avisale a sistemas qué estabas haciendo.
          </CardDescription>
        </CardContent>
        <CardFooter className="flex-wrap gap-2">
          <Button className="max-sm:h-11 max-sm:flex-1" onClick={() => window.location.reload()}>
            Recargar
          </Button>
          <a
            href="/"
            data-slot="button"
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'bg-card max-sm:h-11 max-sm:flex-1',
            )}
          >
            Ir al inicio
          </a>
        </CardFooter>
      </Card>
    </div>
  );
}
