import { Check } from "lucide-react";
import { useState } from "react";
import { useCerrarOrdenTrabajo } from "@/api/ordenesTrabajo";
import type { OrdenTrabajo } from "@/tipos/ordenTrabajo";
import { CampoNumero } from "./CampoNumero";
import { AccionesVentana, Campo, CuerpoVentana, GrillaCampos, Nota } from "./Campos";
import { MensajeError } from "./Estados";
import { Modal } from "./Modal";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

/**
 * El equipo volvió del taller de afuera: se cierra la orden con lo que hizo
 * el taller, su remito o factura y lo que cobró.
 *
 * Al cerrarla, el equipo deja de figurar «En reparación» y el trabajo queda en
 * su historial, con el papel del taller para cruzarlo después.
 */
export function VolvioDelTaller({
  orden,
  onCerrar,
}: {
  orden: OrdenTrabajo;
  onCerrar: () => void;
}) {
  const cerrar = useCerrarOrdenTrabajo();
  const [resolucion, setResolucion] = useState("");
  const [comprobante, setComprobante] = useState("");
  const [costo, setCosto] = useState<number | undefined>(undefined);

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cerrar.mutateAsync({
        id: orden.id,
        resolucion: resolucion.trim(),
        comprobanteExterno: comprobante.trim() || undefined,
        costoManoObra: costo,
      });
      onCerrar();
    } catch {
      // El rechazo se muestra abajo, desde `cerrar.error`.
    }
  };

  return (
    <Modal
      titulo={`Volvió del taller · ${orden.numero}`}
      abierto
      onCerrar={onCerrar}
    >
      <CuerpoVentana onEnviar={confirmar}>
        <p data-slot="que-vuelve" className="text-sm">
          <strong>
            {orden.equipoNombre ?? orden.equipoItNombre ?? "El equipo"}
          </strong>{" "}
          vuelve de <strong>{orden.proveedorNombre ?? "el taller"}</strong>:{" "}
          {orden.titulo}.
        </p>

        <Campo etiqueta="¿Qué le hizo el taller? *">
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              value={resolucion}
              maxLength={2000}
              required
              placeholder="Ej: lo llenaron y probaron la válvula; bobinado nuevo y rodamientos"
              onChange={(e) => setResolucion(e.target.value)}
            />
          )}
        </Campo>

        <GrillaCampos>
          <Campo etiqueta="Remito o factura del taller">
            {(p) => (
              <Input
                {...p}
                value={comprobante}
                maxLength={100}
                placeholder="R-0001-00004930"
                onChange={(e) => setComprobante(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Lo que cobró">
            {(p) => (
              <CampoNumero
                {...p}
                step="0.01"
                min="0"
                placeholder="opcional"
                valor={costo}
                onCambio={setCosto}
              />
            )}
          </Campo>
        </GrillaCampos>

        <Nota>
          La orden se cierra y queda en el historial del equipo.{" "}
          {orden.equipoItId
            ? "Si figuraba «En reparación» por este trabajo, vuelve a «En uso», o a «En depósito» si no lo tiene nadie."
            : "Si el equipo figuraba «En reparación» por este trabajo, vuelve a «Operativo»."}
        </Nota>

        {cerrar.error && <MensajeError error={cerrar.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={cerrar.isPending || resolucion.trim() === ""}>
            <Check aria-hidden />
            {cerrar.isPending ? "Cerrando…" : "Volvió: cerrar la orden"}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
