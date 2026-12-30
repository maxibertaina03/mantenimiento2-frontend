import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { confirmar, pedirTexto } from '@/lib/confirmar';
import { Confirmaciones } from './Confirmaciones';
import { Modal } from './Modal';

const BORRAR = { titulo: '¿Borrar la foto?', aceptar: 'Borrar', peligro: true };

/** Pregunta y anota la respuesta cuando llega. */
async function preguntar<T>(pedir: () => Promise<T>) {
  const respuesta = vi.fn();
  await act(async () => {
    void pedir().then(respuesta);
  });
  return respuesta;
}

describe('confirmar', () => {
  it('devuelve true solo si se acepta', async () => {
    render(<Confirmaciones />);
    const si = await preguntar(() => confirmar(BORRAR));
    await userEvent.click(screen.getByRole('button', { name: 'Borrar' }));
    expect(si).toHaveBeenCalledWith(true);

    const no = await preguntar(() => confirmar(BORRAR));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(no).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('lo que borra arranca en «Cancelar», y Escape cancela', async () => {
    render(<Confirmaciones />);
    const respuesta = await preguntar(() => confirmar(BORRAR));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    expect(respuesta).toHaveBeenCalledWith(false);
  });

  it('el motivo no puede quedar vacío, y Enter lo manda', async () => {
    render(<Confirmaciones />);
    const respuesta = await preguntar(() =>
      pedirTexto({ titulo: '¿Por qué se anula?', etiqueta: 'Motivo', aceptar: 'Anular' }),
    );
    expect(screen.getByRole('button', { name: 'Anular' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo'), '  repetida {Enter}');
    expect(respuesta).toHaveBeenCalledWith('repetida');
  });

  it('REGRESION: desde una ventana, Escape cancela la pregunta y no toca la ventana', async () => {
    const onCerrar = vi.fn();
    render(
      <>
        <Modal titulo="Detalle" abierto onCerrar={onCerrar}>
          <p>Contenido</p>
        </Modal>
        <Confirmaciones />
      </>,
    );
    const respuesta = await preguntar(() => confirmar(BORRAR));
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');

    expect(respuesta).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('Contenido')).toBeInTheDocument();
    expect(onCerrar).not.toHaveBeenCalled();
  });

  it('REGRESION: si la ventana que pregunta se cierra, la pregunta sigue en la página', async () => {
    // «Nueva orden de compra» se cierra y recién después pregunta si se imprime.
    const respuesta = vi.fn();
    function Pagina() {
      const [abierto, setAbierto] = useState(true);
      return (
        <>
          <Confirmaciones />
          <Modal titulo="Nueva orden" abierto={abierto} onCerrar={() => setAbierto(false)}>
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                void confirmar({ titulo: '¿Imprimir?', aceptar: 'Imprimir' }).then(respuesta);
              }}
            >
              Crear
            </button>
          </Modal>
        </>
      );
    }
    render(<Pagina />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(respuesta).toHaveBeenCalledWith(true);
  });

  it('aceptar no envía el formulario de la ventana de abajo', async () => {
    const enviar = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={enviar}>
        <Modal titulo="Adentro de un formulario" abierto onCerrar={vi.fn()}>
          <p>Contenido</p>
        </Modal>
      </form>,
    );
    await preguntar(() => confirmar(BORRAR));
    await userEvent.click(screen.getByRole('button', { name: 'Borrar' }));
    expect(enviar).not.toHaveBeenCalled();
  });
});
