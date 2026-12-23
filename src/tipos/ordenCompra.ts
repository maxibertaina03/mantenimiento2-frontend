export type EstadoOrdenCompra =
  | 'BORRADOR'
  | 'EMITIDA'
  | 'RECIBIDA_PARCIAL'
  | 'RECIBIDA'
  | 'ANULADA';

/**
 * Etiquetas del ciclo de la orden, en el lenguaje del depósito:
 *   Orden creada        -> se está armando, todavía se puede editar
 *   Pendiente de recibo -> ya se imprimió y se le mandó al proveedor
 *   Finalizada          -> llegó la mercadería y se sumó al stock
 *
 * Los nombres internos (BORRADOR/EMITIDA/RECIBIDA) se mantienen en la base
 * para no migrar datos; solo cambia lo que ve el usuario.
 */
export const ETIQUETA_ESTADO_ORDEN: Record<EstadoOrdenCompra, string> = {
  BORRADOR: 'Orden creada',
  EMITIDA: 'Pendiente de recibo',
  RECIBIDA_PARCIAL: 'Recibida en parte',
  RECIBIDA: 'Finalizada',
  ANULADA: 'Anulada',
};

/**
 * Una maquina de planta, una herramienta que merece ficha propia, o un equipo
 * de informática (PC, impresora…), que al llegar se da de alta en Informática.
 */
export const CLASIFICACIONES_EQUIPO = ['EQUIPO', 'HERRAMIENTA', 'INFORMATICA'] as const;
export type ClasificacionEquipo = (typeof CLASIFICACIONES_EQUIPO)[number];

export const ETIQUETA_CLASIFICACION: Record<ClasificacionEquipo, string> = {
  EQUIPO: 'Equipo',
  HERRAMIENTA: 'Herramienta',
  INFORMATICA: 'Equipo de informática',
};

/** En plural, para las pestanias y los titulos de listas. */
export const ETIQUETA_CLASIFICACION_PLURAL: Record<ClasificacionEquipo, string> = {
  EQUIPO: 'Equipos',
  HERRAMIENTA: 'Herramientas',
  INFORMATICA: 'Informática',
};

export interface RenglonOrden {
  id: string;
  /** Nulo cuando el renglon es de un equipo y no de un material del paniol. */
  materialId: string | null;
  materialNombre: string | null;
  unidad: string | null;
  cantidad: number;
  precioUnitario: number | null;
  subtotal: number | null;
  notas: string | null;
  movimientoId: string | null;

  /** Que equipo se compra, cuando el renglon no es de material. */
  descripcionEquipo: string | null;
  clasificacion: ClasificacionEquipo | null;
  /** El tipo de informática (PC, impresora…), si el renglón es INFORMATICA. */
  equipoItTipoNombre?: string | null;
  /** Las fichas de informática que se dieron de alta al recibirlo. */
  equiposItGenerados?: { id: string; nombre: string }[];
  /** Lo que ya llegó, sumando las entregas. */
  cantidadRecibida: number;
  /** Lo que falta entregar. */
  pendiente: number;
  /** Lo que se le devolvió al proveedor. */
  cantidadDevuelta: number;
}

/** Una entrega del proveedor: lo que llegó en un remito. */
export interface RecepcionOrden {
  id: string;
  fecha: string;
  remito: string | null;
  factura: string | null;
  notas: string | null;
  recibidaPorNombre: string | null;
  renglones: { renglonId: string; cantidad: number }[];
}

/** Mercadería devuelta al proveedor, con su nota de crédito. */
export interface DevolucionOrden {
  id: string;
  fecha: string;
  notaCredito: string | null;
  motivo: string | null;
  registradaPorNombre: string | null;
  renglones: {
    renglonId: string;
    cantidad: number;
    precioUnitario: number | null;
    salioDelPanol: boolean;
  }[];
  /** Lo que acredita, sin IVA. Null si a algún renglón le falta el precio. */
  monto: number | null;
}

