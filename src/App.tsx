import { lazy, type ComponentType } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { InicioPage } from '@/paginas/InicioPage';
import { Layout } from './componentes/Layout';
import { RutaConPermiso } from './componentes/RutaConPermiso';
import { P } from './lib/permisos';
import { CARGAS } from './paginas/cargas';

/**
 * Una pantalla que se baja recién al entrar (ver `paginas/cargas.ts`). Mientras
 * llega, el Layout muestra «Cargando…» en el lugar de la pantalla, con el menú
 * a la vista.
 */
function aPedido<M>(carga: () => Promise<M>, nombre: keyof M) {
  return lazy(() => carga().then((m) => ({ default: m[nombre] as ComponentType })));
}

// Inicio va en el archivo principal: es lo primero que se ve.
const MaterialesPage = aPedido(CARGAS.materiales, 'MaterialesPage');
const MaterialDetallePage = aPedido(CARGAS.materialDetalle, 'MaterialDetallePage');
const PendientesPage = aPedido(CARGAS.pendientes, 'PendientesPage');
const SectoresPage = aPedido(CARGAS.sectores, 'SectoresPage');
const SectorPage = aPedido(CARGAS.sector, 'SectorPage');
const InventarioPage = aPedido(CARGAS.inventario, 'InventarioPage');
const TomaInventarioPage = aPedido(CARGAS.tomaInventario, 'TomaInventarioPage');
const MovimientosPage = aPedido(CARGAS.movimientos, 'MovimientosPage');
const NuevoMovimientoPage = aPedido(CARGAS.nuevoMovimiento, 'NuevoMovimientoPage');
const InformesPage = aPedido(CARGAS.informes, 'InformesPage');
const MisResultadosPage = aPedido(CARGAS.misResultados, 'MisResultadosPage');
const CalendarioPage = aPedido(CARGAS.calendario, 'CalendarioPage');
const OrdenesTrabajoPage = aPedido(CARGAS.ordenesTrabajo, 'OrdenesTrabajoPage');
const SolicitudesPage = aPedido(CARGAS.solicitudes, 'SolicitudesPage');
const OrdenesCompraPage = aPedido(CARGAS.ordenesCompra, 'OrdenesCompraPage');
const PreciosFacturaPage = aPedido(CARGAS.preciosFactura, 'PreciosFacturaPage');
const EquiposItPage = aPedido(CARGAS.equiposIt, 'EquiposItPage');
const CredencialesPage = aPedido(CARGAS.credenciales, 'CredencialesPage');
const EquiposPage = aPedido(CARGAS.equipos, 'EquiposPage');
const EquipoPage = aPedido(CARGAS.equipo, 'EquipoPage');
const ServiciosPage = aPedido(CARGAS.servicios, 'ServiciosPage');
const ProveedoresPage = aPedido(CARGAS.proveedores, 'ProveedoresPage');
const UsuariosPage = aPedido(CARGAS.usuarios, 'UsuariosPage');
const PermisosPage = aPedido(CARGAS.permisos, 'PermisosPage');

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* La entrada contesta "que hay que hacer hoy". Antes era el listado
            de 920 materiales, que no contesta nada: hay que saber de antemano
            que buscar. */}
        <Route index element={<InicioPage />} />
        <Route path="/inicio" element={<InicioPage />} />
        <Route
          path="/materiales"
          element={
            <RutaConPermiso permisos={[P.MATERIALES_VER]}>
              <MaterialesPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/materiales/:id"
          element={
            <RutaConPermiso permisos={[P.MATERIALES_VER]}>
              <MaterialDetallePage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/pendientes"
          element={
            <RutaConPermiso permisos={[P.PENDIENTES_VER]}>
              <PendientesPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/sectores"
          element={
            <RutaConPermiso permisos={[P.TRABAJOS_VER]}>
              <SectoresPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/sectores/:id"
          element={
            <RutaConPermiso permisos={[P.TRABAJOS_VER]}>
              <SectorPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/inventario"
          element={
            <RutaConPermiso permisos={[P.INVENTARIO_VER]}>
              <InventarioPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/inventario/:id"
          element={
            <RutaConPermiso permisos={[P.INVENTARIO_VER]}>
              <TomaInventarioPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/movimientos"
          element={
            <RutaConPermiso permisos={[P.MOVIMIENTOS_VER]}>
              <MovimientosPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/movimientos/nuevo"
          element={
            <RutaConPermiso permisos={[P.MOVIMIENTOS_CREAR]}>
              <NuevoMovimientoPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/informes"
          element={
            <RutaConPermiso permisos={[P.INFORMES_VER]}>
              <InformesPage />
            </RutaConPermiso>
          }
        />
        {/* Sin permiso: cada uno ve lo suyo. */}
        <Route path="/mis-resultados" element={<MisResultadosPage />} />
        <Route
          path="/calendario"
          element={
            <RutaConPermiso permisos={[P.TAREAS_VER]}>
              <CalendarioPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/ordenes-trabajo"
          element={
            <RutaConPermiso permisos={[P.TRABAJOS_VER]}>
              <OrdenesTrabajoPage />
            </RutaConPermiso>
          }
        />
        {/* Sin RutaConPermiso: entra quien carga (ve las suyas) o quien ve todas.
            La página decide cuál; el servidor igual lo controla. */}
        <Route path="/solicitudes" element={<SolicitudesPage />} />
        <Route
          path="/ordenes-compra"
          element={
            <RutaConPermiso permisos={[P.ORDENES_VER]}>
              <OrdenesCompraPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/ordenes-compra/:id/factura"
          element={
            <RutaConPermiso permisos={[P.ORDENES_EDITAR]}>
              <PreciosFacturaPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/equipos-it"
          element={
            <RutaConPermiso permisos={[P.IT_VER]}>
              <EquiposItPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/credenciales"
          element={
            <RutaConPermiso permisos={[P.CREDENCIALES_VER]}>
              <CredencialesPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/equipos"
          element={
            <RutaConPermiso permisos={[P.EQUIPOS_VER]}>
              <EquiposPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/equipos/:id"
          element={
            <RutaConPermiso permisos={[P.EQUIPOS_VER]}>
              <EquipoPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/servicios"
          element={
            <RutaConPermiso permisos={[P.SERVICIOS_VER]}>
              <ServiciosPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/proveedores"
          element={
            <RutaConPermiso permisos={[P.PROVEEDORES_VER]}>
              <ProveedoresPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/usuarios"
          element={
            <RutaConPermiso permisos={[P.USUARIOS_ADMINISTRAR]}>
              <UsuariosPage />
            </RutaConPermiso>
          }
        />
        <Route
          path="/permisos"
          element={
            <RutaConPermiso permisos={[P.PERMISOS_ADMINISTRAR]}>
              <PermisosPage />
            </RutaConPermiso>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
