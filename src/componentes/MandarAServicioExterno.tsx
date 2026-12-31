import { Check, Mail, Printer } from 'lucide-react';
import { useState } from 'react';
import { useCrearOrdenTrabajo } from '@/api/ordenesTrabajo';
import { apiRequest } from '@/lib/apiClient';
import { descargarPdfOrdenTrabajo } from '@/lib/pdfOrdenTrabajo';
import type { Equipo } from '@/tipos/equipo';
import { ETIQUETA_TIPO_TRABAJO, TIPOS_TRABAJO } from '@/tipos/ordenTrabajo';
import type { OrdenTrabajo, TipoTrabajo } from '@/tipos/ordenTrabajo';
import type { Proveedor } from '@/tipos/proveedor';
import { AccionesVentana, Campo, CampoCompuesto, CuerpoVentana, Nota } from './Campos';
import { ComboProveedor } from './ComboProveedor';
import { EnviarOrdenTrabajo } from './EnviarOrdenTrabajo';
import { MensajeError } from './Estados';
import { Modal } from './Modal';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import { Textarea } from './ui/textarea';

/**
 * Mandar el equipo a un taller o proveedor de afuera: llenar un tubo,
 * rebobinar una bomba.
 *
 * Abre una orden de trabajo para ese proveedor y baja el PDF, que viaja con
 * el equipo: dice a dónde va, qué hay que hacerle, deja lugar para que el
 * taller anote qué hizo, y tiene las firmas de quién lo entregó y quién lo
 * recibió. Cuando vuelve, se cierra la orden y queda en el historial.
 */
export function MandarAServicioExterno({
  equipo,
  onCerrar,
}: {
  equipo: Equipo;
  onCerrar: () => void;
}) {
  const crear = useCrearOrdenTrabajo();
  const [proveedor, setProveedor] = useState<Proveedor | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipo, setTipo] = useState<TipoTrabajo>('CORRECTIVO');
  const [creada, setCreada] = useState<OrdenTrabajo | null>(null);
  const [errorPdf, setErrorPdf] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const imprimir = async (orden: OrdenTrabajo) => {
    setErrorPdf(false);
    try {
      // La ficha completa del proveedor (dirección, teléfono) va en el papel;
      // si no se puede traer, sale con lo que hay.
      const completo = await apiRequest<Proveedor>(`/proveedores/${orden.proveedorId}`).catch(
        () => proveedor,
      );
      await descargarPdfOrdenTrabajo(orden, { equipo, proveedor: completo });
    } catch {
      setErrorPdf(true);
    }
  };

  const mandar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proveedor) return;
    try {
      const orden = await crear.mutateAsync({
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || undefined,
        tipo,
        equipoId: equipo.id,
        ejecutor: 'EXTERNO',
        proveedorId: proveedor.id,
      });
      setCreada(orden);
      await imprimir(orden);
    } catch {
      // El rechazo se muestra abajo, desde `crear.error`.
    }
  };

  if (creada && enviando) {
    return <EnviarOrdenTrabajo orden={creada} onCerrar={onCerrar} />;
  }

  if (creada) {
    return (
      <Modal titulo="Mandar a servicio externo" abierto onCerrar={onCerrar}>
        <CuerpoVentana>
          <Alert variant="exito" role="status">
            <Check aria-hidden />
            <AlertDescription>
              Orden <strong>{creada.numero}</strong> abierta para{' '}
              <strong>{creada.proveedorNombre ?? proveedor?.nombre}</strong>. Se descargó el PDF:
              imprimilo para que viaje con el equipo y firmen al entregarlo.
            </AlertDescription>
          </Alert>
          {errorPdf && (
            <Alert variant="error">
              <AlertDescription>
                La orden quedó abierta, pero el PDF no se pudo armar. Probá de nuevo.
              </AlertDescription>
            </Alert>
          )}
          <Nota>
            El equipo figura «En reparación» mientras esté afuera. Cuando vuelva, tocá «Volvió del
            taller» en su ficha: se cierra la orden y queda en el historial.
          </Nota>
          <AccionesVentana>
            <Button
              variant="outline"
              className="max-sm:basis-full"
              onClick={() => imprimir(creada)}
            >
              <Printer aria-hidden />
              Descargar el PDF de nuevo
            </Button>
            <Button
              variant="outline"
              className="max-sm:basis-full"
              onClick={() => setEnviando(true)}
            >
              <Mail aria-hidden />
              Mandársela al taller
            </Button>
            <Button className="max-sm:basis-full" onClick={onCerrar}>
              Listo
            </Button>
          </AccionesVentana>
        </CuerpoVentana>
      </Modal>
    );
  }

  return (
    <Modal titulo={`Mandar ${equipo.nombre} a servicio externo`} abierto onCerrar={onCerrar}>
      <CuerpoVentana onEnviar={mandar}>
        <CampoCompuesto etiqueta="¿A qué taller o proveedor va? *">
          <ComboProveedor etiqueta="¿A qué taller o proveedor va?" onCambio={setProveedor} />
        </CampoCompuesto>

        <Campo etiqueta="¿Qué hay que hacerle? *">
          {(p) => (
            <Input
              {...p}
              value={titulo}
              maxLength={200}
              required
              placeholder="Ej: llenar el tubo, bobinado nuevo del motor"
              onChange={(e) => setTitulo(e.target.value)}
            />
          )}
        </Campo>

        <Campo etiqueta="Detalle para el taller (opcional)">
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              value={descripcion}
              maxLength={2000}
              placeholder="Lo que se vio, medidas, qué se probó, para cuándo hace falta"
              onChange={(e) => setDescripcion(e.target.value)}
            />
          )}
        </Campo>

        <Campo etiqueta="Tipo">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoTrabajo)}
            >
              {TIPOS_TRABAJO.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {ETIQUETA_TIPO_TRABAJO[t]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>

        <Nota>
          Se abre una orden de trabajo y se descarga el PDF para imprimir: dice a dónde va el
          equipo, qué hay que hacerle, y tiene lugar para que el taller anote lo que hizo y para las
          firmas de quién lo entrega y quién lo recibe.
        </Nota>

        {crear.error && <MensajeError error={crear.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={crear.isPending || !proveedor || titulo.trim() === ''}
          >
            <Printer aria-hidden />
            {crear.isPending ? 'Abriendo…' : 'Abrir orden e imprimir'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
