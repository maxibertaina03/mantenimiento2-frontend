import { SignIn, SignUp } from '@clerk/clerk-react';
import { useState } from 'react';
import { PanelLogo } from './PanelLogo';
import { StickerHerramientas } from './StickerHerramientas';
import { Button } from './ui/button';

/**
 * Pantalla de acceso: alterna entre iniciar sesión y registrarse.
 *
 * El enlace propio de Clerk ("¿No tenés cuenta?") se oculta porque navega a una
 * ruta que todavía no existe: el Router recién se monta después del login. En su
 * lugar usamos el boton de abajo, que cambia de vista con estado local. Sin esto
 * aparecian DOS enlaces "Registrate" y el de Clerk no hacía nada.
 */
const apariencia = () => ({
  // El azul y la letra del sistema, para que la tarjeta no desentone. El color
  // va ya resuelto: en un celular viejo, Clerk no sabe leer una variable CSS.
  variables: {
    colorPrimary:
      getComputedStyle(document.documentElement).getPropertyValue('--primario').trim() || undefined,
    fontFamily: 'var(--fuente)',
    borderRadius: '0.5rem',
  },
  elements: {
    footerAction: { display: 'none' },
    // La tarjeta ya vive dentro de nuestro contenedor centrado.
    rootBox: { width: '100%' },
    cardBox: { width: '100%' },
  },
});

export function PantallaLogin() {
  const [vista, setVista] = useState<'ingresar' | 'registrarse'>('ingresar');
  const [aparienciaClerk] = useState(apariencia);
  const esIngreso = vista === 'ingresar';

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-7 bg-background px-4 py-8 max-sm:justify-start max-sm:gap-5 max-sm:py-6">
      <div className="flex flex-col items-center gap-5">
        {/* El isologo es rojo: necesita fondo blanco. Se toca para ampliar. */}
        <PanelLogo alto={150} />

        <div className="flex items-center gap-4 text-left max-sm:flex-col max-sm:text-center">
          <StickerHerramientas tamano={64} />
          <div>
            <h1 data-slot="titulo" className="text-2xl font-semibold tracking-tight max-sm:text-xl">
              Sistema de Mantenimiento
            </h1>
            <p data-slot="texto" className="max-w-[34ch] text-muted-foreground max-sm:max-w-none">
              Gestión de stock, equipos informáticos y órdenes de compra.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 max-sm:w-full max-sm:[&>div]:w-full">
        {esIngreso ? (
          <SignIn routing="virtual" appearance={aparienciaClerk} />
        ) : (
          <SignUp routing="virtual" appearance={aparienciaClerk} />
        )}

        <p data-slot="texto" className="flex items-center gap-1 text-sm">
          {esIngreso ? '¿No tenés cuenta?' : '¿Ya tenés cuenta?'}
          <Button
            variant="link"
            className="px-1 max-sm:h-11"
            onClick={() => setVista(esIngreso ? 'registrarse' : 'ingresar')}
          >
            {esIngreso ? 'Registrate' : 'Iniciá sesión'}
          </Button>
        </p>
      </div>

      <footer className="text-center text-xs text-muted-foreground">
        Lácteos Las Tres S.R.L. · Sistema interno de mantenimiento
      </footer>
    </div>
  );
}
