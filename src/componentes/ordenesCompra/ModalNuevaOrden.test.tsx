import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Proveedor } from '@/tipos/proveedor';
import { ModalNuevaOrden } from './ModalNuevaOrden';

/**
 * El alta de una orden de compra: el motivo es obligatorio y se puede decir
 * quién la pidió, que no siempre es quien la carga.
 */
const apiRequestMock = vi.fn();
vi.mock('@/lib/apiClient', () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
  ApiError: class extends Error {},
  ErrorServidorNoDisponible: class extends Error {},
}));

vi.mock('@/lib/pdfOrdenCompra', () => ({ descargarPdfOrdenCompra: vi.fn() }));

const RODAMIENTOS = { id: 'prov-1', nombre: 'Rodamientos Sur' } as Proveedor;
vi.mock('@/componentes/ComboProveedor', () => ({
  ComboProveedor: ({ onCambio }: { onCambio: (p: Proveedor | null) => void }) => (
    <button type="button" onClick={() => onCambio(RODAMIENTOS)}>
      elegir proveedor
    </button>
  ),
}));

const creadas: unknown[] = [];

beforeEach(() => {
  creadas.length = 0;
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  apiRequestMock.mockReset();
  apiRequestMock.mockImplementation((ruta: string, opciones?: { method?: string; body?: unknown }) => {
    if (ruta.startsWith('/usuarios/me')) {
      return Promise.resolve({ id: 'u-oficina', nombre: 'Oficina', rol: 'ADMIN' });
    }
    if (ruta === '/ordenes-compra/solicitantes') {
      return Promise.resolve([
        { id: 'u-facu', nombre: 'Facundo' },
        { id: 'u-oficina', nombre: 'Oficina' },
      ]);
    }
    if (ruta === '/ordenes-compra' && opciones?.method === 'POST') {
      creadas.push(opciones.body);
      return Promise.resolve({ id: 'oc-1', numero: 'OC-2026-0106' });
    }
    // El buscador de materiales pide una página, como la API real.
    if (ruta === '/materiales') {
      return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
    }
    if (ruta === '/tipos-equipo') {
      return Promise.resolve([{ id: 'tipo-notebook', nombre: 'Notebook', activo: true }]);
    }
    return Promise.resolve([]);
  });
});

function mostrar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const nodo: ReactNode = (
    <QueryClientProvider client={qc}>
      <ModalNuevaOrden abierto onCerrar={() => {}} />
    </QueryClientProvider>
  );
  return render(nodo);
}

async function completarSinMotivo(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.click(screen.getByText('elegir proveedor'));
  await usuario.type(screen.getByPlaceholderText(/Amoladora/i), 'Amoladora angular');
  await usuario.type(screen.getByLabelText('Unidades'), '1');
  await usuario.click(screen.getAllByRole('button', { name: /^Agregar$/i })[1]);
  await screen.findByText(/Agregado: Amoladora angular/i);
}

describe('ModalNuevaOrden — motivo y quién la pidió', () => {
  it('sin motivo no deja crear la orden', async () => {
    const usuario = userEvent.setup();
    mostrar();
    await completarSinMotivo(usuario);

    expect(screen.getByRole('button', { name: /crear orden/i })).toBeDisabled();

    // Solo espacios tampoco es un motivo.
    await usuario.type(screen.getByLabelText(/Motivo/), '   ');
    expect(screen.getByRole('button', { name: /crear orden/i })).toBeDisabled();
  });

  it('avisa que el motivo es interno y no sale en la orden del proveedor', () => {
    mostrar();
    expect(screen.getByText(/no sale en la orden que va al proveedor/i)).toBeInTheDocument();
  });

  it('manda el motivo y, si la pidió otro, quién', async () => {
    const usuario = userEvent.setup();
    mostrar();
    await completarSinMotivo(usuario);

    await usuario.type(screen.getByLabelText(/Motivo/), '  Para el taller  ');
    const pedidaPor = await screen.findByLabelText('Pedida por');
    // De entrada, quien la carga.
    await waitFor(() => expect(pedidaPor).toHaveValue('u-oficina'));
    await usuario.selectOptions(pedidaPor, 'u-facu');

    await usuario.click(screen.getByRole('button', { name: /crear orden/i }));

    await waitFor(() => expect(creadas).toHaveLength(1));
    expect(creadas[0]).toMatchObject({
      proveedorId: 'prov-1',
      motivo: 'Para el taller',
      pedidaPorId: 'u-facu',
    });
  });

  it('si la pide quien la carga, no manda pedidaPorId', async () => {
    const usuario = userEvent.setup();
    mostrar();
    await completarSinMotivo(usuario);
    await usuario.type(screen.getByLabelText(/Motivo/), 'Stock mínimo');
    await screen.findByLabelText('Pedida por');

    await usuario.click(screen.getByRole('button', { name: /crear orden/i }));

    await waitFor(() => expect(creadas).toHaveLength(1));
    expect(creadas[0]).toMatchObject({ motivo: 'Stock mínimo' });
    expect(creadas[0]).not.toHaveProperty('pedidaPorId');
  });
});

describe('ModalNuevaOrden — equipos de informática', () => {
  it('una notebook pide el tipo y viaja con el tipo de informática', async () => {
    // Al recibirla se da de alta en Informática, donde el tipo es obligatorio:
    // sin él la compra no se podría cerrar.
    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(screen.getByText('elegir proveedor'));
    await usuario.type(screen.getByPlaceholderText(/Amoladora/i), 'Notebook Lenovo');
    await usuario.selectOptions(screen.getByLabelText('Qué es'), 'INFORMATICA');
    await usuario.type(screen.getByLabelText('Unidades'), '3');

    const agregar = () => screen.getAllByRole('button', { name: /^Agregar$/i })[1];
    expect(agregar()).toBeDisabled();

    await usuario.selectOptions(await screen.findByLabelText('Tipo'), 'tipo-notebook');
    await usuario.click(agregar());
    await screen.findByText(/Agregado: Notebook Lenovo/i);

    await usuario.type(screen.getByLabelText(/Motivo/), 'Puestos nuevos de administración');
    await usuario.click(screen.getByRole('button', { name: /crear orden/i }));

    await waitFor(() => expect(creadas).toHaveLength(1));
    expect(creadas[0]).toMatchObject({
      renglones: [
        {
          descripcionEquipo: 'Notebook Lenovo',
          clasificacion: 'INFORMATICA',
          equipoItTipoId: 'tipo-notebook',
          cantidad: 3,
        },
      ],
    });
  });

  it('una herramienta no pide tipo ni consulta el catálogo de informática', async () => {
    const usuario = userEvent.setup();
    mostrar();
    await completarSinMotivo(usuario);

    expect(screen.queryByLabelText('Tipo')).not.toBeInTheDocument();
    expect(apiRequestMock.mock.calls.some(([r]) => r === '/tipos-equipo')).toBe(false);
  });
});