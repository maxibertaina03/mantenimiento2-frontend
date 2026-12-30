import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrdenesTrabajoPage } from './OrdenesTrabajoPage';
import { capacidadesSegun } from '@/test/capacidades';

/**
 * Órdenes de trabajo.
 *
 * Lo que más importa proteger acá es quién puede atar una orden a un equipo:
 * mantenimiento todavía no ve el módulo de equipos, así que carga la orden sin
 * máquina y un administrador la relaciona después.
 */
const apiRequestMock = vi.fn();
vi.mock('@/lib/apiClient', () => {
  class ApiError extends Error {
    constructor(
      public readonly statusCode: number,
      mensaje: string,
    ) {
      super(mensaje);
    }
  }
  class ErrorServidorNoDisponible extends Error {}
  return {
    apiRequest: (...args: unknown[]) => apiRequestMock(...args),
    ApiError,
    ErrorServidorNoDisponible,
  };
});

const ORDEN = {
  id: '11111111-1111-4111-8111-111111111111',
  numero: 'OT-2026-0001',
  titulo: 'Perdida en la bomba de recibo',
  descripcion: 'Pierde por el sello desde el lunes',
  tipo: 'CORRECTIVO',
  estado: 'ABIERTA',
  equipoId: null,
  equipoNombre: null,
  equipoCodigo: null,
  abiertaEn: '2026-09-21T10:00:00.000Z',
  fecha: '2026-09-21T10:00:00.000Z',
  ejecutor: 'INTERNO',
  proveedorId: null,
  proveedorNombre: null,
  costoManoObra: null,
  horasParada: null,
  planId: null,
  planNombre: null,
  abiertaPorId: 'u1',
  abiertaPorNombre: 'Facundo',
  asignadoAId: 'u1',
  asignadoANombre: 'Facundo',
  resolucion: null,
  cerradaEn: null,
  cerradaPorId: null,
  cerradaPorNombre: null,
  motivoAnulacion: null,
  creadoEn: '2026-09-21T10:00:00.000Z',
  materiales: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      ordenTrabajoId: '11111111-1111-4111-8111-111111111111',
      materialId: 'm1',
      cantidad: 2,
      movimientoId: 'mov-1',
      materialNombre: 'Reten 40x72x10',
      unidad: 'u',
      registradoPorId: 'u1',
      creadoEn: '2026-09-21T11:00:00.000Z',
    },
  ],
};

/** Los permisos que devuelve el backend en cada test. */
let permisos: string[] = [];

beforeEach(() => {
  apiRequestMock.mockReset();
  permisos = ['trabajos.ver', 'trabajos.editar', 'materiales.ver'];

  apiRequestMock.mockImplementation((rutaCruda: string) => {
    const ruta = String(rutaCruda ?? '');
    if (ruta === '/sectores') {
      return Promise.resolve([{ id: 's1', nombre: 'Saladero' }]);
    }
    if (ruta.startsWith('/usuarios/me')) {
      return Promise.resolve({
        id: 'u1',
        nombre: 'Facundo',
        rol: 'MANTENIMIENTO',
        capacidades: capacidadesSegun(permisos),
      });
    }
    if (ruta.startsWith('/permisos/mios')) {
      return Promise.resolve({ rol: 'MANTENIMIENTO', permisos });
    }
    if (ruta.startsWith('/ordenes-trabajo/asignables')) {
      return Promise.resolve([
        { id: 'u1', nombre: 'Facundo' },
        { id: 'u2', nombre: 'Leandro' },
      ]);
    }
    if (ruta === '/ordenes-trabajo/equipos-it') {
      return Promise.resolve([
        {
          id: 'pc2',
          nombre: 'Dell Optiplex',
          codigo: 'PC2',
          tipo: 'PC escritorio',
          sector: 'Administración',
          estado: 'EN_USO',
          responsable: 'Laura',
        },
      ]);
    }
    if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta)) {
      return Promise.resolve({
        ...ORDEN,
        resumen: { materialesDistintos: 1, unidadesTotales: 2 },
      });
    }
    if (ruta.startsWith('/ordenes-trabajo')) {
      return Promise.resolve({ datos: [ORDEN], total: 1, pagina: 1, limite: 20 });
    }
    return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
  });
});

