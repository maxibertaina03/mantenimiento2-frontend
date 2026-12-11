import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { clavesMateriales } from './materiales';
import type { RespuestaPaginada } from '@/tipos/comunes';
import type {
  ActualizarOrdenInput,
  CrearOrdenInput,
  EstadoOrdenCompra,
  OrdenCompra,
  RecibirOrdenInput,
} from '@/tipos/ordenCompra';

/** Los filtros del listado, además del buscador y el estado. */
export interface FiltrosOrdenes {
  proveedorId?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  /** `completos`: todos los renglones con precio; `faltan`: al menos uno sin. */
  precios?: 'completos' | 'faltan';
  factura?: 'con' | 'sin';
  /** Esperan mercadería y ya deberían haber llegado. */
  atrasadas?: boolean;
  /** Tuvieron una devolución o se cerraron con faltante. */
  conProblemas?: boolean;
}

export const clavesOrdenes = {
  base: ['ordenes-compra'] as const,
  lista: (
    pagina: number,
    limite: number,
    buscar: string,
    estado: string,
    filtros: FiltrosOrdenes = {},
  ) => ['ordenes-compra', 'lista', pagina, limite, buscar, estado, filtros] as const,
  detalle: (id: string) => ['ordenes-compra', 'detalle', id] as const,
};

export function useOrdenes(
  pagina = 1,
  limite = 20,
  buscar = '',
  estado: EstadoOrdenCompra | '' = '',
  filtros: FiltrosOrdenes = {},
) {
  return useQuery({
    queryKey: clavesOrdenes.lista(pagina, limite, buscar, estado, filtros),
    queryFn: () =>
      apiRequest<RespuestaPaginada<OrdenCompra>>('/ordenes-compra', {
        query: {
          pagina,
          limite,
          buscar: buscar || undefined,
          estado: estado || undefined,
          proveedorId: filtros.proveedorId,
          fechaDesde: filtros.fechaDesde,
          fechaHasta: filtros.fechaHasta,
          precios: filtros.precios,
          factura: filtros.factura,
          atrasadas: filtros.atrasadas ? 'true' : undefined,
          conProblemas: filtros.conProblemas ? 'true' : undefined,
        },
      }),
  });
}

export function useOrden(id: string) {
  return useQuery({
    queryKey: clavesOrdenes.detalle(id),
    queryFn: () => apiRequest<OrdenCompra>(`/ordenes-compra/${id}`),
    enabled: !!id,
  });
}

export function useCrearOrden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CrearOrdenInput) =>
      apiRequest<OrdenCompra>('/ordenes-compra', { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export function useActualizarOrden(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ActualizarOrdenInput) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/**
 * Emite una orden recibiendo el id al momento de llamarla.
 * Hace falta en el alta: ahí el id recién existe después de crear la orden.
 */
export function useEmitirOrdenPorId() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/emitir`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export function useEmitirOrden(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<OrdenCompra>(`/ordenes-compra/${id}/emitir`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export function useRecibirOrden(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RecibirOrdenInput) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/recibir`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: clavesOrdenes.base });
      // La recepción genera movimientos y cambia el stock: hay que refrescar
      // materiales y movimientos, no solo las órdenes.
      qc.invalidateQueries({ queryKey: clavesMateriales.base });
      qc.invalidateQueries({ queryKey: ['movimientos'] });
    },
  });
}

/**
 * Carga o corrige precios en una orden ya emitida o recibida. Solo precios:
 * cantidades y materiales de una orden que salió no se tocan.
 */
