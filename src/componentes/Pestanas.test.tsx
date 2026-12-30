import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Pestanas } from './Pestanas';

type Id = 'detalle' | 'envios';

function Ficha({ sola = false }: { sola?: boolean }) {
  const [elegida, setElegida] = useState<Id>('detalle');
  return (
    <Pestanas<Id>
      etiqueta="Secciones"
      pestanas={[
        { id: 'detalle', titulo: 'Detalle', cuenta: 3 },
        ...(sola ? [] : [{ id: 'envios' as const, titulo: 'Envíos', cuenta: 0 }]),
      ]}
      elegida={elegida}
      onCambio={setElegida}
    >
      <p>Se ve {elegida}</p>
    </Pestanas>
  );
}

describe('Pestanas', () => {
  it('cambia de sección al tocar, y muestra la cuenta solo si hay algo', async () => {
    render(<Ficha />);
    expect(screen.getByRole('tab', { name: 'Detalle 3' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Envíos' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Se ve envios');
  });

  it('se recorren con las flechas del teclado', async () => {
    render(<Ficha />);
    screen.getByRole('tab', { name: 'Detalle 3' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Envíos' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Se ve envios');
  });

  it('con una sola no hay nada que elegir: queda solo el contenido', () => {
    render(<Ficha sola />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Se ve detalle')).toBeInTheDocument();
  });
});