function mostrar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const nodo: ReactNode = (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <OrdenesTrabajoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(nodo);
}

describe('OrdenesTrabajoPage', () => {
  it('lista las ordenes con su numero y lo que se hizo', async () => {
    mostrar();

    expect(await screen.findByText('OT-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Perdida en la bomba de recibo')).toBeInTheDocument();
    // getAllByText: "Correctivo" tambien es una opcion del filtro de tipo.
    expect(screen.getAllByText('Correctivo').length).toBeGreaterThan(0);
  });

  it('el detalle muestra los materiales que salieron del paniol', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));

    expect(await screen.findByRole('heading', { name: /Orden OT-2026-0001/ })).toBeInTheDocument();
    expect(screen.getByText('Reten 40x72x10')).toBeInTheDocument();
  });

  it('REGRESION: sin permiso de ver equipos no se ofrece atar la orden a una maquina', async () => {
    // Es el caso de mantenimiento hoy. Si el selector apareciera, elegirian
    // cualquier equipo con tal de poder guardar, y eso ensucia el historial de
    // esa maquina con trabajos que no le corresponden.
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await screen.findByRole('heading', { name: /Nueva orden de trabajo/i });

    expect(screen.queryByRole('option', { name: 'Una máquina' })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Qué pasó/i)).toBeInTheDocument();
  });

  it('con permiso de ver equipos, el selector aparece', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'materiales.ver', 'equipos.ver'];
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));

    expect(await screen.findByRole('option', { name: 'Una máquina' })).toBeInTheDocument();
  });

  it('una orden puede ser sobre un sector de la planta', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Instalación eléctrica');
    await usuario.selectOptions(screen.getByLabelText(/Sobre qué es/i), 'sector');
    await usuario.selectOptions(await screen.findByLabelText(/^Sector/), 's1');
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body).toMatchObject({
        titulo: 'Instalación eléctrica',
        sectorIds: ['s1'],
        equipoId: undefined,
      });
    });
  });

  it('REGRESION: sin permiso sobre informatica no se ofrece una PC', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await screen.findByRole('heading', { name: /Nueva orden de trabajo/i });

    expect(screen.queryByRole('option', { name: /equipo de informática/i })).not.toBeInTheDocument();
  });

  it('mantenimiento abre una orden sobre una PC sin ver la ficha de informatica', async () => {
    // Tiene trabajos.informatica pero no it.ver: elige la PC por el endpoint
    // de trabajos, que no trae especificaciones ni contraseñas.
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.informatica'];
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('No arranca la PC de administración');
    await usuario.selectOptions(screen.getByLabelText(/Sobre qué es/i), 'informatica');

    // Sin elegir el equipo no se puede abrir: sería una orden sobre nada.
    expect(screen.getByRole('button', { name: /abrir orden/i })).toBeDisabled();

    await usuario.click(screen.getByLabelText('Equipo de informática'));
    await usuario.click(await screen.findByRole('option', { name: /Dell Optiplex/ }));
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body).toMatchObject({
        titulo: 'No arranca la PC de administración',
        equipoItId: 'pc2',
        equipoId: undefined,
      });
    });
    expect(apiRequestMock.mock.calls.some(([r]) => String(r).startsWith('/equipos-it'))).toBe(
      false,
    );
  });

  it('el filtro de sobre que es viaja al servidor', async () => {
    mostrar();
    await userEvent.selectOptions(
      await screen.findByLabelText('Filtrar por máquina, informática o sector'),
      'INFORMATICA',
    );
    await waitFor(() => {
      const listados = apiRequestMock.mock.calls.filter(([r]) => r === '/ordenes-trabajo');
      expect((listados.at(-1)?.[1] as { query: object }).query).toMatchObject({
        sobre: 'INFORMATICA',
      });
    });
  });

  it('abrir una orden manda el titulo y el tipo', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Cambio de rodamiento');
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body).toMatchObject({ titulo: 'Cambio de rodamiento', tipo: 'CORRECTIVO' });
    });
  });

  it('REGRESION: sin permiso de editar no se puede abrir ni cargar nada', async () => {
    // Gerencia mira y no toca. El boton de alta no tiene que estar.
    permisos = ['trabajos.ver'];
    mostrar();

    expect(await screen.findByText('OT-2026-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nueva orden/i })).not.toBeInTheDocument();
  });

  it('una orden cerrada muestra que se hizo y no deja cargar materiales', async () => {
    apiRequestMock.mockImplementation((rutaCruda: string) => {
      const ruta = String(rutaCruda ?? '');
      if (ruta.startsWith('/usuarios/me')) {
        return Promise.resolve({
          id: 'u1',
          nombre: 'Facundo',
          rol: 'MANTENIMIENTO',
          capacidades: capacidadesSegun(permisos),
        });
      }
      if (ruta.startsWith('/permisos/mios')) {
        return Promise.resolve({ rol: 'MANTENIMIENTO', permisos });
      }
      const cerrada = {
        ...ORDEN,
        estado: 'CERRADA',
        resolucion: 'Se cambio el sello mecanico',
        cerradaEn: '2026-09-21T15:00:00.000Z',
        cerradaPorNombre: 'Facundo',
      };
      if (ruta.startsWith('/ordenes-trabajo/asignables')) return Promise.resolve([]);
      if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta)) {
        return Promise.resolve({
          ...cerrada,
          resumen: { materialesDistintos: 1, unidadesTotales: 2 },
        });
      }
      if (ruta.startsWith('/ordenes-trabajo')) {
        return Promise.resolve({ datos: [cerrada], total: 1, pagina: 1, limite: 20 });
      }
      return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
    });

    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));

    expect(await screen.findByText('Se cambio el sello mecanico')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^usar$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reabrir/i })).toBeInTheDocument();
  });
});

