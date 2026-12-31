/**
 * Cómo se baja cada pantalla.
 *
 * Cada pantalla es un archivo aparte que el navegador baja recién cuando hace
 * falta. Antes iban todas en uno solo de casi 1 MB, y en el celular, con la
 * señal de la planta, la primera carga tardaba aunque solo se quisiera ver Hoy.
 * Inicio no está acá: es la entrada y va en el archivo principal.
 *
 * Las rutas (`App.tsx`) y el menú (`Layout.tsx`) usan las mismas funciones: el
 * menú las llama al apoyar el dedo o pasar el mouse por un enlace, así la
 * pantalla ya está bajada, o casi, cuando se suelta. Llamarlas dos veces no
 * baja dos veces: el navegador guarda lo que ya trajo.
 */
export const CARGAS = {
  materiales: () => import('./MaterialesPage'),
  materialDetalle: () => import('./MaterialDetallePage'),
  pendientes: () => import('./PendientesPage'),
  sectores: () => import('./SectoresPage'),
  sector: () => import('./SectorPage'),
  inventario: () => import('./InventarioPage'),
  tomaInventario: () => import('./TomaInventarioPage'),
  movimientos: () => import('./MovimientosPage'),
  nuevoMovimiento: () => import('./NuevoMovimientoPage'),
  informes: () => import('./InformesPage'),
  misResultados: () => import('./MisResultadosPage'),
  calendario: () => import('./CalendarioPage'),
  ordenesTrabajo: () => import('./OrdenesTrabajoPage'),
  solicitudes: () => import('./SolicitudesPage'),
  ordenesCompra: () => import('./OrdenesCompraPage'),
  preciosFactura: () => import('./PreciosFacturaPage'),
  equiposIt: () => import('./EquiposItPage'),
  credenciales: () => import('./CredencialesPage'),
  equipos: () => import('./EquiposPage'),
  equipo: () => import('./EquipoPage'),
  servicios: () => import('./ServiciosPage'),
  proveedores: () => import('./ProveedoresPage'),
  usuarios: () => import('./UsuariosPage'),
  permisos: () => import('./PermisosPage'),
} as const;

/** La pantalla de cada enlace del menú, por la ruta a la que lleva. */
const POR_RUTA: Record<string, keyof typeof CARGAS> = {
  '/materiales': 'materiales',
  '/pendientes': 'pendientes',
  '/sectores': 'sectores',
  '/inventario': 'inventario',
  '/movimientos': 'movimientos',
  '/movimientos/nuevo': 'nuevoMovimiento',
  '/informes': 'informes',
  '/mis-resultados': 'misResultados',
  '/calendario': 'calendario',
  '/ordenes-trabajo': 'ordenesTrabajo',
  '/solicitudes': 'solicitudes',
  '/ordenes-compra': 'ordenesCompra',
  '/equipos-it': 'equiposIt',
  '/credenciales': 'credenciales',
  '/equipos': 'equipos',
  '/servicios': 'servicios',
  '/proveedores': 'proveedores',
  '/usuarios': 'usuarios',
  '/permisos': 'permisos',
};

/**
 * Empieza a bajar la pantalla de una ruta del menú, sin esperarla.
 *
 * Si falla (sin señal, o se publicó una versión nueva), no pasa nada: al
 * navegar se vuelve a pedir, y ahí se muestra el error o se recarga.
 */
export function precargarRuta(ruta: string): void {
  const clave = POR_RUTA[ruta];
  if (clave) CARGAS[clave]().catch(() => undefined);
}

/**
 * Para un enlace: baja su pantalla apenas se apoya el dedo, se pasa el mouse o
 * se llega con el teclado. Para cuando se suelta, ya está, o casi.
 */
export const precargar = (ruta: string) => ({
  onPointerEnter: () => precargarRuta(ruta),
  onTouchStart: () => precargarRuta(ruta),
  onFocus: () => precargarRuta(ruta),
});
