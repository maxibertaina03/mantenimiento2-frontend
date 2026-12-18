import type { Rol } from '@/api/permisos';

/**
 * El rol sale de la lista compartida con la pantalla de permisos.
 *
 * Antes esto era `'ADMIN' | 'OPERARIO'` escrito a mano, y por eso el
 * desplegable de Usuarios seguía ofreciendo dos roles cuando ya había cuatro:
 * el servidor rechazaba "OPERARIO" y no se entendía por qué.
 */
export type RolUsuario = Rol;

/**
 * Lo que puede hacer quien mira, ya resuelto por el backend
 * (`common/auth/capacidades.ts`). La pantalla no lo deduce de los permisos: lo
 * muestra. Así la regla de «a quién le aparece lo de cualquiera de
 * mantenimiento» vive en un solo lugar.
 */
export interface Capacidades {
  /** En Hoy ve y toma las tareas de «cualquiera de mantenimiento». */
  tomaTareasDeCualquiera: boolean;
  /** En Hoy ve y toma las órdenes de «cualquiera de mantenimiento». */
  tomaOrdenesDeCualquiera: boolean;
  /** Mueve, toma y completa las tareas de cualquiera; se las da a otro. */
  reparteTareas: boolean;
  /** Elige o cambia a quién le toca una orden de trabajo. */
  reparteOrdenes: boolean;
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  idExterno: string | null;
  rol: RolUsuario;
  /** El sector del que reporta (rol Sector). */
  sectorId?: string | null;
  creadoEn: string;
  actualizadoEn: string;
  /** Solo en `/usuarios/me`. */
  capacidades?: Capacidades;
}
