import { useCallback, useEffect, useState } from 'react';

/** Lo que se está escribiendo en un buscador con lista, y si está abierto. */
export interface Buscador {
  texto: string;
  /** Lo que se le pide a la API: el texto, recién cuando se deja de escribir. */
  busq: string;
  abierto: boolean;
  escribir: (texto: string) => void;
  abrir: () => void;
  cerrar: () => void;
}

export function useBuscador(): Buscador {
  const [texto, setTexto] = useState('');
  const [busq, setBusq] = useState('');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBusq(texto), 250);
    return () => clearTimeout(t);
  }, [texto]);

  const abrir = useCallback(() => {
    setAbierto(true);
    setTexto('');
  }, []);
  const cerrar = useCallback(() => {
    setAbierto(false);
    setTexto('');
  }, []);
  const escribir = useCallback((nuevo: string) => {
    setTexto(nuevo);
    setAbierto(true);
  }, []);

  return { texto, busq, abierto, escribir, abrir, cerrar };
}
