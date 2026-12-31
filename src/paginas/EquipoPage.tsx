import { cn } from 'cn';
import { Check, Mail, Pencil, Plus, QrCode, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  useEquipo,
  useMarcarQrGenerado,
  usePlanesDeEquipo,
  useRepuestos,
} from '@/api/equipos';
import { useManuales } from '@/api/manuales';
import { useOrdenesTrabajo } from '@/api/ordenesTrabajo';
import { useUsuarioActual } from '@/api/usuarios';
import { ComponentesEquipo } from '@/componentes/ComponentesEquipo';
import { EstadoDelEquipo } from '@/componentes/equipos/Insignias';
import { ModoRapido } from '@/componentes/equipos/ModoRapido';
import { ResumenEquipo } from '@/componentes/equipos/ResumenEquipo';
import { EnviarOrdenTrabajo } from '@/componentes/EnviarOrdenTrabajo';
import { Cargando, MensajeError } from '@/componentes/Estados';
import { FormularioEquipo } from '@/componentes/FormularioEquipo';
import { MandarAServicioExterno } from '@/componentes/MandarAServicioExterno';
import { ManualesEquipo } from '@/componentes/ManualesEquipo';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Pestanas } from '@/componentes/Pestanas';
import { PlanesEquipo } from '@/componentes/PlanesEquipo';
import { RegistrarTrabajoEquipo } from '@/componentes/RegistrarTrabajoEquipo';
import { RepuestosEquipo } from '@/componentes/RepuestosEquipo';
import { TrabajosDelEquipo } from '@/componentes/TrabajosDelEquipo';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button, buttonVariants } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { VisorFoto } from '@/componentes/VisorFoto';
import { VolvioDelTaller } from '@/componentes/VolvioDelTaller';
import { esCelular } from '@/lib/dispositivo';
import { armarEtiquetas, imprimirEtiquetas } from '@/lib/etiquetaQr';
import { formatearFechaSola } from '@/lib/formato';
import { useVolverA } from '@/lib/listaEnUrl';
import { P, usePuede } from '@/lib/permisos';
import { stockDeRepuesto } from '@/lib/stockDeRepuesto';
import type { Equipo } from '@/tipos/equipo';
import type { OrdenTrabajo } from '@/tipos/ordenTrabajo';

/** Las pestañas de la página, en el orden en que se muestran. */
const PESTANAS = ['resumen', 'repuestos', 'trabajos', 'planes', 'componentes', 'manuales'] as const;
type Pestana = (typeof PESTANAS)[number];

const TITULO: Record<Pestana, string> = {
  resumen: 'Resumen',
  repuestos: 'Repuestos',
  trabajos: 'Trabajos',
  planes: 'Planes',
  componentes: 'Componentes',
  manuales: 'Manuales',
};

/**
 * La página de un equipo: /equipos/:id.
 *
 * Antes era una ventana encima del listado, con todo apilado. Cada cosa nueva
 * la alargaba y en el celular había que bajar mucho para llegar al historial.
 * Ahora tiene su dirección —se comparte y el «atrás» funciona—, arriba lo de
 * todos los días (foto, estado, registrar un trabajo) y el resto en pestañas.
 *
 * La pestaña va en la dirección (?pestana=repuestos) por lo mismo: el «atrás»
 * vuelve a la pestaña anterior y un enlace puede llevar directo a una.
 */
export function EquipoPage() {
  const { id = '' } = useParams();
  const { data: equipo, isLoading, error } = useEquipo(id);

  if (isLoading) return <Cargando />;
  if (error || !equipo) {
    return (
      <>
        <CabeceraPagina
          titulo="No se encontró el equipo"
          detalle="La dirección o la etiqueta apuntan a un equipo que ya no está en el sistema. Puede que se haya borrado, o que la etiqueta sea de otra base de datos."
        />
        {error && <MensajeError error={error} />}
        <Link
          data-slot="button"
          to="/equipos"
          className={cn(buttonVariants(), 'max-sm:h-11 max-sm:w-full')}
        >
          Ver todos los equipos
        </Link>
      </>
    );
  }
  // La clave hace que al pasar de un equipo a otro (de la bomba a la máquina
  // donde está montada) no quede nada del anterior: ni formularios abiertos.
  return <PaginaDelEquipo key={equipo.id} equipo={equipo} />;
}

