import type { Capacidades } from "@/tipos/usuario";

/**
 * Las capacidades que el backend le daría a quien tiene estos permisos.
 *
 * Es una copia de `common/auth/capacidades.ts` del backend y existe SOLO para
 * los tests: el mock de `/usuarios/me` tiene que contestar lo mismo que el
 * servidor para los permisos que arma cada test. La aplicación nunca deduce
 * una capacidad: la lee de `/usuarios/me`.
 */
export function capacidadesSegun(permisos: readonly string[]): Capacidades {
  const tiene = new Set(permisos);
  return {
    tomaTareasDeCualquiera: tiene.has("tareas.editar"),
    tomaOrdenesDeCualquiera: tiene.has("trabajos.editar"),
    reparteTareas: tiene.has("tareas.asignar"),
    reparteOrdenes: tiene.has("trabajos.asignar"),
  };
}
