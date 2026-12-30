import { Check, Mail, MessageCircle, Printer } from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  clavesOrdenes,
  useConfiguracionEnvio,
  useEnviarOrdenPorCorreo,
  useEnviosDeOrden,
  useRegistrarEnvioWhatsapp,
} from '@/api/ordenesCompra';
import { ApiError } from '@/lib/apiClient';
import { aNumeroWhatsapp, enlaceCorreo, enlaceWhatsapp, esEmailValido } from '@/lib/envioOrden';
import { descargarPdfOrdenCompra, pdfOrdenComoBase64 } from '@/lib/pdfOrdenCompra';
import { Acciones, AccionesVentana, CuerpoVentana, Nota } from './Campos';
import { ContactoProveedor } from './ContactoProveedor';
import { Dato, Datos } from './Datos';
import { MensajeError } from './Estados';
import { ListaEnvios } from './ListaEnvios';
import { Modal } from './Modal';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button, buttonVariants } from './ui/button';
import type { OrdenCompra } from '@/tipos/ordenCompra';

/**
 * Envío de una orden ya impresa.
 *
 * El correo lo manda el servidor, con el PDF adjunto. WhatsApp no: ni la API de
 * WhatsApp ni un `mailto:` permiten adjuntar archivos desde el navegador, así
 * que ahí el sistema abre el chat con el texto escrito y la persona toca enviar
 * y adjunta el PDF.
 *
 * Los dos caminos dejan constancia y emiten la orden. Que "se mandó" signifique
 * lo mismo en los dos es lo que permite contestar después "¿ya se la mandamos?"
 * sin buscar en la casilla de quien la haya mandado.
 *
 * Si el servidor no tiene el correo configurado (responde 503), la pantalla cae
 * al envío manual en vez de dejar a alguien sin poder mandar la orden.
 */
