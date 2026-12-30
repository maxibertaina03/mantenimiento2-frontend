import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { BotonArchivo } from './BotonArchivo';

it('avisa cada vez que se elige, también si es el mismo archivo', async () => {
  const elegir = vi.fn();
  render(
    <BotonArchivo accept=".pdf" onElegir={elegir}>
      Subir
    </BotonArchivo>,
  );
  const entrada = document.querySelector<HTMLInputElement>('input[type=file]')!;
  const archivo = new File(['x'], 'factura.pdf', { type: 'application/pdf' });
  await userEvent.upload(entrada, archivo);
  await userEvent.upload(entrada, archivo);
  expect(elegir).toHaveBeenCalledTimes(2);
  expect(elegir).toHaveBeenLastCalledWith(archivo);
});