describe('el trabajo es de quien lo tiene asignado', () => {
  /** La misma orden, pero a cargo de otra persona. */
  const deOtro = { ...ORDEN, asignadoAId: 'u2', asignadoANombre: 'Leandro' };

  const mockearDeOtro = () => {
    apiRequestMock.mockImplementation((rutaCruda: string) => {
      const ruta = String(rutaCruda ?? '');
      if (ruta.startsWith('/usuarios/me')) {
        return Promise.resolve({
          id: 'u1',
          nombre: 'Facundo',
          rol: 'MANTENIMIENTO',
          capacidades: capacidadesSegun(permisos),
        });
      }
      if (ruta.startsWith('/permisos/mios')) {
        return Promise.resolve({ rol: 'MANTENIMIENTO', permisos });
      }
      if (ruta.startsWith('/ordenes-trabajo/asignables')) {
        return Promise.resolve([
          { id: 'u1', nombre: 'Facundo' },
          { id: 'u2', nombre: 'Leandro' },
        ]);
      }
      if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta)) {
        return Promise.resolve({ ...deOtro, resumen: { materialesDistintos: 1, unidadesTotales: 2 } });
      }
      if (ruta.startsWith('/ordenes-trabajo')) {
        return Promise.resolve({ datos: [deOtro], total: 1, pagina: 1, limite: 20 });
      }
      return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
    });
  };

  it('la lista dice de quien es cada trabajo', async () => {
    mostrar();
    // En la tabla; el nombre también está en el filtro por responsable.
    const enLaTabla = (await screen.findAllByText('Facundo')).filter((e) => e.closest('td'));
    expect(enLaTabla.length).toBeGreaterThan(0);
    expect(screen.getByText(/\(vos\)/)).toBeInTheDocument();
  });

  it('los filtros nuevos viajan al servidor: demoradas y con parada', async () => {
    mostrar();
    await userEvent.click(await screen.findByLabelText(/Demoradas/));
    await userEvent.click(screen.getByLabelText('Con horas de parada'));
    await waitFor(() => {
      const listados = apiRequestMock.mock.calls.filter(([r]) => r === '/ordenes-trabajo');
      expect((listados.at(-1)?.[1] as { query: object }).query).toMatchObject({
        demoradas: 'true',
        conParada: 'true',
      });
    });
  });

  it('REGRESION: un trabajo de otro se ve pero no se puede cargar ni cerrar', async () => {
    // Sin esto, "asignada a" seria una etiqueta decorativa y dos personas
    // podrian cargar repuestos sobre el mismo trabajo sin saberlo.
    mockearDeOtro();
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await screen.findByRole('heading', { name: /Orden OT-2026-0001/ });

    expect(screen.getByText(/es de Leandro/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^usar$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cerrar orden/i })).not.toBeInTheDocument();
    // Pero el material que ya se cargo se ve igual: saber que pasa es de todos.
    expect(screen.getByText('Reten 40x72x10')).toBeInTheDocument();
  });

  it('el trabajo propio si se puede cargar y cerrar', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));

    expect(await screen.findByRole('button', { name: /^usar$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cerrar orden/i })).toBeInTheDocument();
  });

  it('al abrir una orden se puede elegir a quien se le asigna', async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Cambio de rodamiento');
    await usuario.selectOptions(screen.getByLabelText(/Asignar a/i), 'u2');
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body).toMatchObject({ asignadoAId: 'u2' });
    });
  });

  it('sin elegir a nadie, no se manda asignado: queda para uno mismo', async () => {
    // El backend lo resuelve asi. Mandar el propio id desde la pantalla seria
    // repetir en dos lados una regla que ya vive en uno.
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Reviso la bomba');
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body.asignadoAId).toBeUndefined();
    });
  });

  it('REGRESION: sin el permiso de asignar no se ofrece reasignar', async () => {
    // Es la unica accion que no exige ser el duenio, por eso pide permiso aparte.
    mockearDeOtro();
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await screen.findByText(/es de Leandro/i);

    expect(screen.queryByRole('button', { name: /reasignar/i })).not.toBeInTheDocument();
  });

  it('con el permiso, el admin puede pasarle el trabajo a otro', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.asignar'];
    mockearDeOtro();
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    const selector = await screen.findByLabelText(/Pasarle el trabajo/i);
    // Leandro no aparece: ya la tiene, ofrecerselo no tendria sentido.
    expect(within(selector).queryByRole('option', { name: 'Leandro' })).not.toBeInTheDocument();

    await usuario.selectOptions(selector, 'u1');
    await usuario.click(screen.getByRole('button', { name: /reasignar/i }));

    await waitFor(() => {
      const llamada = apiRequestMock.mock.calls.find((c) => String(c[0]).includes('/reasignar'));
      expect(llamada?.[1].body).toEqual({ asignadoAId: 'u1' });
    });
  });
});

