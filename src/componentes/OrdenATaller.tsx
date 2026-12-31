import { Printer, Truck } from 'lucide-react';
import { useState } from 'react';
import { useEditarOrdenTrabajo } from '@/api/ordenesTrabajo';
import { apiRequest } from '@/lib/apiClient';
import { descargarPdfOrdenTrabajo } from '@/lib/pdfOrdenTrabajo';
import type { Equipo } from '@/tipos/equipo';
import type { OrdenTrabajo } from '@/tipos/ordenTrabajo';
import { useProveedor } from '@/api/proveedores';
import type { Proveedor } from '@/tipos/proveedor';
import { CampoCompuesto } from './Campos';
import { ComboProveedor } from './ComboProveedor';
import { MensajeError } from './Estados';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';

/**
 * A qué taller se manda el trabajo, con la orden todavía abierta.
 *
 * El motor sale con la orden impresa, y el papel tiene que decir a dónde va:
 * por eso el proveedor se elige acá y no recién al cerrar. Al cerrar ya viene
 * cargado.
 */
export function MandarATaller({ orden }: { orden: OrdenTrabajo }) {
  const editar = useEditarOrdenTrabajo();
  const [eligiendo, setEligiendo] = useState(false);

  const mandar = (p: Proveedor | null) => {
    if (!p) return;
    editar.mutate(
      { id: orden.id, ejecutor: 'EXTERNO', proveedorId: p.id },
      { onSuccess: () => setEligiendo(false) },
    );
  };

  const traerAFabrica = () =>
    editar.mutate({ id: orden.id, ejecutor: 'INTERNO', proveedorId: null });

  return (
    <div data-slot="mandar-a-taller" className="grid gap-2 text-sm">
      {orden.ejecutor === 'EXTERNO' && !eligiendo ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 wrap-anywhere">
            <span className="text-muted-foreground">Se manda a: </span>
            <strong>{orden.proveedorNombre}</strong>
            <DireccionDelTaller proveedorId={orden.proveedorId} />
          </span>
          <Button
            variant="outline"
            size="sm"
            className="bg-card max-sm:h-11"
            onClick={() => setEligiendo(true)}
          >
            Cambiar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="bg-card max-sm:h-11"
            disabled={editar.isPending}
            onClick={traerAFabrica}
          >
            Se hace en fábrica
          </Button>
        </div>
      ) : eligiendo ? (
        <CampoCompuesto
          etiqueta="¿A qué taller o proveedor se manda?"
          ayuda="Después imprimí la orden para que viaje con el equipo."
        >
          <ComboProveedor etiqueta="¿A qué taller o proveedor se manda?" onCambio={mandar} />
        </CampoCompuesto>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start bg-card max-sm:h-11"
          onClick={() => setEligiendo(true)}
        >
          <Truck aria-hidden />
          Mandar a un servicio externo
        </Button>
      )}
      {editar.isPending && (
        <span role="status" className="text-xs text-muted-foreground">
          Guardando…
        </span>
      )}
      {editar.error && <MensajeError error={editar.error} />}
    </div>
  );
}

/** Pide algo que el papel suma pero sin lo cual igual se puede imprimir. */
async function siSePuede<T>(pedido: Promise<T>): Promise<T | null> {
  try {
    return await pedido;
  } catch {
    return null;
  }
}

/**
 * Imprime la orden con el mismo membrete que la orden de compra.
 *
 * Trae la ficha del equipo y los datos del taller en el momento: la orden
 * solo tiene los nombres, y logística necesita marca, modelo, serie y a quién
 * llamar. Si alguno no se puede traer (por ejemplo, alguien sin permiso para
 * ver proveedores), el papel sale igual con lo que hay.
 */
export function ImprimirOrdenTrabajo({ orden }: { orden: OrdenTrabajo }) {
  const [imprimiendo, setImprimiendo] = useState(false);
  // Antes un fallo al armar el PDF no se mostraba: el botón no hacía nada.
  const [error, setError] = useState<string | null>(null);

  const imprimir = async () => {
    setImprimiendo(true);
    setError(null);
    try {
      const [equipo, proveedor] = await Promise.all([
        orden.equipoId ? siSePuede(apiRequest<Equipo>(`/equipos/${orden.equipoId}`)) : null,
        orden.proveedorId
          ? siSePuede(apiRequest<Proveedor>(`/proveedores/${orden.proveedorId}`))
          : null,
      ]);
      await descargarPdfOrdenTrabajo(orden, { equipo, proveedor });
    } catch {
      setError('No se pudo armar el PDF. Recargá la página y probá de nuevo.');
    } finally {
      setImprimiendo(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        className="bg-card max-sm:h-11"
        disabled={imprimiendo}
        onClick={imprimir}
      >
        <Printer aria-hidden />
        {imprimiendo ? 'Armando el PDF…' : 'Imprimir orden'}
      </Button>
      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </>
  );
}

/** La dirección del taller, si está cargada: a dónde se lleva la máquina. */
export function DireccionDelTaller({ proveedorId }: { proveedorId: string | null }) {
  const { data } = useProveedor(proveedorId);
  if (!data?.direccion) return null;
  return <span className="text-xs text-muted-foreground"> · {data.direccion}</span>;
}
