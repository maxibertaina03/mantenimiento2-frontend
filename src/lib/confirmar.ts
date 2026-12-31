/**
 * Las preguntas de «¿Seguro?», en lugar del `confirm()` y el `prompt()` del
 * navegador, que se ven distinto en cada equipo y no explican nada.
 *
 *   if (!(await confirmar({ titulo: '¿Borrar la foto?', aceptar: 'Borrar' }))) return;
 *
 * Las dibuja `<Confirmaciones />`: hay una en el Layout y una en cada `Modal`.
 * La muestra siempre la de más arriba, así queda sobre la ventana que
 * pregunta. Si esa ventana se cierra, la pregunta pasa a la de abajo: «Nueva
 * orden de compra» se cierra y recién después pregunta si se imprime.
 */
export interface Pregunta {
  /** La pregunta, corta: «¿Eliminar la marca "Weg"?». */
  titulo: string;
  /** Qué pasa si se acepta, cuando no es obvio. */
  detalle?: string;
  /** Lo que dice el botón: el verbo, no «Aceptar». */
  aceptar: string;
  cancelar?: string;
  /** Borra o anula algo: el botón va en rojo y el foco, en «Cancelar». */
  peligro?: boolean;
}

export interface PreguntaConTexto extends Pregunta {
  /** Nombre del campo a completar: «Motivo». */
  etiqueta: string;
}

export interface Pendiente {
  pregunta: Pregunta | PreguntaConTexto;
  /** `null` es cancelar; con texto, lo que se escribió; sin texto, ''. */
  responder: (respuesta: string | null) => void;
}

let pendiente: Pendiente | null = null;
let anfitriones: readonly symbol[] = [];
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

function preguntar(pregunta: Pregunta | PreguntaConTexto): Promise<string | null> {
  pendiente?.responder(null);
  return new Promise((resolver) => {
    const esta: Pendiente = {
      pregunta,
      responder: (respuesta) => {
        if (pendiente === esta) {
          pendiente = null;
          avisar();
        }
        resolver(respuesta);
      },
    };
    pendiente = esta;
    avisar();
  });
}

/** `true` si aceptó. */
export async function confirmar(pregunta: Pregunta): Promise<boolean> {
  return (await preguntar(pregunta)) !== null;
}

/** Lo que escribió, o `null` si canceló. Nunca devuelve un texto vacío. */
export async function pedirTexto(pregunta: PreguntaConTexto): Promise<string | null> {
  return (await preguntar(pregunta)) || null;
}

/** Para `<Confirmaciones />`. */
export const preguntas = {
  suscribir(f: () => void) {
    oyentes.add(f);
    return () => {
      oyentes.delete(f);
    };
  },
  anotar(id: symbol) {
    anfitriones = [...anfitriones, id];
    avisar();
    return () => {
      anfitriones = anfitriones.filter((a) => a !== id);
      // Sin nadie que la muestre, la pregunta no se puede contestar.
      if (anfitriones.length === 0) pendiente?.responder(null);
      avisar();
    };
  },
  /** La pregunta, si le toca mostrarla a este anfitrión. */
  para: (id: symbol) => (anfitriones[anfitriones.length - 1] === id ? pendiente : null),
};
