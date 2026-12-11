import { describe, expect, it } from 'vitest';
import { quienesRecibieron } from './ordenCompra';
import type { RecepcionOrden } from './ordenCompra';

const entrega = (recibidaPorNombre: string | null) =>
  ({ recibidaPorNombre }) as RecepcionOrden;

describe('quienesRecibieron', () => {
  it('junta a quienes recibieron cada entrega, sin repetir', () => {
    expect(
      quienesRecibieron({
        recibidaPorNombre: 'Leandro',
        recepciones: [entrega('Facundo'), entrega(null), entrega('Leandro'), entrega('Facundo')],
      }),
    ).toEqual(['Facundo', 'Leandro']);
  });

  it('sin entregas cargadas, usa el de la orden', () => {
    expect(quienesRecibieron({ recibidaPorNombre: 'Leandro', recepciones: [] })).toEqual([
      'Leandro',
    ]);
    expect(quienesRecibieron({ recibidaPorNombre: null, recepciones: [] })).toEqual([]);
  });
});