export function EnviarOrden({ orden, onCerrar }: { orden: OrdenCompra; onCerrar: () => void }) {
  const qc = useQueryClient();
  const { data: config } = useConfiguracionEnvio();
  const { data: envios } = useEnviosDeOrden(orden.id);

  const tieneEmail = esEmailValido(orden.proveedorEmail);
  const urlWhatsapp = enlaceWhatsapp(orden, orden.proveedorTelefono);
  const numeroProveedor = aNumeroWhatsapp(orden.proveedorTelefono);
  const urlWhatsappAdmin = enlaceWhatsapp(orden, config?.whatsappAdministracion);
  const numeroAdmin = aNumeroWhatsapp(config?.whatsappAdministracion);
  const urlCorreoManual = enlaceCorreo(orden, orden.proveedorEmail, config?.mailAdministracion);

  // Sin correo del proveedor y sin copia interna no hay destinatario. El
  // servidor lo rechaza igual; esto evita ofrecer un botón que no puede andar.
  const hayDondeMandar = tieneEmail || Boolean(config?.mailAdministracion);

  const enviar = useEnviarOrdenPorCorreo();
  const registrarWhatsapp = useRegistrarEnvioWhatsapp();
  const [enviado, setEnviado] = useState<{ para: string[]; copia: string[] } | null>(null);
  const [sinSmtp, setSinSmtp] = useState(false);

  /** Refresca la orden mostrada: mandarla la emite y deja de ser editable. */
  const refrescar = () => qc.invalidateQueries({ queryKey: clavesOrdenes.base });

  const enviarPorCorreo = async () => {
    try {
      const pdfBase64 = await pdfOrdenComoBase64(orden);
      const res = await enviar.mutateAsync({ id: orden.id, pdfBase64 });
      setEnviado({ para: res.para, copia: res.copia });
    } catch (error) {
      // 503 = el servidor no tiene el correo configurado. No es un fallo del
      // usuario ni algo para reintentar: hay que mandarlo a mano.
      if (error instanceof ApiError && error.statusCode === 503) setSinSmtp(true);
    }
  };

  /**
   * Abre el chat y deja constancia.
   *
   * Se registra al abrir, que es lo último que el sistema llega a ver: WhatsApp
   * no le avisa a nadie si la persona después no manda. Queda deliberadamente
   * optimista, porque lo contrario —no registrar nada— deja la orden editable
   * después de que el proveedor la recibió, que es bastante peor.
   */
  const abrirWhatsapp = async (url: string, numero: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    try {
      await registrarWhatsapp.mutateAsync({ id: orden.id, numero });
    } catch {
      // Si no se pudo registrar, el chat ya se abrió igual: no tiene sentido
      // frenar a nadie por eso. El error se muestra abajo.
    }
  };

  return (
    <Modal titulo={`Enviar ${orden.numero}`} abierto onCerrar={onCerrar}>
      <CuerpoVentana>
        {enviado ? (
          <Alert variant="exito" role="status">
            <Check aria-hidden />
            <AlertDescription>
              <strong>Orden enviada</strong> a {enviado.para.join(', ')}
              {enviado.copia.length > 0 && <>, con copia a {enviado.copia.join(', ')}</>}, con el
              PDF adjunto. La orden quedó <strong>emitida</strong>.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <Datos enColumna>
              <Dato etiqueta="Proveedor">{orden.proveedorNombre ?? '—'}</Dato>
              <Dato etiqueta="Correo del proveedor">
                {tieneEmail ? orden.proveedorEmail : 'Sin correo cargado'}
              </Dato>
              <Dato etiqueta="Teléfono">{orden.proveedorTelefono || 'Sin teléfono cargado'}</Dato>
              <Dato etiqueta="Copia interna">{config?.mailAdministracion}</Dato>
            </Datos>

            <ContactoProveedor
              proveedorId={orden.proveedorId}
              nombre={orden.proveedorNombre}
              email={orden.proveedorEmail}
              telefono={orden.proveedorTelefono}
              onGuardado={refrescar}
            />
          </>
        )}

        {envios && envios.length > 0 && (
          <>
            <TituloSeccion>Ya se mandó</TituloSeccion>
            <ListaEnvios envios={envios} />
          </>
        )}

        {!enviado && (
          <>
            <TituloSeccion>Correo</TituloSeccion>
            {sinSmtp ? (
              <>
                <Alert variant="aviso">
                  <AlertDescription>
                    El envío automático no está configurado en el servidor. Podés mandarla desde tu
                    correo, pero <strong>acordate de adjuntar el PDF</strong>.
                  </AlertDescription>
                </Alert>
                <Acciones className="justify-start">
                  <a data-slot="button" className={buttonVariants()} href={urlCorreoManual}>
                    <Mail aria-hidden />
                    Abrir mi correo
                  </a>
                  <Button variant="outline" onClick={() => descargarPdfOrdenCompra(orden)}>
                    <Printer aria-hidden />
                    Descargar el PDF
                  </Button>
                </Acciones>
              </>
            ) : (
              <>
                <Nota>
                  {tieneEmail ? (
                    <>
                      Sale desde el sistema con el PDF adjunto a{' '}
                      <strong>{orden.proveedorEmail}</strong>
                      {config?.mailAdministracion ? ', con copia interna.' : '.'} Si el proveedor
                      responde, la respuesta te llega a vos.
                    </>
                  ) : config?.mailAdministracion ? (
                    <>
                      El proveedor no tiene correo cargado, así que la orden va a la casilla
                      interna. Cargáselo arriba y sale directo.
                    </>
                  ) : (
                    <>
                      <strong>El proveedor no tiene correo cargado</strong>, así que no hay a
                      dónde mandarla. Cargáselo arriba, o mandásela por WhatsApp.
                    </>
                  )}
                </Nota>
                <Acciones className="justify-start">
                  <Button
                    onClick={enviarPorCorreo}
                    disabled={enviar.isPending || !hayDondeMandar}
                    title={
                      hayDondeMandar ? undefined : 'No hay ninguna dirección a la que mandarla'
                    }
                  >
                    <Mail aria-hidden />
                    {enviar.isPending ? 'Enviando…' : 'Enviar por correo'}
                  </Button>
                </Acciones>
                {enviar.error && !sinSmtp && <MensajeError error={enviar.error} />}
              </>
            )}
          </>
        )}

        <TituloSeccion>WhatsApp</TituloSeccion>
        <Nota>
          Abre el chat con el mensaje escrito. <strong>Tocá enviar y adjuntá el PDF</strong>:
          WhatsApp no permite adjuntar archivos desde el navegador. La orden queda registrada como
          enviada apenas se abre el chat.
        </Nota>

        <Acciones className="justify-start">
          {urlWhatsapp && numeroProveedor ? (
            <Button
              onClick={() => abrirWhatsapp(urlWhatsapp, numeroProveedor)}
              disabled={registrarWhatsapp.isPending}
            >
              <MessageCircle aria-hidden />
              Al proveedor
            </Button>
          ) : (
            <Button variant="outline" disabled title="El proveedor no tiene teléfono cargado">
              <MessageCircle aria-hidden />
              Al proveedor
            </Button>
          )}

          {urlWhatsappAdmin && numeroAdmin && (
            <Button
              variant="outline"
              onClick={() => abrirWhatsapp(urlWhatsappAdmin, numeroAdmin)}
              disabled={registrarWhatsapp.isPending}
            >
              <MessageCircle aria-hidden />
              A administración
            </Button>
          )}

          <Button variant="outline" onClick={() => descargarPdfOrdenCompra(orden)}>
            <Printer aria-hidden />
            Descargar el PDF
          </Button>
        </Acciones>

        {registrarWhatsapp.error && <MensajeError error={registrarWhatsapp.error} />}

        {!urlWhatsapp && orden.proveedorTelefono && (
          <Nota>
            El teléfono cargado («{orden.proveedorTelefono}») no parece un número de celular
            válido, así que no se puede armar el enlace de WhatsApp.
          </Nota>
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            {enviado ? 'Listo' : 'Cerrar'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