function PaginaDelEquipo({ equipo }: { equipo: Equipo }) {
  const puede = usePuede();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  // La lista como estaba al entrar (filtros, búsqueda, página), o la lista sola.
  const volverA = useVolverA('/equipos');
  const [parametros, setParametros] = useSearchParams();
  const pedida = parametros.get('pestana');
  const pestana: Pestana = PESTANAS.includes(pedida as Pestana) ? (pedida as Pestana) : 'resumen';

  const [registrando, setRegistrando] = useState(false);
  const [mandandoAfuera, setMandandoAfuera] = useState(false);
  const [enviandoAlTaller, setEnviandoAlTaller] = useState<OrdenTrabajo | null>(null);
  const [volviendo, setVolviendo] = useState<OrdenTrabajo | null>(null);
  const { data: yo } = useUsuarioActual();
  const [editando, setEditando] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(false);
  const [avisoQr, setAvisoQr] = useState<string | null>(null);
  const marcarQr = useMarcarQrGenerado();

  /**
   * Entró escaneando la etiqueta pegada en la máquina. En el celular se abre
   * el modo de botones grandes: el que escanea está parado al lado del equipo
   * y quiere hacer algo, no leer la ficha. En la computadora no hace falta.
   */
  const modoRapido = parametros.get('desde') === 'qr' && esCelular();

  /** La etiqueta de este equipo, sola: para reponer una que se despegó o se rompió. */
  const imprimirQr = async () => {
    setAvisoQr(null);
    const etiquetas = await armarEtiquetas([equipo]);
    if (!imprimirEtiquetas(etiquetas)) {
      setAvisoQr(
        'El navegador bloqueó la ventana de impresión. Permitila para este sitio y probá de nuevo.',
      );
      return;
    }
    await marcarQr.mutateAsync([equipo.id]);
  };

  const dadoDeBaja = equipo.estado === 'DADO_DE_BAJA';
  const planes = usePlanesDeEquipo(equipo.id);
  const repuestos = useRepuestos(equipo.id);
  const manuales = useManuales(equipo.id);
  const verTrabajos = puede(P.TRABAJOS_VER);
  // La misma consulta que el historial: se comparte en la caché y no se pide dos veces.
  const trabajos = useOrdenesTrabajo(
    1,
    20,
    { equipoId: equipo.id, incluirComponentes: true },
    verTrabajos,
  );

  const listaPlanes = planes.data ?? [];
  const listaRepuestos = repuestos.data ?? [];
  const planesVencidos = listaPlanes.filter((p) => p.activo && p.estado === 'VENCIDO');
  const planesPorVencer = listaPlanes.filter((p) => p.activo && p.estado === 'POR_VENCER');
  const repuestosQueFaltan = listaRepuestos.filter((r) => {
    const clase = stockDeRepuesto(r).clase;
    return clase === 'sin' || clase === 'bajo';
  });
  const ultimoTrabajo = trabajos.data?.datos[0];
  // Lo que está en un taller de afuera: una orden abierta con proveedor.
  const afuera = useOrdenesTrabajo(
    1,
    10,
    { equipoId: equipo.id, estado: 'ABIERTA', ejecutor: 'EXTERNO' },
    verTrabajos,
  );
  const enTallerExterno = afuera.data?.datos ?? [];
  const puedeMandarAfuera =
    !dadoDeBaja && puede(P.TRABAJOS_EDITAR) && puede(P.PROVEEDORES_VER);

  /** Lo que se cuenta en cada pestaña, y si hay algo para mirar. */
  const contador: Partial<Record<Pestana, { cuenta: number; alerta: boolean }>> = {
    repuestos: { cuenta: listaRepuestos.length, alerta: repuestosQueFaltan.length > 0 },
    trabajos: { cuenta: trabajos.data?.total ?? 0, alerta: false },
    planes: { cuenta: listaPlanes.length, alerta: planesVencidos.length > 0 },
    componentes: { cuenta: equipo.cantidadComponentes, alerta: false },
    manuales: { cuenta: manuales.data?.manuales.length ?? 0, alerta: false },
  };

  const irA = (p: Pestana) => {
    parametros.delete('desde');
    if (p === 'resumen') parametros.delete('pestana');
    else parametros.set('pestana', p);
    // Con el estado de la navegación: si no, cambiar de pestaña olvidaba a qué
    // lista volver.
    setParametros(parametros, { state: ubicacion.state });
  };

  return (
    <>
      {/* ── Encabezado: lo que se mira y lo que se hace todos los días ── */}
      <CabeceraPagina
        titulo={equipo.nombre}
        volver={{ a: volverA, texto: 'Equipos y herramientas' }}
        insignia={<EstadoDelEquipo estado={equipo.estado} />}
        imagen={
          equipo.fotoUrl ? (
            <button
              type="button"
              data-slot="foto"
              className="flex-none cursor-zoom-in rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              title="Tocá para agrandar la foto"
              aria-label={`Ver la foto de ${equipo.nombre}`}
              onClick={() => setFotoAmpliada(true)}
            >
              <img
                src={equipo.fotoUrl}
                alt=""
                className="block size-22 rounded-xl border bg-muted object-cover max-sm:size-16"
              />
            </button>
          ) : (
            <span
              aria-hidden
              className="grid size-22 flex-none place-items-center rounded-xl border bg-muted text-xs text-muted-foreground max-sm:size-16"
            >
              Sin foto
            </span>
          )
        }
        detalle={
          <>
            {[equipo.ubicacionNombre, equipo.tipoNombre, equipo.codigoInterno]
              .filter(Boolean)
              .join(' · ')}
            {equipo.equipoPadreId && (
              <span className="block">
                Montado en{' '}
                <Link
                  data-slot="enlace"
                  className="text-primary underline-offset-4 hover:underline"
                  to={`/equipos/${equipo.equipoPadreId}`}
                >
                  {equipo.equipoPadreNombre}
                </Link>
              </span>
            )}
          </>
        }
      >
        {/* En el modo rápido las acciones son los botones grandes de abajo. */}
        {!modoRapido && puede(P.EQUIPOS_EDITAR) && (
          <Button variant="outline" className="bg-card" onClick={() => setEditando(true)}>
            <Pencil aria-hidden />
            Editar
          </Button>
        )}
        {!modoRapido && puede(P.EQUIPOS_EDITAR) && (
          <Button
            variant="outline"
            className="bg-card"
            title="Imprimir la etiqueta con el QR de este equipo"
            disabled={marcarQr.isPending}
            onClick={imprimirQr}
          >
            <QrCode aria-hidden />
            Etiqueta QR
          </Button>
        )}
        {!modoRapido && puedeMandarAfuera && (
          <Button
            variant="outline"
            className="bg-card max-sm:col-span-full"
            title="Abrir una orden para un taller o proveedor de afuera e imprimirla"
            onClick={() => setMandandoAfuera(true)}
          >
            <Truck aria-hidden />
            Mandar a servicio externo
          </Button>
        )}
        {!modoRapido && !dadoDeBaja && puede(P.TRABAJOS_EDITAR) && (
          <Button onClick={() => setRegistrando(true)}>
            <Plus aria-hidden />
            Registrar trabajo
          </Button>
        )}
      </CabeceraPagina>

      {avisoQr && (
        <Alert variant="error" className="mb-4">
          <AlertDescription>{avisoQr}</AlertDescription>
        </Alert>
      )}
      {enTallerExterno.map((o) => (
        <Alert key={o.id} variant="aviso" role="note" className="mb-4">
          <Truck aria-hidden />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <span>
              Está en <strong>{o.proveedorNombre ?? 'un servicio externo'}</strong> desde el{' '}
              {formatearFechaSola(o.abiertaEn)}: {o.titulo} ({o.numero}).
            </span>
            {puede(P.TRABAJOS_EDITAR) && (
              <span className="flex flex-wrap items-center gap-2 max-sm:w-full">
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-card text-foreground max-sm:h-11 max-sm:flex-1"
                  onClick={() => setEnviandoAlTaller(o)}
                >
                  <Mail aria-hidden />
                  Mandarle la orden
                </Button>
                {/* Lo cierra quien tiene el trabajo: es la regla de las órdenes. */}
                {yo?.id === o.asignadoAId ? (
                  <Button
                    size="sm"
                    className="max-sm:h-11 max-sm:flex-1"
                    onClick={() => setVolviendo(o)}
                  >
                    <Check aria-hidden />
                    Volvió del taller
                  </Button>
                ) : (
                  <span className="text-xs">
                    Cuando vuelva, la cierra {o.asignadoANombre ?? 'quien la tiene a cargo'}.
                  </span>
                )}
              </span>
            )}
          </AlertDescription>
        </Alert>
      ))}

      {modoRapido ? (
        <ModoRapido
          puedeRegistrar={!dadoDeBaja && puede(P.TRABAJOS_EDITAR)}
          verTrabajos={verTrabajos}
          vencidos={planesVencidos}
          faltan={repuestosQueFaltan}
          onRegistrar={() => setRegistrando(true)}
          onMandarAfuera={puedeMandarAfuera ? () => setMandandoAfuera(true) : undefined}
          onIr={irA}
        />
      ) : (
        <Pestanas
          etiqueta="Secciones del equipo"
          pestanas={PESTANAS.filter((p) => p !== 'trabajos' || verTrabajos).map((p) => ({
            id: p,
            titulo: TITULO[p],
            ...contador[p],
          }))}
          elegida={pestana}
          onCambio={irA}
        >
          <Card className="[--card-spacing:--spacing(5)] max-sm:[--card-spacing:--spacing(4)]">
            <CardContent className="gap-4">
              {pestana === 'resumen' && (
                <ResumenEquipo
                  equipo={equipo}
                  vencidos={planesVencidos}
                  porVencer={planesPorVencer}
                  faltan={repuestosQueFaltan}
                  ultimoTrabajo={
                    ultimoTrabajo
                      ? {
                          numero: ultimoTrabajo.numero,
                          titulo: ultimoTrabajo.titulo,
                          fecha: ultimoTrabajo.fecha,
                        }
                      : null
                  }
                  onIr={irA}
                />
              )}
              {pestana === 'repuestos' && <RepuestosEquipo equipo={equipo} />}
              {pestana === 'trabajos' && (
                <TrabajosDelEquipo
                  equipoId={equipo.id}
                  equipoNombre={equipo.nombre}
                  planes={listaPlanes.map((p) => ({ id: p.id, nombre: p.nombre }))}
                  permiteNuevos={!dadoDeBaja}
                />
              )}
              {pestana === 'planes' && <PlanesEquipo equipo={equipo} />}
              {pestana === 'componentes' && (
                <ComponentesEquipo
                  equipo={equipo}
                  onAbrir={(otro) => navegar(`/equipos/${otro}`)}
                />
              )}
              {pestana === 'manuales' && <ManualesEquipo equipoId={equipo.id} />}
            </CardContent>
          </Card>
        </Pestanas>
      )}

      {registrando && (
        <RegistrarTrabajoEquipo
          equipoId={equipo.id}
          equipoNombre={equipo.nombre}
          planes={listaPlanes.map((p) => ({ id: p.id, nombre: p.nombre }))}
          onCerrar={() => setRegistrando(false)}
        />
      )}
      {enviandoAlTaller && (
        <EnviarOrdenTrabajo orden={enviandoAlTaller} onCerrar={() => setEnviandoAlTaller(null)} />
      )}
      {volviendo && <VolvioDelTaller orden={volviendo} onCerrar={() => setVolviendo(null)} />}
      {mandandoAfuera && (
        <MandarAServicioExterno equipo={equipo} onCerrar={() => setMandandoAfuera(false)} />
      )}
      {editando && <FormularioEquipo equipo={equipo} alCerrar={() => setEditando(false)} />}
      {fotoAmpliada && equipo.fotoUrl && (
        <VisorFoto url={equipo.fotoUrl} titulo={equipo.nombre} alCerrar={() => setFotoAmpliada(false)} />
      )}
    </>
  );
}
