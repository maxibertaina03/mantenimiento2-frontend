/**
 * Órdenes de trabajo: para qué se usó lo que salió del pañol.
 *
 * Los tipos son un reflejo del dominio del backend. Se repiten acá y no se
 * comparten porque son dos proyectos que se despliegan por separado: un paquete
 * compartido obligaría a publicar una versión por cada cambio de un campo.
 */
export const ESTADOS_ORDEN_TRABAJO = ['ABIERTA', 'CERRADA', 'ANULADA'] as const;
export type EstadoOrdenTrabajo = (typeof ESTADOS_ORDEN_TRABAJO)[number];

export const ETIQUETA_ESTADO_TRABAJO: Record<EstadoOrdenTrabajo, string> = {
  ABIERTA: 'Abierta',
  CERRADA: 'Cerrada',
  ANULADA: 'Anulada',
};

/** Quien hizo el trabajo: la planta o un tercero. */
export const EJECUTORES = ['INTERNO', 'EXTERNO'] as const;
export type Ejecutor = (typeof EJECUTORES)[number];

export const ETIQUETA_EJECUTOR: Record<Ejecutor, string> = {
  INTERNO: 'En fábrica',
  EXTERNO: 'Servicio externo',
};

export const TIPOS_TRABAJO = ['PREVENTIVO', 'CORRECTIVO', 'MEJORA'] as const;
export type TipoTrabajo = (typeof TIPOS_TRABAJO)[number];

export const ETIQUETA_TIPO_TRABAJO: Record<TipoTrabajo, string> = {
  PREVENTIVO: 'Preventivo',
  CORRECTIVO: 'Correctivo',
  MEJORA: 'Mejora',
};

export interface MaterialUsado {
  id: string;
  ordenTrabajoId: string;
  materialId: string;
  cantidad: number;
  /** La salida de stock que generó cargarlo. */
  movimientoId: string;
  materialNombre: string;
  unidad: string;
  registradoPorId: string | null;
  creadoEn: string;
}

export interface OrdenTrabajo {
  id: string;
  numero: string;
  titulo: string;
  descripcion: string | null;
  tipo: TipoTrabajo;
  estado: EstadoOrdenTrabajo;
  equipoId: string | null;
  equipoNombre: string | null;
  equipoCodigo: string | null;
  /** El equipo de informática, si el trabajo fue sobre uno. Excluyente con equipoId. */
  equipoItId: string | null;
  equipoItNombre: string | null;
  equipoItCodigo: string | null;
  /** El sector (el primero, si son varios), si el trabajo es de un lugar y no de una máquina. */
  ubicacionId: string | null;
  /** El sector, o todos separados por coma: «Saladero, Envase, Cuadra». */
  ubicacionNombre: string | null;
  /** Los sectores uno por uno, el principal primero. Vacío si es de una máquina. */
  sectores?: { id: string; nombre: string }[];
  /** Cuándo se hizo el trabajo, que no es cuándo se abrió la orden. */
  fecha: string;
  ejecutor: Ejecutor;
  proveedorId: string | null;
  proveedorNombre: string | null;
  costoManoObra: number | null;
  horasParada: number | null;
  planId: string | null;
  planNombre: string | null;
  abiertaEn: string;
  abiertaPorId: string | null;
  abiertaPorNombre: string | null;
  /**
   * Quién tiene que hacer el trabajo. Solo esa persona puede terminarlo.
   * Vacío: es para cualquiera de mantenimiento y nadie la tomó todavía.
   */
  asignadoAId: string | null;
  asignadoANombre: string | null;
  resolucion: string | null;
  cerradaEn: string | null;
  cerradaPorId: string | null;
  cerradaPorNombre: string | null;
  motivoAnulacion: string | null;
  /** El remito o la factura con que el taller de afuera devolvió el equipo. */
  comprobanteExterno: string | null;
  creadoEn: string;
  materiales: MaterialUsado[];
}

export interface OrdenTrabajoConResumen extends OrdenTrabajo {
  resumen: { materialesDistintos: number; unidadesTotales: number };
}

export interface CrearOrdenTrabajoInput {
  titulo: string;
  descripcion?: string | null;
  tipo: TipoTrabajo;
  equipoId?: string | null;
  /** O un equipo de informática. Uno de los dos, nunca los dos. */
  equipoItId?: string | null;
  /** O un sector de la planta. Una sola de las tres cosas. */
  ubicacionId?: string | null;
  /** O varios sectores: pintar Saladero, Envase y Cuadra es una sola orden. */
  sectorIds?: string[];
  /** Si no viene, la orden queda para quien la abre. */
  asignadoAId?: string | null;
  /** Para cualquiera de mantenimiento: el primer operario que la toma. */
  paraCualquiera?: boolean;

