import { UserButton } from '@clerk/clerk-react';
import { ChevronDown } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useContadorSolicitudes } from '@/api/solicitudes';
import { GRUPOS, useVisibles, type useSecciones } from '@/lib/menu';
import { P, usePuede } from '@/lib/permisos';
import { precargar } from '@/paginas/cargas';
import { PanelLogo } from './PanelLogo';
import { Badge } from './ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from './ui/sidebar';
import { VersionSistema } from './VersionSistema';

// Solo mostramos el control de sesión si Clerk está configurado.
const authActiva = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

/** El número de solicitudes sin revisar, para quien las revisa. */
function ContadorSolicitudes() {
  const puede = usePuede();
  const { data } = useContadorSolicitudes(puede(P.SOLICITUDES_VER));
  if (!data?.nuevas) return null;
  return (
    <Badge
      variant={data.urgentes > 0 ? 'alerta' : 'secondary'}
      className="ml-auto tabular-nums"
      title={
        data.urgentes > 0
          ? `${data.nuevas} sin revisar, ${data.urgentes} urgente(s)`
          : `${data.nuevas} sin revisar`
      }
    >
      {data.nuevas}
    </Badge>
  );
}

interface Props extends ReturnType<typeof useSecciones> {
  /** Al elegir una pantalla: en el celular, cierra el cajón. */
  alElegir?: () => void;
}

/**
 * Lo de adentro del menú: el logo, las secciones con sus opciones, la sesión y
 * la versión. Es el mismo en la computadora (al costado) y en el celular (en
 * el cajón); el marco lo pone `Layout`.
 */
export function MenuPrincipal({ abiertas, alternar, alElegir }: Props) {
  const visiblesDe = useVisibles();

  return (
    <>
      <SidebarHeader className="flex-row items-center gap-3 px-5 pt-5">
        <PanelLogo alto={30} tamano="chico" />
        <span className="min-w-0 leading-tight">
          <b className="block text-base font-bold tracking-tight">Mantenimiento</b>
          <small className="block text-xs font-medium text-muted-foreground">
            Lácteos Las Tres
          </small>
        </span>
      </SidebarHeader>

      <SidebarContent aria-label="Menú principal">
        {GRUPOS.map(({ titulo, opciones }) => {
          const visibles = visiblesDe(opciones);
          if (visibles.length === 0) return null;
          const abierta = !titulo || abiertas.has(titulo);

          const lista = (
            <SidebarMenu>
              {visibles.map(({ a, texto, Icono, exacta, contador }) => (
                <SidebarMenuItem key={a}>
                  <SidebarMenuButton
                    className="celular:min-h-11"
                    render={<NavLink to={a} end={exacta} />}
                    onClick={alElegir}
                    {...precargar(a)}
                  >
                    <Icono aria-hidden />
                    {texto}
                    {contador && <ContadorSolicitudes />}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          );

          if (!titulo) {
            return (
              <div key="inicio" role="group" aria-label="Inicio">
                {lista}
              </div>
            );
          }
          return (
            <Collapsible
              key={titulo}
              role="group"
              aria-label={titulo}
              className="pt-2"
              open={abierta}
              onOpenChange={() => alternar(titulo)}
            >
              <CollapsibleTrigger
                render={<SidebarGroupLabel className="group/titulo celular:min-h-11" />}
              >
                <span className="flex-1">{titulo}</span>
                {/* Cerrada, igual se ve si hay solicitudes sin revisar. */}
                {!abierta && visibles.some((o) => o.contador) && <ContadorSolicitudes />}
                <ChevronDown
                  className="size-3.5 -rotate-90 transition-transform group-aria-expanded/titulo:rotate-0 motion-reduce:transition-none"
                  aria-hidden
                />
              </CollapsibleTrigger>
              <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-150 data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
                {lista}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        {authActiva && <UserButton showName />}
        <VersionSistema />
      </SidebarFooter>
    </>
  );
}