export function useCorregirPrecios(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (precios: { renglonId: string; precioUnitario: number }[]) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/precios`, {
        method: 'PATCH',
        body: { precios },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export function useAnularOrden(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<OrdenCompra>(`/ordenes-compra/${id}/anular`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export function useEliminarOrden() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/ordenes-compra/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export interface ResultadoEnvio {
  /** En qué estado quedó la orden: al mandarla, un BORRADOR pasa a EMITIDA. */
  estado: EstadoOrdenCompra;
  para: string[];
  copia: string[];
  responderA: string | null;
}

/**
 * Envía la orden por correo desde el servidor, con el PDF adjunto.
 *
 * Solo viaja el PDF: los destinatarios y el texto los arma el backend con los
 * datos de la orden. Si el servidor no tiene el correo configurado responde
 * 503 y la pantalla ofrece el envío manual.
 */
export function useEnviarOrdenPorCorreo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pdfBase64 }: { id: string; pdfBase64: string }) =>
      apiRequest<ResultadoEnvio>(`/ordenes-compra/${id}/enviar-correo`, {
        method: 'POST',
        body: { pdfBase64 },
      }),
    // Mandarla la emite: la lista y la ficha tienen que reflejar el estado
    // nuevo, o queda mostrando un BORRADOR que ya no se puede editar.
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/** Casilla y WhatsApp de administración, y si el correo automático está andando. */
export interface ConfiguracionEnvio {
  /** null cuando no hay copia interna configurada: la orden va solo al proveedor. */
  mailAdministracion: string | null;
  whatsappAdministracion: string | null;
  correoConfigurado: boolean;
}

/** A quién se puede poner como el que pidió la compra. */
export function useSolicitantes(habilitado = true) {
  return useQuery({
    queryKey: ['ordenes-compra', 'solicitantes'] as const,
    queryFn: () => apiRequest<{ id: string; nombre: string }[]>('/ordenes-compra/solicitantes'),
    staleTime: 5 * 60_000,
    enabled: habilitado,
  });
}

export function useConfiguracionEnvio() {
  return useQuery({
    queryKey: ['ordenes-compra', 'configuracion-envio'] as const,
    queryFn: () => apiRequest<ConfiguracionEnvio>('/ordenes-compra/configuracion-envio'),
    staleTime: 5 * 60_000,
  });
}

/**
 * El proveedor no va a entregar el resto: la orden se cierra con lo que llegó.
 */
export function useCerrarConFaltante(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (motivo: string) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/cerrar-con-faltante`, {
        method: 'POST',
        body: { motivo },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/** Le reclama al proveedor, por correo y desde el servidor, lo que falta entregar. */
export function useReclamarPorCorreo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ResultadoEnvio>(`/ordenes-compra/${id}/reclamar-correo`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/** Deja constancia del reclamo por WhatsApp (el chat lo abre la persona). */
export function useRegistrarReclamoWhatsapp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, numero }: { id: string; numero: string }) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/reclamar-whatsapp`, {
        method: 'POST',
        body: { numero },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/** Por dónde y cuándo salió una orden. */
export interface EnvioDeOrden {
  id: string;
  via: 'CORREO' | 'WHATSAPP';
  /** Un reclamo de lo que falta, y no el envío de la orden. */
  esReclamo?: boolean;
  destinatarios: string;
  /** false en WhatsApp: el sistema abre el chat, pero quien manda es la persona. */
  automatico: boolean;
  enviadoEn: string;
  usuarioNombre: string | null;
}

export function useEnviosDeOrden(id: string, habilitado = true) {
  return useQuery({
    queryKey: ['ordenes-compra', 'envios', id] as const,
    queryFn: () => apiRequest<EnvioDeOrden[]>(`/ordenes-compra/${id}/envios`),
    enabled: habilitado && !!id,
  });
}

/**
 * Deja constancia de que la orden se mandó por WhatsApp.
 *
 * WhatsApp no sale solo: el sistema abre el chat con el texto escrito y la
 * persona toca enviar y adjunta el PDF. Se registra al abrir el chat, que es lo
 * último que el sistema llega a ver.
 */
export function useRegistrarEnvioWhatsapp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, numero }: { id: string; numero: string }) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/registrar-whatsapp`, {
        method: 'POST',
        body: { numero },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

/** Lo que el servidor propone para un renglón a partir de la factura. */
export interface SugerenciaFactura {
  renglonId: string;
  itemIndice: number | null;
  puntaje: number;
  seguridad: 'ALTA' | 'MEDIA' | 'BAJA' | null;
  /** Ya se había confirmado antes con este proveedor. */
  porEquivalencia: boolean;
  precioNeto: number | null;
}

export interface ItemFacturaParaSugerir {
  indice: number;
  codigo: string | null;
  descripcion: string;
  cantidad: number | null;
  precioUnitario: number | null;
}

/** Proponer qué ítem de la factura es cada renglón. No guarda nada. */
export function useSugerirDesdeFactura(id: string) {
  return useMutation({
    mutationFn: (datos: {
      items: ItemFacturaParaSugerir[];
      letra: 'A' | 'B' | 'C' | null;
      alicuota: number;
    }) =>
      apiRequest<SugerenciaFactura[]>(`/ordenes-compra/${id}/factura/sugerencias`, {
        method: 'POST',
        body: datos,
      }),
  });
}

/** Cargar los precios confirmados y que aprenda cómo llama el proveedor a cada material. */
export function useConfirmarPreciosFactura(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (datos: {
      precios: { renglonId: string; precioUnitario: number }[];
      equivalencias: {
        materialId: string;
        codigoProveedor: string | null;
        descripcionProveedor: string;
      }[];
    }) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/factura/confirmar`, {
        method: 'POST',
        body: datos,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: clavesOrdenes.base }),
  });
}

export interface DatosDevolucion {
  fecha?: string;
  notaCredito?: string;
  motivo?: string;
  renglones: {
    renglonId: string;
    cantidad: number;
    precioUnitario: number | null;
    moverStock: boolean;
  }[];
}

/**
 * Devolverle al proveedor mercadería que ya llegó. Mueve stock (salidas por
 * devolución), así que se invalidan también los materiales y su historial.
 */
export function useDevolverOrden(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDevolucion) =>
      apiRequest<OrdenCompra>(`/ordenes-compra/${id}/devoluciones`, {
        method: 'POST',
        body: datos,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: clavesOrdenes.base });
      void qc.invalidateQueries({ queryKey: clavesMateriales.base });
      void qc.invalidateQueries({ queryKey: ['movimientos'] });
    },
  });
}