  /** Cuándo se hizo. Si no viene, ahora. */
  fecha?: string;
  ejecutor?: Ejecutor;
  proveedorId?: string | null;
  costoManoObra?: number | null;
  horasParada?: number | null;
  planId?: string | null;

  /**
   * Si viene, el trabajo ya está hecho y la orden nace cerrada con este texto.
   * Es el camino desde la ficha de una máquina.
   */
  resolucion?: string;
  /** Lo que se usó. Sale del pañol igual que en una orden abierta. */
  materiales?: { materialId: string; cantidad: number }[];
}

/** Lo que se puede cargar recién al cerrar, que es cuando se sabe. */
export interface CerrarOrdenTrabajoInput {
  resolucion: string;
  ejecutor?: Ejecutor;
  proveedorId?: string | null;
  costoManoObra?: number | null;
  horasParada?: number | null;
  /** El remito o la factura del taller, si se hizo afuera. */
  comprobanteExterno?: string | null;
}

/** Una vez que se le mandó la orden al taller. */
export interface EnvioDeTrabajo {
  id: string;
  via: 'CORREO' | 'WHATSAPP';
  destinatarios: string;
  automatico: boolean;
  enviadoEn: string;
  usuarioNombre: string | null;
}

/** Alguien que puede hacerse cargo de una orden. */
export interface UsuarioAsignable {
  id: string;
  nombre: string;
}

/** Sobre qué es un trabajo, para filtrar el listado. */
export const OBJETOS_DE_TRABAJO = ['MAQUINA', 'INFORMATICA', 'SECTOR'] as const;
export type ObjetoDeTrabajo = (typeof OBJETOS_DE_TRABAJO)[number];
export const ETIQUETA_OBJETO_DE_TRABAJO: Record<ObjetoDeTrabajo, string> = {
  MAQUINA: 'Máquinas',
  INFORMATICA: 'Informática',
  SECTOR: 'Sectores',
};

/**
 * Un equipo de informática como lo ve quien lo va a arreglar: qué es, dónde
 * está y de quién es. Sin especificaciones, red ni contraseñas.
 */
export interface EquipoItParaElegir {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: string | null;
  sector: string | null;
  estado: string;
  responsable: string | null;
}

export interface FiltrosOrdenesTrabajo {
  buscar?: string;
  estado?: EstadoOrdenTrabajo;
  tipo?: TipoTrabajo;
  equipoId?: string;
  /** Con `equipoId`: suma lo de sus componentes, mientras estuvieron montados ahí. */
  incluirComponentes?: boolean;
  equipoItId?: string;
  /** Solo las de máquinas, las de informática o las de sectores. */
  sobre?: ObjetoDeTrabajo;
  /** Los trabajos del sector... */
  ubicacionId?: string;
  /** ...o, con esto, los de las máquinas que están en él. */
  deSusMaquinas?: boolean;
  asignadoAId?: string;
  /** Solo las que son para cualquiera de mantenimiento y nadie tomó. */
  sinAsignar?: boolean;
  /** EXTERNO: las de talleres de afuera. */
  ejecutor?: Ejecutor;
  /** Abiertas desde / hasta (AAAA-MM-DD). */
  fechaDesde?: string;
  fechaHasta?: string;
  /** Siguen abiertas hace más de 7 días. */
  demoradas?: boolean;
  /** Pararon la máquina (tienen horas de parada). */
  conParada?: boolean;
}

/**
 * Sobre qué es una orden, en palabras: la máquina, el equipo de informática o
 * el sector. `null` si no dice.
 */
export function sobreQue(
  o: Pick<OrdenTrabajo, 'equipoNombre' | 'equipoItNombre' | 'ubicacionNombre'>,
): string | null {
  if (o.equipoNombre) return o.equipoNombre;
  if (o.equipoItNombre) return o.equipoItNombre;
  if (o.ubicacionNombre) {
    // Varios vienen separados por coma: «Saladero, Envase, Cuadra».
    return `${o.ubicacionNombre.includes(', ') ? 'Sectores' : 'Sector'} ${o.ubicacionNombre}`;
  }
  return null;
}
