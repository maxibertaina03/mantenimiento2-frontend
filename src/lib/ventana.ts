import { createContext, useContext } from 'react';

/**
 * Le avisa a la ventana que se cargó algo, para que pregunte antes de cerrarse.
 * Lo que se escribe lo nota sola; lo que se elige tocando una lista, no.
 */
export const AvisarCarga = createContext<() => void>(() => {});

export const useAvisarCarga = () => useContext(AvisarCarga);
