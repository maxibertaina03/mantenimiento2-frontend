import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VenceManana } from './VenceManana';
import { capacidadesSegun } from '@/test/capacidades';

/**
 * «Vence mañana» y lo que es para cualquiera de mantenimiento.
 *
 * REGRESION (2026-12-14): se lo mostraba solo a quien hace tareas pero no las
 * reparte. En la planta mantenimiento también reparte (tiene tareas.asignar),
 * y lo de cualquiera dejó de aparecerle a todos.
 */
const apiRequestMock = vi.fn();
vi.mock('@/lib/apiClient', () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  ApiError: class extends Error {},
  ErrorServidorNoDisponible: class extends Error {},
}));

const tarea = (titulo: string, asignadoAId: string | null) => ({
  id: titulo,
  titulo,
  fecha: '2026-12-15',
  estado: 'PENDIENTE',
  asignadoAId,
  planId: 'plan-1',
  rutinaId: null,
  cadaDias: 30,
  equipoNombre: null,
  equipoItNombre: null,
});

function preparar(permisos: string[]) {
  apiRequestMock.mockImplementation((rutaCruda?: string) => {
    const ruta = String(rutaCruda ?? '');
    if (ruta.startsWith('/usuarios/me')) {
      return Promise.resolve({
        id: 'u-facu',
        nombre: 'Facundo',
        rol: 'MANTENIMIENTO',
        capacidades: capacidadesSegun(permisos),
      });
    }
    if (ruta.startsWith('/permisos/mios')) {
      return Promise.resolve({ rol: 'MANTENIMIENTO', permisos });
    }
    if (ruta === '/calendario') {
      return Promise.resolve({
        tareas: [
          tarea('Cambiar filtro del compresor', null),
          tarea('Engrasar la cinta', 'u-facu'),
          tarea('Revisar la caldera', 'u-otro'),
        ],
      });
    }
    return Promise.resolve([]);
  });
}

function mostrar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const nodo: ReactNode = (
    <QueryClientProvider client={qc}>
      <VenceManana />
    </QueryClientProvider>
  );
  return render(nodo);
}

beforeEach(() => apiRequestMock.mockReset());

describe('VenceManana — lo de cualquiera de mantenimiento', () => {
  it('le aparece también a quien puede repartir tareas', async () => {
    preparar(['tareas.ver', 'tareas.editar', 'tareas.asignar']);
    mostrar();

    expect(await screen.findByText('Cambiar filtro del compresor')).toBeInTheDocument();
    expect(screen.getByText('Engrasar la cinta')).toBeInTheDocument();
    // Lo que es de otro, no.
    expect(screen.queryByText('Revisar la caldera')).not.toBeInTheDocument();
  });

  it('a quien solo mira el calendario no le aparece lo de cualquiera', async () => {
    preparar(['tareas.ver']);
    mostrar();

    expect(await screen.findByText('Engrasar la cinta')).toBeInTheDocument();
    expect(screen.queryByText('Cambiar filtro del compresor')).not.toBeInTheDocument();
  });
});
