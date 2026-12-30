import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { P, type Permiso } from '@/lib/permisos';
import { Layout } from './Layout';

const apiRequestMock = vi.fn();
vi.mock('@/lib/apiClient', () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  ApiError: class extends Error {},
  ErrorServidorNoDisponible: class extends Error {},
}));

const TODOS = Object.values(P) as Permiso[];

/** Con qué permisos arranca cada rol en el servidor (`PRESETS` de permisos.ts). */
const ROLES = {
  ADMIN: TODOS,
  GERENCIA: TODOS.filter(
    (p) => p.endsWith('.ver') || p === P.CREDENCIALES_REVELAR || p === P.INFORMES_PERSONAL,
  ),
  ADMINISTRATIVO: [P.ORDENES_VER],
  MANTENIMIENTO: [
    P.MATERIALES_VER,
    P.MOVIMIENTOS_VER,
    P.MOVIMIENTOS_CREAR,
    P.PROVEEDORES_VER,
    P.ORDENES_VER,
    P.TAREAS_VER,
    P.PENDIENTES_VER,
    P.TRABAJOS_VER,
    P.SOLICITUDES_CREAR,
    P.SOLICITUDES_VER,
    P.CATALOGOS_VER,
  ],
  ENCARGADO_PLANTA: TODOS.filter((p) => !/^(it|credenciales|usuarios|permisos)\./.test(p)),
  SECTOR: [P.SOLICITUDES_CREAR],
} satisfies Record<string, Permiso[]>;

