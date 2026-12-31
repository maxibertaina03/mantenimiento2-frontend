import { cn } from 'cn';
import { useState } from 'react';
import { LogoLasTres } from './LogoLasTres';
import { VisorPantalla } from './VisorPantalla';

const TAMANO = {
  chico: 'rounded-md px-1.5 py-1',
  grande: 'rounded-xl px-4.5 py-3',
};

interface Props {
  /** Alto del logo dentro del panel. */
  alto?: number;
  /** Cuánto aire lleva alrededor: 'chico' en el menú, 'grande' en el ingreso. */
  tamano?: keyof typeof TAMANO;
  /** Si es false, el panel no se puede ampliar (barra móvil, por ejemplo). */
  ampliable?: boolean;
}

/**
 * Logo sobre panel blanco: el isologo es rojo y sobre otro color no se lee. Al
 * tocarlo se abre a pantalla completa, que es la forma de verlo en detalle
 * desde el celular, donde el panel es chico.
 */
export function PanelLogo({ alto = 64, tamano = 'grande', ampliable = true }: Props) {
  const [ampliado, setAmpliado] = useState(false);
  const panel = cn(
    'inline-flex shrink-0 items-center justify-center bg-white shadow-sm ring-1 ring-foreground/10',
    TAMANO[tamano],
  );

  if (!ampliable) {
    return (
      <span data-slot="panel-logo" className={panel}>
        <LogoLasTres alto={alto} />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        data-slot="panel-logo"
        className={cn(
          panel,
          'cursor-zoom-in transition outline-none hover:scale-103 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none',
        )}
        onClick={() => setAmpliado(true)}
        aria-label="Ampliar el logo de Lácteos Las Tres"
        title="Tocá para ampliar"
      >
        <LogoLasTres alto={alto} />
      </button>

      {ampliado && (
        <VisorPantalla etiqueta="Logo ampliado" alCerrar={() => setAmpliado(false)}>
          <div data-slot="visor-logo" className="flex rounded-2xl bg-white p-[4vmin] shadow-2xl">
            <LogoLasTres className="h-auto w-[min(78vw,78vh)]" />
          </div>
        </VisorPantalla>
      )}
    </>
  );
}
