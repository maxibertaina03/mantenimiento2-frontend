import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import type { RespuestaPaginada } from '@/tipos/comunes';
import type { Capacidades, RolUsuario, Usuario } from '@/tipos/usuario';

/** Usuario autenticado actual (o null si no hay sesión). Sirve para saber qué puede editar. */
export function useUsuarioActual() {
  return useQuery({
    queryKey: ['usuario-actual'],
    queryFn: () => apiRequest<Usuario | null>('/usuarios/me'),
    staleTime: 5 * 60_000,
  });
}

/** Sin capacidades: lo que vale mientras carga, o si no hay sesión. */
export const SIN_CAPACIDADES: Capacidades = {
  tomaTareasDeCualquiera: false,
  tomaOrdenesDeCualquiera: false,
  reparteTareas: false,
  reparteOrdenes: false,
};

/**
 * Qué puede hacer quien mira, como lo decidió el backend.
 *
 * Mientras carga, nada: mismo criterio que `usePuede`, es preferible que un
 * botón aparezca un instante después a que aparezca y desaparezca. Igual que
 * con los permisos, esconder algo acá nunca es lo único que impide hacerlo:
 * el servidor aplica la misma regla.
 */
export function useCapacidades(): Capacidades {
  const { data } = useUsuarioActual();
  return data?.capacidades ?? SIN_CAPACIDADES;
}

/** Padrón de usuarios: se usa para asignar equipos IT. */
export function useUsuarios(pagina = 1, limite = 100, habilitado = true) {
  return useQuery({
    queryKey: ['usuarios', 'lista', pagina, limite],
    queryFn: () =>
      apiRequest<RespuestaPaginada<Usuario>>('/usuarios', { query: { pagina, limite } }),
    staleTime: 5 * 60_000,
    enabled: habilitado,
    // Listar el padron pide permiso de administrar usuarios. El calendario lo
    // usa solo para repartir colores, asi que si el servidor dice que no, no
    // se reintenta: se cae al color por id y la pantalla anda igual.
    retry: false,
  });
}

/** Cambia el rol (u otros datos) de un usuario. Solo para administradores. */
export function useActualizarUsuario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...datos
    }: {
      id: string;
      rol?: RolUsuario;
      nombre?: string;
      sectorId?: string | null;
    }) =>
      apiRequest<Usuario>(`/usuarios/${id}`, { method: 'PATCH', body: datos }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['usuarios'] });
      // El propio rol puede haber cambiado: refrescar quién soy.
      qc.invalidateQueries({ queryKey: ['usuario-actual'] });
    },
  });
}