describe('eliminar una orden', () => {
  /** Una orden anulada, que es la unica que se puede borrar. */
  const anulada = { ...ORDEN, estado: 'ANULADA', motivoAnulacion: 'Era de prueba' };

  const mockearAnulada = () => {
    apiRequestMock.mockImplementation((rutaCruda: string, opciones?: { method?: string }) => {
      const ruta = String(rutaCruda ?? '');
      if (ruta.startsWith('/usuarios/me')) {
        return Promise.resolve({
          id: 'u1',
          nombre: 'Maximo',
          rol: 'ADMIN',
          capacidades: capacidadesSegun(permisos),
        });
      }
      if (ruta.startsWith('/permisos/mios')) return Promise.resolve({ rol: 'ADMIN', permisos });
      if (opciones?.method === 'DELETE') return Promise.resolve(undefined);
      if (ruta.startsWith('/ordenes-trabajo/asignables')) return Promise.resolve([]);
      if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta)) {
        return Promise.resolve({ ...anulada, resumen: { materialesDistintos: 1, unidadesTotales: 2 } });
      }
      if (ruta.startsWith('/ordenes-trabajo')) {
        return Promise.resolve({ datos: [anulada], total: 1, pagina: 1, limite: 20 });
      }
      return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
    });
  };

  it('el administrador puede borrar una orden anulada', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.eliminar'];
    mockearAnulada();

    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await usuario.click(await screen.findByRole('button', { name: /^eliminar$/i }));
    const pregunta = await screen.findByRole('alertdialog', { name: /¿Eliminar la orden/ });
    await usuario.click(within(pregunta).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      const borrado = apiRequestMock.mock.calls.find((c) => c[1]?.method === 'DELETE');
      expect(borrado?.[0]).toContain('/ordenes-trabajo/');
    });
  });

  it('REGRESION: sin confirmar no se borra nada', async () => {
    // Es la unica accion del modulo que no deja rastro de lo que hubo.
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.eliminar'];
    mockearAnulada();

    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await usuario.click(await screen.findByRole('button', { name: /^eliminar$/i }));
    const pregunta = await screen.findByRole('alertdialog', { name: /¿Eliminar la orden/ });
    await usuario.click(within(pregunta).getByRole('button', { name: 'Cancelar' }));

    expect(apiRequestMock.mock.calls.filter((c) => c[1]?.method === 'DELETE')).toHaveLength(0);
  });

  it('REGRESION: sin el permiso de eliminar, el boton no esta', async () => {
    // Mantenimiento abre, carga y cierra, pero no hace desaparecer ordenes.
    permisos = ['trabajos.ver', 'trabajos.editar'];
    mockearAnulada();

    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await screen.findByText(/Era de prueba/);

    expect(screen.queryByRole('button', { name: /^eliminar$/i })).not.toBeInTheDocument();
  });

  it('REGRESION: una orden abierta no ofrece eliminar', async () => {
    // Borrar son dos pasos: primero anular, que pide el motivo.
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.eliminar'];
    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    await screen.findByRole('heading', { name: /Orden OT-2026-0001/ });

    expect(screen.queryByRole('button', { name: /^eliminar$/i })).not.toBeInTheDocument();
  });
});