function mostrar(permisos: Permiso[], ruta = '/inicio', contador = { nuevas: 0, urgentes: 0 }) {
  apiRequestMock.mockImplementation((url: string) => {
    if (url === '/permisos/mios') return Promise.resolve({ rol: null, permisos });
    if (url.startsWith('/solicitudes')) return Promise.resolve(contador);
    return Promise.resolve({ version: '1.0.0', commit: 'abc' });
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const vista = render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<p>La pantalla</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const listo = () =>
    waitFor(() => expect(qc.getQueryData(['permisos', 'mios'])).toBeDefined());
  return { ...vista, listo };
}

/** El menú lateral, el de la computadora. */
const lateral = () => within(document.querySelector<HTMLElement>('aside')!);
const barra = () => within(screen.getByRole('navigation', { name: 'Accesos rápidos' }));
const enlaces = (donde: ReturnType<typeof within>) =>
  donde.queryAllByRole('link').map((a: HTMLElement) => a.getAttribute('href'));

async function abrirTodas() {
  const cerradas = () => lateral().queryAllByRole('button', { expanded: false });
  for (const b of cerradas()) await userEvent.click(b);
  await waitFor(() => expect(cerradas()).toHaveLength(0));
}

beforeEach(() => {
  apiRequestMock.mockReset();
  localStorage.clear();
});

describe('el menú muestra solo lo que cada rol puede usar', () => {
  const panol = ['/materiales', '/movimientos', '/movimientos/nuevo', '/inventario'];
  const mantenimiento = [
    '/calendario',
    '/pendientes',
    '/solicitudes',
    '/ordenes-trabajo',
    '/equipos',
    '/sectores',
    '/servicios',
  ];
  const compras = ['/ordenes-compra', '/proveedores'];
  const informes = ['/informes', '/mis-resultados'];
  const abajo = ['/inicio', '/materiales', '/movimientos/nuevo', '/calendario'];

  it.each<[keyof typeof ROLES, string[], string[]]>([
    [
      'ADMIN',
      [
        '/inicio',
        ...panol,
        ...mantenimiento,
        ...compras,
        ...informes,
        '/equipos-it',
        '/credenciales',
        '/usuarios',
        '/permisos',
      ],
      abajo,
    ],
    [
      'GERENCIA',
      [
        '/inicio',
        ...panol.filter((r) => r !== '/movimientos/nuevo'),
        ...mantenimiento.filter((r) => r !== '/solicitudes'),
        ...compras,
        ...informes,
        '/equipos-it',
        '/credenciales',
      ],
      ['/inicio', '/materiales', '/calendario'],
    ],
    ['ADMINISTRATIVO', ['/inicio', '/ordenes-compra', '/mis-resultados'], ['/inicio']],
    [
      'MANTENIMIENTO',
      [
        '/inicio',
        '/materiales',
        '/movimientos',
        '/movimientos/nuevo',
        '/calendario',
        '/pendientes',
        '/solicitudes',
        '/ordenes-trabajo',
        '/sectores',
        ...compras,
        '/mis-resultados',
      ],
      abajo,
    ],
    [
      'ENCARGADO_PLANTA',
      ['/inicio', ...panol, ...mantenimiento, ...compras, ...informes],
      abajo,
    ],
    ['SECTOR', ['/inicio', '/solicitudes', '/mis-resultados'], ['/inicio', '/solicitudes']],
  ])('%s', async (rol, delMenu, deLaBarra) => {
    const { listo } = mostrar(ROLES[rol]);
    await listo();
    await waitFor(() => expect(enlaces(barra())).toEqual(deLaBarra));
    await abrirTodas();
    expect(enlaces(lateral())).toEqual(delMenu);
  });

  it('sin los permisos todavía, no ofrece nada que después desaparezca', () => {
    mostrar([]);
    expect(enlaces(barra())).toEqual(['/inicio']);
  });
});

describe('las secciones del menú', () => {
  it('abre sola la de la pantalla actual y marca dónde se está', async () => {
    mostrar(ROLES.ADMIN, '/proveedores');
    const enlace = await screen.findByRole('link', { name: 'Proveedores' });
    expect(enlace).toHaveAttribute('aria-current', 'page');
    expect(lateral().getByRole('button', { name: 'Compras' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(lateral().getByRole('button', { name: 'Pañol' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('en «Nuevo movimiento» no marca también el historial', async () => {
    mostrar(ROLES.ADMIN, '/movimientos/nuevo');
    expect(await screen.findByRole('link', { name: 'Nuevo movimiento' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Historial' })).not.toHaveAttribute('aria-current');
  });

  it('recuerda las que se dejaron abiertas', async () => {
    const { unmount } = mostrar(ROLES.ADMIN);
    await userEvent.click(await screen.findByRole('button', { name: 'Pañol' }));
    unmount();
    mostrar(ROLES.ADMIN);
    expect(await screen.findByRole('link', { name: 'Historial' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pañol' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Historial' })).toBeNull());
  });

  it('avisa las solicitudes sin revisar aunque la sección esté cerrada', async () => {
    mostrar(ROLES.MANTENIMIENTO, '/inicio', { nuevas: 3, urgentes: 1 });
    const titulo = await screen.findByRole('button', { name: /Mantenimiento/ });
    expect(await within(titulo).findByTitle('3 sin revisar, 1 urgente(s)')).toHaveTextContent('3');
    await userEvent.click(titulo);
    const enlace = await screen.findByRole('link', { name: /Solicitudes/ });
    expect(within(enlace).getByText('3')).toBeInTheDocument();
    await waitFor(() => expect(within(titulo).queryByText('3')).toBeNull());
  });
});

describe('el menú en el celular', () => {
  const abrir = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Más opciones del menú' }));
    return within(await screen.findByRole('dialog', { name: 'Menú' }));
  };

  it('«Más» abre el cajón, y lo de atrás no se puede tocar', async () => {
    mostrar(ROLES.ADMIN);
    const cajon = await abrir();
    expect(await cajon.findByRole('button', { name: 'Pañol' })).toBeInTheDocument();
    expect(document.querySelector('main')).toHaveAttribute('inert');
  });

  it('tocar una sección no lo cierra; elegir una pantalla, sí', async () => {
    mostrar(ROLES.ADMIN);
    const cajon = await abrir();
    await userEvent.click(await cajon.findByRole('button', { name: 'Compras' }));
    const proveedores = await cajon.findByRole('link', { name: 'Proveedores' });
    expect(screen.getByRole('dialog', { name: 'Menú' })).toBeInTheDocument();
    await userEvent.click(proveedores);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull());
    expect(document.querySelector('main')).not.toHaveAttribute('inert');
  });

  it('Escape lo cierra', async () => {
    mostrar(ROLES.ADMIN);
    await abrir();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull());
  });

  it('REGRESION: usar la ventanita de la sesión, que se dibuja afuera, no lo cierra', async () => {
    mostrar(ROLES.ADMIN);
    await abrir();
    const deClerk = document.createElement('button');
    deClerk.className = 'cl-userButtonPopoverActionButton';
    const alSalir = vi.fn();
    deClerk.onclick = alSalir;
    document.body.append(deClerk);
    await userEvent.click(deClerk);
    expect(alSalir).toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Menú' })).toBeInTheDocument();
    deClerk.remove();
  });
});
