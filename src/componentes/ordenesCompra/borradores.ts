import type { Material } from '@/tipos/material';
import type { ClasificacionEquipo } from '@/tipos/ordenCompra';

/** El renglón de material que se está armando. */
export interface MaterialBorrador {
  material: Material | null;
  /** Id del recién creado: remonta el combo para que quede seleccionado. */
  nuevoId: string | null;
  cantidad: number | undefined;
  precio: number | undefined;
}

export const MATERIAL_VACIO: MaterialBorrador = {
  material: null,
  nuevoId: null,
  cantidad: undefined,
  precio: undefined,
};

/** El renglón de equipo o herramienta que se está armando. */
export interface EquipoBorrador {
  texto: string;
  clase: ClasificacionEquipo;
  /** Solo para informática. */
  tipoItId: string;
  cantidad: number | undefined;
  precio: number | undefined;
}

export const EQUIPO_VACIO: EquipoBorrador = {
  texto: '',
  clase: 'HERRAMIENTA',
  tipoItId: '',
  cantidad: undefined,
  precio: undefined,
};