describe('TrabajosDelEquipo', () => {
  it('REGRESION: sin permiso de ver trabajos, la ficha del equipo no pide nada', async () => {
    // Pedirlo igual daria un 403 y una pantalla con un error rojo por una
    // seccion que esa persona ni tendria que ver.
    permisos = ['equipos.ver'];
    const { TrabajosDelEquipo } = await import('@/componentes/TrabajosDelEquipo');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TrabajosDelEquipo equipoId="eq-7" equipoNombre="Bomba recibo 7" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(
        apiRequestMock.mock.calls.filter((c) => String(c[0]).startsWith('/ordenes-trabajo')),
      ).toHaveLength(0);
    });
  });

  it('muestra las ordenes del equipo con lo que se uso', async () => {
    permisos = ['equipos.ver', 'trabajos.ver'];
    const { TrabajosDelEquipo } = await import('@/componentes/TrabajosDelEquipo');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <TrabajosDelEquipo equipoId="eq-7" equipoNombre="Bomba recibo 7" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('OT-2026-0001')).toBeInTheDocument();
    expect(screen.getByText(/Reten 40x72x10 \(2 u\)/)).toBeInTheDocument();
  });
});

describe('registrar un trabajo desde la ficha de una maquina', () => {
  const abrirFormulario = async (usuario: ReturnType<typeof userEvent.setup>) => {
    const { RegistrarTrabajoEquipo } = await import('@/componentes/RegistrarTrabajoEquipo');
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <RegistrarTrabajoEquipo
            equipoId="eq-7"
            equipoNombre="Bomba recibo 7"
            planes={[{ id: 'plan-1', nombre: 'Cambio de aceite' }]}
            onCerrar={() => {}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    return usuario;
  };

  it('manda la resolucion, que es lo que hace que nazca cerrada', async () => {
    // Es el punto del cambio: desde la ficha se registra un hecho consumado en
    // un paso, y sale una orden de trabajo ya cerrada.
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Perdida por el sello');
    await usuario.click(screen.getByLabelText(/Qué se hizo/i));
    await usuario.paste('Se cambio el sello');
    await usuario.click(screen.getByRole('button', { name: /registrar trabajo/i }));

    await waitFor(() => {
      const alta = apiRequestMock.mock.calls.find(
        (c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST',
      );
      expect(alta?.[1].body).toMatchObject({
        titulo: 'Perdida por el sello',
        resolucion: 'Se cambio el sello',
        equipoId: 'eq-7',
      });
    });
  });

  it('REGRESION: servicio externo ofrece buscar el proveedor, y nunca pide mas de 100', async () => {
    // Antes era un desplegable que pedia 200 proveedores de una vez. El
    // servidor acepta 100 como maximo, rechazaba el pedido y el desplegable
    // quedaba vacio: no habia forma de elegir quien hizo el trabajo.
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    await usuario.click(screen.getByRole('button', { name: /Más datos/i }));
    await usuario.selectOptions(screen.getByLabelText(/Quién lo hizo/i), 'EXTERNO');

    expect(screen.getByPlaceholderText(/Buscar proveedor/i)).toBeInTheDocument();
    const pedidos = apiRequestMock.mock.calls.filter((c) => c[0] === '/proveedores');
    for (const [, opciones] of pedidos) {
      expect(Number(opciones?.query?.limite ?? 0)).toBeLessThanOrEqual(100);
    }
  });

  it('REGRESION: sin contar que se hizo no se puede registrar', async () => {
    // Sin ese texto queda el mismo vacio que habia antes: se sabe que material
    // salio pero no para que sirvio.
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Algo se rompio');

    expect(screen.getByRole('button', { name: /registrar trabajo/i })).toBeDisabled();
  });

  it('los datos de costo estan plegados hasta que se piden', async () => {
    // El que solo anota que cambio un reten no tiene que encontrarse con diez
    // campos.
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    expect(screen.queryByLabelText(/Costo de mano de obra/i)).not.toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /más datos/i }));

    expect(screen.getByLabelText(/Costo de mano de obra/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Horas de parada/i)).toBeInTheDocument();
  });

  it('REGRESION: un service externo exige decir que proveedor', async () => {
    // Sin eso no se podria contestar cuanto se gasto con cada proveedor.
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Service de caldera');
    await usuario.click(screen.getByLabelText(/Qué se hizo/i));
    await usuario.paste('Vino el service anual');
    await usuario.click(screen.getByRole('button', { name: /más datos/i }));
    await usuario.selectOptions(screen.getByLabelText(/Quién lo hizo/i), 'EXTERNO');

    expect(screen.getByRole('button', { name: /registrar trabajo/i })).toBeDisabled();
  });

  it('ofrece el plan de mantenimiento de esa maquina', async () => {
    const usuario = userEvent.setup();
    await abrirFormulario(usuario);

    expect(screen.getByRole('option', { name: 'Cambio de aceite' })).toBeInTheDocument();
  });
});

