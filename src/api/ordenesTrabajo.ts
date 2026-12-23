import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { clavesEquipos } from './equipos';
import { clavesMateriales } from './materiales';
import type { RespuestaPaginada } from '@/tipos/comunes';
import type {
  UsuarioAsignable,
  CerrarOrdenTrabajoInput,
  CrearOrdenTrabajoInput,
  EnvioDeTrabajo,
  EquipoItParaElegir,
  FiltrosOrdenesTrabajo,
  OrdenTrabajo,
  OrdenTrabajoConResumen,
} from '@/tipos/ordenTrabajo';

export const clavesTrabajos = {
  base: ['ordenes-trabajo'] as const,
  lista: (pagina: number, limite: number, filtros: FiltrosOrdenesTrabajo) =>
    ['ordenes-trabajo', 'lista', pagina, limite, filtros] as const,
  detalle: (id: string) => ['ordenes-trabajo', 'detalle', id] as const,
};

/**
 * Cargar o quitar un material mueve el stock de verdad, así que después de cada
 * una hay que invalidar también los materiales y su historial. Si no, el pañol
 * se sigue mostrando como estaba y alguien compra algo que ya tiene.
 */
function invalidarTodo(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: clavesTrabajos.base });
  void qc.invalidateQueries({ queryKey: clavesMateriales.base });
  // El tablero del calendario muestra las órdenes abiertas y las cerradas, y
  // las solicitudes que se resuelven al cerrar su orden.
  void qc.invalidateQueries({ queryKey: ['calendario', 'tablero'] });
  void qc.invalidateQueries({ queryKey: ['solicitudes'] });
  // Mandar una máquina a un taller de afuera, o traerla, le cambia el estado.
  void qc.invalidateQueries({ queryKey: clavesEquipos.base });
}

/**
 * `habilitado` existe porque un hook no se puede llamar condicionalmente: sin
 * esto, una pantalla que no tiene permiso para ver trabajos igual saldría a
 * pedirlos y se comería un 403 que se muestra como un error rojo.
 */
export function useOrdenesTrabajo(
  pagina = 1,
  limite = 20,
  filtros: FiltrosOrdenesTrabajo = {},
  habilitado = true,
) {
  return useQuery({
    enabled: habilitado,
    queryKey: clavesTrabajos.lista(pagina, limite, filtros),
    queryFn: () =>
      apiRequest<RespuestaPaginada<OrdenTrabajo>>('/ordenes-trabajo', {
        query: {
          pagina,
          limite,
          buscar: filtros.buscar || undefined,
          estado: filtros.estado || undefined,
          tipo: filtros.tipo || undefined,
          equipoId: filtros.equipoId || undefined,
          incluirComponentes: filtros.incluirComponentes ? 'true' : undefined,
          equipoItId: filtros.equipoItId || undefined,
          sobre: filtros.sobre || undefined,
          ubicacionId: filtros.ubicacionId || undefined,
          deSusMaquinas: filtros.ubicacionId && filtros.deSusMaquinas ? 'true' : undefined,
          asignadoAId: filtros.asignadoAId || undefined,
          sinAsignar: filtros.sinAsignar ? 'true' : undefined,
          ejecutor: filtros.ejecutor || undefined,
          fechaDesde: filtros.fechaDesde || undefined,
          fechaHasta: filtros.fechaHasta || undefined,
          demoradas: filtros.demoradas ? 'true' : undefined,
          conParada: filtros.conParada ? 'true' : undefined,
        },
      }),
  });
}

/**
 * Quiénes pueden hacerse cargo de una orden.
 *
 * Sale del módulo de trabajos y no del padón de usuarios porque mantenimiento
 * no tiene permiso para listar usuarios, y sin embargo tiene que poder elegir a
 * quién le pasa un trabajo.
 */
export function useAsignables(habilitado = true) {
  return useQuery({
    enabled: habilitado,
    queryKey: ['ordenes-trabajo', 'asignables'],
    queryFn: () => apiRequest<UsuarioAsignable[]>('/ordenes-trabajo/asignables'),
    staleTime: 5 * 60_000,
  });
}

/**
 * Los equipos de informática para elegir sobre cuál es una orden.
 *
 * Es otro endpoint que el del inventario a propósito: mantenimiento no ve las
 * fichas de informática, pero tiene que poder decir qué PC arregla. Trae lo
 * justo para reconocerla.
 */
