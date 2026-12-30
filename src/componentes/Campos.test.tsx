import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Campo, Casilla, CuerpoVentana } from './Campos';
import { Button } from './ui/button';
import { Input } from './ui/input';

describe('Campo', () => {
  it('ata la etiqueta y la ayuda al control', () => {
    render(
      <Campo etiqueta="Motivo" ayuda="Por qué cambia de manos">
        {(p) => <Input {...p} />}
      </Campo>,
    );
    expect(screen.getByLabelText('Motivo')).toHaveAccessibleDescription('Por qué cambia de manos');
    expect(screen.getByLabelText('Motivo')).not.toHaveAttribute('aria-invalid');
  });

  it('con un error lo muestra en lugar de la ayuda y marca el control', () => {
    render(
      <Campo etiqueta="Repetila" ayuda="Igual que arriba" error="No son iguales.">
        {(p) => <Input {...p} />}
      </Campo>,
    );
    const control = screen.getByLabelText('Repetila');
    expect(control).toBeInvalid();
    expect(control).toHaveAccessibleDescription('No son iguales.');
    expect(screen.queryByText('Igual que arriba')).not.toBeInTheDocument();
  });
});

describe('Casilla', () => {
  it('se marca tocando el texto y con la barra espaciadora, una sola vez cada una', async () => {
    const onCambio = vi.fn();
    render(<Casilla etiqueta="Ver desactivadas" marcada={false} onCambio={onCambio} />);

    await userEvent.click(screen.getByText('Ver desactivadas'));
    expect(onCambio.mock.calls).toEqual([[true]]);

    screen.getByRole('checkbox', { name: 'Ver desactivadas' }).focus();
    await userEvent.keyboard(' ');
    expect(onCambio).toHaveBeenCalledTimes(2);
  });

  it('deshabilitada no cambia', async () => {
    const onCambio = vi.fn();
    render(<Casilla etiqueta="Fija" marcada disabled onCambio={onCambio} />);
    await userEvent.click(screen.getByText('Fija'));
    expect(screen.getByLabelText('Fija')).toBeDisabled();
    expect(onCambio).not.toHaveBeenCalled();
  });

  it('no envía el formulario en el que está', async () => {
    const onEnviar = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <CuerpoVentana onEnviar={onEnviar}>
        <Casilla etiqueta="Una" marcada={false} onCambio={() => {}} />
        <Button>Cancelar</Button>
        <Button type="submit">Guardar</Button>
      </CuerpoVentana>,
    );
    await userEvent.click(screen.getByText('Una'));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onEnviar).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onEnviar).toHaveBeenCalledTimes(1);
  });
});