describe('una orden que se hace en un taller de afuera', () => {
  /** El tubo, en GENINETTO: el trabajo lo hace el taller. */
  const externa = {
    ...ORDEN,
    titulo: 'Llenar el tubo de argon',
    ejecutor: 'EXTERNO',
    proveedorId: 'prov-1',
    proveedorNombre: 'GENINETTO',
    materiales: [],
  };

  const mockearExterna = (rol: 'MANTENIMIENTO' | 'ADMIN', asignadoAId = 'u1') => {
    const orden = { ...externa, asignadoAId, asignadoANombre: asignadoAId === 'u1' ? 'Facundo' : 'Leandro' };
    apiRequestMock.mockImplementation((rutaCruda: string) => {
      const ruta = String(rutaCruda ?? '');
      if (ruta.startsWith('/usuarios/me')) return Promise.resolve({
          id: 'u1',
          nombre: 'Facundo',
          rol,
          capacidades: capacidadesSegun(permisos),
        });
      if (ruta.startsWith('/permisos/mios')) return Promise.resolve({ rol, permisos });
      if (ruta.startsWith('/ordenes-trabajo/asignables')) {
        return Promise.resolve([
          { id: 'u1', nombre: 'Facundo' },
          { id: 'u2', nombre: 'Leandro' },
        ]);
      }
      if (ruta.endsWith('/envios')) return Promise.resolve([]);
      if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta)) {
        return Promise.resolve({ ...orden, resumen: { materialesDistintos: 0, unidadesTotales: 0 } });
      }
      if (ruta.startsWith('/ordenes-trabajo')) {
        return Promise.resolve({ datos: [orden], total: 1, pagina: 1, limite: 20 });
      }
      return Promise.resolve({ datos: [], total: 0, pagina: 1, limite: 20 });
    });
  };

  it('a quien la tiene: volvió del taller y mandársela; sin cargar materiales ni pasarla a otro', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.asignar'];
    mockearExterna('ADMIN');
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));

    expect(await screen.findByRole('button', { name: /volvió del taller/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mandársela al taller/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^usar$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /materiales/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Pasarle el trabajo/i)).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /envíos/i })).toBeInTheDocument();
  });

  it('si la tiene otro, el admin sí puede pasársela a alguien (para destrabarla)', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.asignar'];
    mockearExterna('ADMIN', 'u2');
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /^ver$/i }));
    expect(await screen.findByLabelText(/Pasarle el trabajo/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /volvió del taller/i })).not.toBeInTheDocument();
  });
});

