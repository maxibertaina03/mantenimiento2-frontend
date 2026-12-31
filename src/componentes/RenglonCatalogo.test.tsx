import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RenglonCatalogo } from './RenglonCatalogo';

describe('RenglonCatalogo', () => {
  it('lo que está en uso se desactiva, pero no ofrece borrarlo', async () => {
    const alternar = vi.fn();
    render(
      <RenglonCatalogo nombre="Siemens" uso="3 equipo(s)" activo onAlternar={alternar}>
        Siemens
      </RenglonCatalogo>,
    );
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar' }));
    expect(alternar).toHaveBeenCalledOnce();
  });

  it('lo desactivado lo dice, se puede activar, y sin uso se borra', async () => {
    const borrar = vi.fn();
    render(
      <RenglonCatalogo
        nombre="Siemens"
        uso="sin uso"
        activo={false}
        onAlternar={() => {}}
        onEliminar={borrar}
      >
        Siemens
      </RenglonCatalogo>,
    );
    expect(screen.getByText(/desactivado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activar' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(borrar).toHaveBeenCalledOnce();
  });
});
