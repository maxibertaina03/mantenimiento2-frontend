import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BarraFiltros, CabeceraPagina, Paginacion } from './Pagina';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';

describe('Paginacion', () => {
  it('con una sola página no aparece', () => {
    const { container } = render(
      <Paginacion pagina={1} paginas={1} total="8 equipos" onCambiar={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('en la primera solo deja avanzar, y en la última solo volver', async () => {
    const onCambiar = vi.fn();
    const { rerender } = render(
      <Paginacion pagina={1} paginas={3} total="65 equipos" onCambiar={onCambiar} />,
    );
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(onCambiar).toHaveBeenLastCalledWith(2);

    rerender(<Paginacion pagina={3} paginas={3} total="65 equipos" onCambiar={onCambiar} />);
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(onCambiar).toHaveBeenLastCalledWith(2);
  });
});

describe('BarraFiltros', () => {
  it('el botón dice cuántos filtros hay puestos y si están a la vista', async () => {
    render(
      <BarraFiltros activos={2} buscador={<input aria-label="Buscar" />}>
        <span>los filtros</span>
      </BarraFiltros>,
    );
    const boton = screen.getByRole('button', { name: /Filtros/ });
    expect(boton).toHaveTextContent('2');
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('TablaTarjetas', () => {
  it('sigue siendo una tabla: el nombre de la columna no se lee dos veces', () => {
    render(
      <TablaTarjetas columnas={['Usuario', 'Email', '']}>
        <Fila>
          <CeldaTitulo>Ana</CeldaTitulo>
          <Celda etiqueta="Email">ana@ejemplo.com</Celda>
        </Fila>
      </TablaTarjetas>,
    );
    expect(screen.getByRole('columnheader', { name: 'Email' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Acciones' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'ana@ejemplo.com' })).toBeInTheDocument();
  });
});

describe('CabeceraPagina', () => {
  it('en una ficha, lleva de vuelta al listado y muestra el estado', () => {
    render(
      <MemoryRouter>
        <CabeceraPagina
          titulo="TI-2026-0001"
          volver={{ a: '/inventario', texto: 'Tomas de inventario' }}
          insignia={<span>Abierta</span>}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Tomas de inventario' })).toHaveAttribute(
      'href',
      '/inventario',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'TI-2026-0001' })).toBeInTheDocument();
    expect(screen.getByText('Abierta')).toBeInTheDocument();
  });
});