describe('cualquiera de mantenimiento y varios sectores', () => {
  /** Lo mismo que arriba, con tres sectores y la orden que se pida. */
  const conTresSectores = (orden: Record<string, unknown> = ORDEN) => {
    const anterior = apiRequestMock.getMockImplementation()!;
    apiRequestMock.mockImplementation((rutaCruda: string, opciones?: unknown) => {
      const ruta = String(rutaCruda ?? '');
      if (ruta === '/sectores') {
        return Promise.resolve([
          { id: 's1', nombre: 'Saladero' },
          { id: 's2', nombre: 'Envase' },
          { id: 's3', nombre: 'Cuadra' },
        ]);
      }
      if (/^\/ordenes-trabajo\/[^/]+$/.test(ruta) && !ruta.endsWith('asignables')) {
        return Promise.resolve({ ...orden, resumen: { materialesDistintos: 0, unidadesTotales: 0 } });
      }
      if (ruta === '/ordenes-trabajo' && !(opciones as { method?: string })?.method) {
        return Promise.resolve({ datos: [orden], total: 1, pagina: 1, limite: 20 });
      }
      return anterior(rutaCruda, opciones);
    });
  };

  const altaEnviada = () =>
    apiRequestMock.mock.calls.find((c) => c[0] === '/ordenes-trabajo' && c[1]?.method === 'POST')?.[1]
      .body;

  it('el encargado arranca en «cualquiera de mantenimiento», y una orden va a tres sectores', async () => {
    permisos = ['trabajos.ver', 'trabajos.editar', 'trabajos.asignar'];
    conTresSectores();
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    expect(screen.getByLabelText('Asignar a')).toHaveValue('cualquiera');
    await usuario.click(screen.getByLabelText(/Qué pasó/i));
    await usuario.paste('Pintar pisos');
    await usuario.selectOptions(screen.getByLabelText(/Sobre qué es/i), 'sector');
    await usuario.selectOptions(await screen.findByLabelText('Sector'), 's1');
    await usuario.selectOptions(screen.getByLabelText('Agregar otro sector'), 's2');
    await usuario.selectOptions(screen.getByLabelText('Agregar otro sector'), 's3');
    // Uno de más: se saca con la cruz y se vuelve a poner.
    await usuario.click(screen.getByRole('button', { name: 'Sacar Envase' }));
    await usuario.selectOptions(screen.getByLabelText('Agregar otro sector'), 's2');
    await usuario.click(screen.getByRole('button', { name: /abrir orden/i }));

    await waitFor(() =>
      expect(altaEnviada()).toMatchObject({
        titulo: 'Pintar pisos',
        sectorIds: ['s1', 's3', 's2'],
        paraCualquiera: true,
      }),
    );
    expect(altaEnviada()).not.toHaveProperty('asignadoAId');
  });

  it('un operario arranca en «para mí»', async () => {
    conTresSectores();
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole('button', { name: /nueva orden/i }));
    expect(screen.getByLabelText('Asignar a')).toHaveValue('');
  });

  it('una orden sin tomar se ofrece con «La hago yo» y avisa de qué se trata', async () => {
    conTresSectores({ ...ORDEN, asignadoAId: null, asignadoANombre: null, materiales: [] });
    const usuario = userEvent.setup();
    mostrar();

    expect(await screen.findByText('Cualquiera de mantenimiento')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: /^ver$/i }));
    await usuario.click(await screen.findByRole('button', { name: /La hago yo/ }));

    await waitFor(() =>
      expect(apiRequestMock).toHaveBeenCalledWith(`/ordenes-trabajo/${ORDEN.id}/tomar`, {
        method: 'POST',
      }),
    );
    expect(screen.getByText(/nadie la tomó todavía/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cerrar orden/i })).not.toBeInTheDocument();
  });
});
