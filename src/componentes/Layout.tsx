import { Menu, MoreHorizontal } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BARRA_INFERIOR, useSecciones, useVisibles } from '@/lib/menu';
import { precargar } from '@/paginas/cargas';
import { Confirmaciones } from './Confirmaciones';
import { BannerServidor, Cargando } from './Estados';
import { MenuPrincipal } from './MenuPrincipal';
import { PanelLogo } from './PanelLogo';
import { Button } from './ui/button';
import { Sheet, SheetContent, SheetTitle } from './ui/sheet';
import { Sidebar } from './ui/sidebar';

/** Cada acceso de la barra de abajo. */
const ACCESO =
  'flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg text-[0.6875rem] font-semibold text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-primary aria-expanded:text-primary [&>svg]:size-5.5 aria-[current=page]:[&>svg]:stroke-[2.4]';

/** Estructura general: menú lateral + área de contenido.
 *  En celular el menú se vuelve un cajón deslizable (hamburguesa). */
export function Layout() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const cerrar = () => setMenuAbierto(false);
  const visiblesDe = useVisibles();
  const secciones = useSecciones(useLocation().pathname);

  // Si se gira la tablet y el menú pasa a estar al costado, el cajón sobra.
  useEffect(() => {
    const ancha = window.matchMedia?.('(min-width: 769px)');
    const alCambiar = () => ancha?.matches && setMenuAbierto(false);
    ancha?.addEventListener?.('change', alCambiar);
    return () => ancha?.removeEventListener?.('change', alCambiar);
  }, []);

  return (
    <div className="app">
      {/* Barra superior solo visible en celular */}
      <div
        data-slot="barra-superior"
        inert={menuAbierto}
        className="no-imprimir sticky top-0 z-30 hidden items-center gap-3 border-b bg-card px-4 py-2 celular:flex"
      >
        <Button
          variant="outline"
          className="size-11 bg-card"
          onClick={() => setMenuAbierto(true)}
          aria-label="Abrir menú"
          aria-haspopup="dialog"
          aria-expanded={menuAbierto}
        >
          <Menu className="size-5" aria-hidden />
        </Button>
        <PanelLogo alto={26} tamano="chico" ampliable={false} />
        <b className="text-base font-bold">Mantenimiento</b>
      </div>

      <Sidebar className="no-imprimir celular:hidden">
        <MenuPrincipal {...secciones} />
      </Sidebar>

      {/* No es modal a propósito: la ventanita de la sesión (Clerk) se dibuja
          fuera del cajón, y uno modal la cerraría antes de poder usarla. Lo de
          atrás no se puede tocar ni recorrer porque queda `inert`. */}
      <Sheet
        open={menuAbierto}
        modal={false}
        onOpenChange={(abierto, { reason, event }) => {
          if (reason === 'focus-out') return;
          const tocado = event.target;
          if (tocado instanceof Element && tocado.closest('[class*="cl-"]')) return;
          setMenuAbierto(abierto);
        }}
      >
        <SheetContent
          side="left"
          className="no-imprimir gap-0 bg-sidebar text-sidebar-foreground data-[side=left]:w-72"
        >
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <MenuPrincipal {...secciones} alElegir={cerrar} />
        </SheetContent>
      </Sheet>

      {/* `contenido` tiene su propio desplazamiento, y ahí adentro nada queda
          pegado abajo: donde hay una barra de guardar, se lo saca. */}
      <main
        className="contenido has-data-[slot=barra-guardar]:overflow-visible md:has-data-[slot=comparar-factura]:pb-4"
        inert={menuAbierto}
      >
        {/* Arranque en frio del backend: visible en cualquier pantalla. */}
        <BannerServidor />
        {/* Las pantallas se bajan al entrar (paginas/cargas.ts): mientras
            llega, el menú sigue a la vista. */}
        <Suspense fallback={<Cargando />}>
          <Outlet />
        </Suspense>
      </main>

      <Confirmaciones />

      <nav
        data-slot="barra-inferior"
        aria-label="Accesos rápidos"
        inert={menuAbierto}
        className="no-imprimir fixed inset-x-0 bottom-0 z-30 hidden auto-cols-fr grid-flow-col border-t bg-card/96 px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(16_24_40/0.06)] backdrop-blur-sm celular:grid"
      >
        {visiblesDe(BARRA_INFERIOR).map(({ a, texto, Icono }) => (
          <NavLink key={a} to={a} data-slot="acceso" className={ACCESO} {...precargar(a)}>
            <Icono aria-hidden />
            {texto}
          </NavLink>
        ))}
        <button
          type="button"
          data-slot="acceso"
          className={ACCESO}
          onClick={() => setMenuAbierto(true)}
          aria-label="Más opciones del menú"
          aria-haspopup="dialog"
          aria-expanded={menuAbierto}
        >
          <MoreHorizontal aria-hidden />
          Más
        </button>
      </nav>
    </div>
  );
}