export type EstadoDevolucion = 'SIN_DEVOLUCION' | 'PARCIAL' | 'TOTAL';

/**
 * Qué se compra en un renglón: el material del pañol, o el equipo.
 *
 * Un renglón de equipo no tiene material, y mostrar solo `materialNombre`
 * lo dejaba en blanco en la pantalla, el PDF y el mensaje al proveedor.
 */
export function nombreDelRenglon(r: Pick<RenglonOrden, 'materialNombre' | 'descripcionEquipo'>) {
  return r.materialNombre ?? r.descripcionEquipo ?? null;
}

export interface OrdenCompra {
  id: string;
  numero: string;
  estado: EstadoOrdenCompra;
  proveedorId: string;
  proveedorNombre: string | null;
  proveedorCuit: string | null;
  /** Para ofrecer el envío por correo. */
  proveedorEmail: string | null;
  /** Para ofrecer el envío por WhatsApp. */
  proveedorTelefono: string | null;
  fecha: string;
  observaciones: string | null;
  /** Para qué se compra. Interno: no sale en la orden impresa. Null en las de antes. */
  motivo?: string | null;
  /** Quién pidió la compra. En las de antes, quien la cargó. */
  pedidaPorId?: string | null;
  pedidaPorNombre?: string | null;
  /** Quién la cargó en el sistema. */
  creadoPorNombre: string | null;
  emitidaEn: string | null;
  recibidaEn: string | null;
  recibidaPorNombre: string | null;
  /** Comprobante con el que llegó la mercadería. */
  remito: string | null;
  factura: string | null;
  renglones: RenglonOrden[];
  total: number | null;
  editable: boolean;
  /** Las entregas, de la primera a la última. */
  recepciones: RecepcionOrden[];
  /** Se cerró con lo que llegó: el proveedor no entregó todo. */
  cerradaConFaltante: boolean;
  motivoFaltante: string | null;
  /** Lo devuelto al proveedor, de la primera devolución a la última. */
  devoluciones: DevolucionOrden[];
  estadoDevolucion: EstadoDevolucion;
  creadoEn: string;
}

export interface RenglonInput {
  /** Uno o el otro, nunca los dos: lo hace cumplir el backend. */
  materialId?: string;
  descripcionEquipo?: string;
  clasificacion?: ClasificacionEquipo;
  /** Obligatorio si la clasificación es INFORMATICA: el tipo del catálogo de informática. */
  equipoItTipoId?: string;
  cantidad: number;
  precioUnitario?: number;
  notas?: string;
}

export interface CrearOrdenInput {
  proveedorId: string;
  /** Para qué se compra. Obligatorio. */
  motivo: string;
  /** Quién la pidió. Sin esto, quien la carga. */
  pedidaPorId?: string;
  observaciones?: string;
  renglones: RenglonInput[];
}

export type ActualizarOrdenInput = Partial<CrearOrdenInput>;

export interface RecibirOrdenInput {
  fechaRecepcion?: string;
  /** Remito o factura: hace falta al menos uno para cerrar la orden. */
  remito?: string;
  factura?: string;
  notas?: string;
  /** Lo que llegó de cada renglón. Sin esto, llegó todo lo que faltaba. */
  renglones?: { renglonId: string; cantidad: number }[];
}

/**
 * Quién recibió la mercadería: el de cada entrega, sin repetir. Si no hay
 * entregas cargadas (órdenes viejas), el de la orden.
 */
export function quienesRecibieron(
  orden: Pick<OrdenCompra, 'recepciones' | 'recibidaPorNombre'>,
): string[] {
  const nombres = (orden.recepciones ?? [])
    .map((e) => e.recibidaPorNombre)
    .filter((n): n is string => Boolean(n));
  if (nombres.length === 0 && orden.recibidaPorNombre) return [orden.recibidaPorNombre];
  return [...new Set(nombres)];
}
