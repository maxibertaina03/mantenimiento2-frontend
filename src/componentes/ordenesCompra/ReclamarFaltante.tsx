import { Check, Mail, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  clavesOrdenes,
  useConfiguracionEnvio,
  useReclamarPorCorreo,
  useRegistrarReclamoWhatsapp,
} from '@/api/ordenesCompra';
import { Acciones, AccionesVentana, CuerpoVentana, Nota } from '@/componentes/Campos';
import { ContactoProveedor } from '@/componentes/ContactoProveedor';
import { Lista, Renglon } from '@/componentes/Datos';
import { MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { TituloSeccion } from '@/componentes/Pagina';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { ApiError } from '@/lib/apiClient';
import {
  aNumeroWhatsapp,
  armarReclamo,
  enlaceWhatsappReclamo,
  esEmailValido,
} from '@/lib/envioOrden';
import { formatearNumero } from '@/lib/formato';
import { nombreDelRenglon } from '@/tipos/ordenCompra';
import type { OrdenCompra } from '@/tipos/ordenCompra';

/**
 * Reclamarle al proveedor lo que falta entregar de una orden.
 *
 * Igual que mandar la orden: el correo sale desde el servidor (solo con lo
 * pendiente, sin PDF), y WhatsApp abre el chat con el texto escrito. Los dos
 * quedan registrados en los envíos de la orden como reclamo, para poder
 * contestar después «¿ya se lo reclamamos?».
 */
export function ReclamarFaltante({
  orden,
  onCerrar,
}: {
  orden: OrdenCompra;
  onCerrar: () => void;
}) {
  const qc = useQueryClient();
  const { data: config } = useConfiguracionEnvio();
  const reclamarCorreo = useReclamarPorCorreo();
  const registrarWhatsapp = useRegistrarReclamoWhatsapp();
  const [enviadoA, setEnviadoA] = useState<string[] | null>(null);
  const [sinCorreo, setSinCorreo] = useState(false);
  const [abiertoWhatsapp, setAbiertoWhatsapp] = useState(false);

  const pendientes = orden.renglones.filter((r) => r.pendiente > 0);
  const tieneEmail = esEmailValido(orden.proveedorEmail);
  const urlWhatsapp = enlaceWhatsappReclamo(orden, orden.proveedorTelefono);
  const numero = aNumeroWhatsapp(orden.proveedorTelefono);

  const porCorreo = async () => {
    try {
      const res = await reclamarCorreo.mutateAsync(orden.id);
      setEnviadoA([...res.para, ...res.copia]);
    } catch (error) {
      // 503: el servidor no tiene el correo configurado. Queda WhatsApp.
      if (error instanceof ApiError && error.statusCode === 503) setSinCorreo(true);
    }
  };

  const porWhatsapp = async () => {
    if (!urlWhatsapp || !numero) return;
    window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
    setAbiertoWhatsapp(true);
    try {
      await registrarWhatsapp.mutateAsync({ id: orden.id, numero });
    } catch {
      // El chat ya se abrió: el error de registro se muestra abajo.
    }
  };

  return (
    <Modal titulo={`Reclamar lo que falta de ${orden.numero}`} abierto onCerrar={onCerrar}>
      <CuerpoVentana>
        <div className="flex flex-col gap-1">
          <Nota className="text-foreground">
            A <strong>{orden.proveedorNombre ?? 'el proveedor'}</strong> le falta entregar:
          </Nota>
          <Lista>
            {pendientes.map((r) => (
              <Renglon key={r.id} className="block wrap-anywhere">
                {nombreDelRenglon(r) ?? 'Material'} —{' '}
                <strong>
                  {formatearNumero(r.pendiente)} {r.unidad ?? ''}
                </strong>
              </Renglon>
            ))}
          </Lista>
        </div>

        <ContactoProveedor
          proveedorId={orden.proveedorId}
          nombre={orden.proveedorNombre}
          email={orden.proveedorEmail}
          telefono={orden.proveedorTelefono}
          onGuardado={() => qc.invalidateQueries({ queryKey: clavesOrdenes.base })}
        />

        <TituloSeccion>Correo</TituloSeccion>
        {enviadoA ? (
          <Alert variant="exito" role="status">
            <Check aria-hidden />
            <AlertDescription>
              Reclamo enviado a {enviadoA.join(', ')}. Quedó registrado en los envíos de la orden.
            </AlertDescription>
          </Alert>
        ) : sinCorreo ? (
          <Alert variant="aviso">
            <AlertDescription>
              El envío automático de correo no está configurado en el servidor. Reclamale por
              WhatsApp.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <Nota>
              {tieneEmail || config?.mailAdministracion
                ? 'Sale desde el sistema con la lista de lo que falta. Si el proveedor responde, la respuesta te llega a vos.'
                : 'El proveedor no tiene correo cargado. Cargáselo arriba, o reclamale por WhatsApp.'}
            </Nota>
            <Acciones className="justify-start">
              <Button
                onClick={porCorreo}
                disabled={reclamarCorreo.isPending || !(tieneEmail || config?.mailAdministracion)}
              >
                <Mail aria-hidden />
                {reclamarCorreo.isPending ? 'Enviando…' : 'Reclamar por correo'}
              </Button>
            </Acciones>
            {reclamarCorreo.error && !sinCorreo && <MensajeError error={reclamarCorreo.error} />}
          </>
        )}

        <TituloSeccion>WhatsApp</TituloSeccion>
        <Nota>
          Abre el chat con el reclamo escrito; tocá enviar. Queda registrado apenas se abre.
        </Nota>
        <Acciones className="justify-start">
          <Button
            onClick={porWhatsapp}
            disabled={!urlWhatsapp || registrarWhatsapp.isPending}
            title={urlWhatsapp ? undefined : 'El proveedor no tiene un celular cargado'}
          >
            <MessageCircle aria-hidden />
            Reclamar por WhatsApp
          </Button>
        </Acciones>
        {!urlWhatsapp && (
          <Nota>
            {orden.proveedorTelefono
              ? `El teléfono cargado («${orden.proveedorTelefono}») no parece un celular: corregilo arriba.`
              : 'El proveedor no tiene celular cargado: cargáselo con el botón de arriba.'}
          </Nota>
        )}
        {abiertoWhatsapp && !registrarWhatsapp.error && (
          <Nota role="status" className="flex items-center gap-1.5 text-exito">
            <Check className="size-4 shrink-0" aria-hidden /> Reclamo por WhatsApp registrado.
          </Nota>
        )}
        {registrarWhatsapp.error && <MensajeError error={registrarWhatsapp.error} />}

        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground max-sm:py-3">
            Ver el texto del reclamo
          </summary>
          <pre className="mt-2 rounded-lg bg-muted px-3 py-2.5 font-sans text-sm whitespace-pre-wrap wrap-anywhere">
            {armarReclamo(orden).cuerpo}
          </pre>
        </details>

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
