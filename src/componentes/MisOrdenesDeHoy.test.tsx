import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { haceCuanto, MisOrdenesDeHoy } from './MisOrdenesDeHoy';
import { capacidadesSegun } from '@/test/capacidades';

/** Hoy: las órdenes mías y las de cualquiera de mantenimiento, con «La hago yo». */
const apiRequestMock = vi.fn();
vi.mock('@/lib/apiClient', () => {
  class ApiError extends Error {}
  class ErrorServidorNoDisponible extends Error {}
  return {
    apiRequest: (...args: unknown[]) => apiRequestMock(...args),
    ApiError,
    ErrorServidorNoDisponible,
  };
});

const orden = (id: string, titulo: string, asignadoAId: string | null) => ({
  id,
  numero: `OT-2026-00${id}`,
  titulo,
  estado: 'ABIERTA',
  asignadoAId,
  asignadoANombre: asignadoAId ? 'Facundo' : null,
  equipoNombre: null,
  equipoItNombre: null,
  ubicacionNombre: id === '1' ? 'Saladero, Envase, Cuadra' : null,
  abiertaEn: new Date().toISOString(),
});

let deHoy: unknown[] = [];

beforeEach(() => {
  apiRequestMock.mockReset();
  deHoy = [orden('1', 'Pintar pisos', null), orden('2', 'Cambiar rodamiento', 'u1')];
  apiRequestMock.mockImplementation((ruta: string) => {
    if (ruta.startsWith('/usuarios/me')) {
      return Promise.resolve({
        id: 'u1',
        nombre: 'Facundo',
        rol: 'MANTENIMIENTO',
        capacidades: capacidadesSegun(['trabajos.ver', 'trabajos.editar']),
      });
    }
    if (ruta.startsWith('/permisos/mios')) {
      return Promise.resolve({
        rol: 'MANTENIMIENTO',
        permisos: ['trabajos.ver', 'trabajos.editar'],
      });
    }
    if (ruta === '/ordenes-trabajo/de-hoy') return Promise.resolve(deHoy);
    return Promise.resolve({});
  });
});

function mostrar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MisOrdenesDeHoy />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MisOrdenesDeHoy', () => {
  it('lo de cualquiera va primero, con sus sectores y «La hago yo»; lo mío se abre', async () => {
    const usuario = userEvent.setup();
    mostrar();

    const filas = await screen.findAllByRole('listitem');
    expect(filas[0]).toHaveTextContent('Pintar pisos');
    expect(filas[0]).toHaveTextContent('Sectores Saladero, Envase, Cuadra');
    expect(filas[0]).toHaveTextContent('Cualquiera de mantenimiento');
    expect(within(filas[1]).getByRole('button', { name: 'Abrir' })).toBeInTheDocument();
    expect(within(filas[1]).queryByRole('button', { name: /La hago yo/ })).toBeNull();

    await usuario.click(within(filas[0]).getByRole('button', { name: /La hago yo/ }));
    await waitFor(() =>
      expect(apiRequestMock).toHaveBeenCalledWith('/ordenes-trabajo/1/tomar', { method: 'POST' }),
    );
  });

  // Quién toma lo de cualquiera lo decide el backend: la pantalla no lo
  // vuelve a deducir de los permisos (así nació el error de «Hoy» de la 1.30.1).
  it('«La hago yo» sale de las capacidades de /usuarios/me, no de los permisos', async () => {
    const anterior = apiRequestMock.getMockImplementation()!;
    apiRequestMock.mockImplementation((ruta: string) => {
      if (ruta.startsWith('/usuarios/me')) {
        return Promise.resolve({
          id: 'u1',
          nombre: 'Facundo',
          rol: 'MANTENIMIENTO',
          capacidades: capacidadesSegun([]),
        });
      }
      return anterior(ruta);
    });
    mostrar();

    const filas = await screen.findAllByRole('listitem');
    expect(filas[0]).toHaveTextContent('Pintar pisos');
    // Tiene trabajos.editar, pero el backend dice que no toma lo de cualquiera.
    expect(screen.queryByRole('button', { name: /La hago yo/ })).toBeNull();
  });

  it('sin órdenes abiertas no ocupa lugar', async () => {
    deHoy = [];
    const { container } = mostrar();
    await waitFor(() =>
      expect(apiRequestMock).toHaveBeenCalledWith('/ordenes-trabajo/de-hoy'),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('dice hace cuánto está abierta', () => {
    const ahora = new Date('2026-12-07T12:00:00Z');
    expect(haceCuanto('2026-12-07T08:00:00Z', ahora)).toBe('abierta hoy');
    expect(haceCuanto('2026-12-06T08:00:00Z', ahora)).toBe('abierta ayer');
    expect(haceCuanto('2026-12-01T08:00:00Z', ahora)).toBe('abierta hace 6 días');
  });
});