export function useEquiposItParaTrabajo(busq: string, habilitado = true) {
  return useQuery({
    enabled: habilitado,
    queryKey: ['ordenes-trabajo', 'equipos-it', busq],
    queryFn: () =>
      apiRequest<EquipoItParaElegir[]>('/ordenes-trabajo/equipos-it', {
        query: { busq: busq || undefined },
      }),
    staleTime: 60_000,
  });
}

/**
 * Las órdenes abiertas de la pantalla Hoy: las mías y, si soy operario, las
 * que son para cualquiera de mantenimiento.
 */
export function useOrdenesDeHoy(habilitado = true) {
  return useQuery({
    enabled: habilitado,
    queryKey: ['ordenes-trabajo', 'de-hoy'],
    queryFn: () => apiRequest<OrdenTrabajo[]>('/ordenes-trabajo/de-hoy'),
    // Como el resto de Hoy: si otro la toma, que se note sin recargar.
    refetchInterval: 60_000,
  });
}

/** Tomar una orden que es para cualquiera de mantenimiento: queda a mi nombre. */
export function useTomarOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}/tomar`, { method: 'POST' }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useReasignarOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    /** `asignadoAId: null` la deja para cualquiera de mantenimiento. */
    mutationFn: ({ id, asignadoAId }: { id: string; asignadoAId: string | null }) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}/reasignar`, {
        method: 'POST',
        body: { asignadoAId },
      }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useOrdenTrabajo(id: string) {
  return useQuery({
    queryKey: clavesTrabajos.detalle(id),
    queryFn: () => apiRequest<OrdenTrabajoConResumen>(`/ordenes-trabajo/${id}`),
    enabled: !!id,
  });
}

export function useCrearOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CrearOrdenTrabajoInput) =>
      apiRequest<OrdenTrabajo>('/ordenes-trabajo', { method: 'POST', body: input }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useEditarOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...cambios }: { id: string } & Partial<CrearOrdenTrabajoInput>) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}`, { method: 'PATCH', body: cambios }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useUsarMaterial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ordenId,
      ...datos
    }: {
      ordenId: string;
      materialId: string;
      cantidad: number;
      notas?: string | null;
    }) =>
      apiRequest(`/ordenes-trabajo/${ordenId}/materiales`, { method: 'POST', body: datos }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useQuitarMaterialUsado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (materialUsadoId: string) =>
      apiRequest(`/ordenes-trabajo/materiales/${materialUsadoId}`, { method: 'DELETE' }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useCerrarOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...cierre }: { id: string } & CerrarOrdenTrabajoInput) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}/cerrar`, {
        method: 'POST',
        body: cierre,
      }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useReabrirOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}/reabrir`, { method: 'POST' }),
    onSuccess: () => invalidarTodo(qc),
  });
}

/**
 * Borra la orden del sistema. Solo anda sobre una anulada que nunca movió
 * stock; el backend rechaza el resto, que es donde vive esa regla.
 */
export function useEliminarOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/ordenes-trabajo/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidarTodo(qc),
  });
}

export function useAnularOrdenTrabajo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: string }) =>
      apiRequest<OrdenTrabajo>(`/ordenes-trabajo/${id}/anular`, {
        method: 'POST',
        body: { motivo },
      }),
    onSuccess: () => invalidarTodo(qc),
  });
}

// ─────────────────── Mandarle la orden al taller ───────────────────

export function useEnviosDeTrabajo(id: string, habilitado = true) {
  return useQuery({
    enabled: habilitado,
    queryKey: [...clavesTrabajos.detalle(id), 'envios'] as const,
    queryFn: () => apiRequest<EnvioDeTrabajo[]>(`/ordenes-trabajo/${id}/envios`),
  });
}

/** El correo lo arma y lo manda el servidor; acá va solo el PDF. */
export function useEnviarTrabajoPorCorreo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pdfBase64 }: { id: string; pdfBase64: string }) =>
      apiRequest<{ para: string[]; responderA: string | null }>(
        `/ordenes-trabajo/${id}/enviar-correo`,
        { method: 'POST', body: { pdfBase64 } },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesTrabajos.base }),
  });
}

/** El chat lo abre la pantalla; esto deja la constancia. */
export function useRegistrarTrabajoWhatsapp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, numero }: { id: string; numero: string }) =>
      apiRequest<EnvioDeTrabajo>(`/ordenes-trabajo/${id}/registrar-whatsapp`, {
        method: 'POST',
        body: { numero },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesTrabajos.base }),
  });
}
