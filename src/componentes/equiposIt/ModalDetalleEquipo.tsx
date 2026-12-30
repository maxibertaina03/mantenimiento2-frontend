import { Pencil } from 'lucide-react';
import { useAsignacionesEquipo, useEliminarEquipo } from '@/api/equiposIt';
import { CredencialesDelEquipo } from '@/componentes/CredencialesDelEquipo';
import { TrabajosDelEquipo } from '@/componentes/TrabajosDelEquipo';
import { AccionesVentana, CuerpoVentana, Nota } from '@/componentes/Campos';
import { Dato, Datos } from '@/componentes/Datos';
import { Cargando, MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { TituloSeccion } from '@/componentes/Pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { formatearFecha, formatearFechaSola } from '@/lib/formato';
import { ETIQUETA_ACCESO, ETIQUETA_ESTADO } from '@/tipos/equipoIt';
import type { EquipoIt } from '@/tipos/equipoIt';
import { confirmar } from '@/lib/confirmar';
import { nombreDelEquipo } from './comun';

export function ModalDetalleEquipo({
  equipo,
  alCerrar,
  alEditar,
}: {
  equipo: EquipoIt;
  alCerrar: () => void;
  alEditar: () => void;
}) {
  const { data: historial, isLoading, error } = useAsignacionesEquipo(equipo.id);
  const eliminar = useEliminarEquipo();

  const borrar = async () => {
    const seguir = await confirmar({
      titulo: `¿Eliminar ${nombreDelEquipo(equipo)}?`,
      detalle: 'Esta acción no se deshace.',
      aceptar: 'Eliminar',
      peligro: true,
    });
    if (!seguir) return;
    await eliminar.mutateAsync(equipo.id);
    alCerrar();
  };

  return (
    <Modal titulo={nombreDelEquipo(equipo)} abierto tamano="ancho" onCerrar={alCerrar}>
      <CuerpoVentana>
        <Datos>
          <Dato etiqueta="Código interno">{equipo.codigoInterno}</Dato>
          <Dato etiqueta="Tipo">{equipo.tipoNombre}</Dato>
          <Dato etiqueta="Estado">{ETIQUETA_ESTADO[equipo.estado]}</Dato>
          <Dato etiqueta="Nº de serie">{equipo.numeroSerie}</Dato>
          <Dato etiqueta="Marca">{equipo.marcaNombre}</Dato>
          <Dato etiqueta="Modelo">{equipo.modeloNombre}</Dato>
          <Dato etiqueta="Ubicación">{equipo.ubicacionNombre}</Dato>
          <Dato etiqueta="Responsable">{equipo.responsableNombre ?? 'Depósito'}</Dato>
        </Datos>

        {(equipo.procesador || equipo.memoriaRamGb || equipo.discoCapacidadGb) && (
          <>
            <TituloSeccion>Especificaciones</TituloSeccion>
            <Datos>
              <Dato etiqueta="Procesador">{equipo.procesador}</Dato>
              <Dato etiqueta="Memoria RAM">
                {equipo.memoriaRamGb ? `${equipo.memoriaRamGb} GB` : null}
              </Dato>
              <Dato etiqueta="Disco">
                {equipo.discoCapacidadGb
                    ? `${equipo.discoCapacidadGb} GB ${equipo.discoTipo ?? ''}`.trim()
                    : null}
              </Dato>
              <Dato etiqueta="Sistema operativo">{equipo.sistemaOperativo}</Dato>
            </Datos>
          </>
        )}

        {(equipo.direccionIp || equipo.nombreEnRed || equipo.accesoRemoto !== 'NINGUNO') && (
          <>
            <TituloSeccion>Red y acceso remoto</TituloSeccion>
            <Datos>
              <Dato etiqueta="Dirección IP">{equipo.direccionIp}</Dato>
              <Dato etiqueta="Dirección MAC">{equipo.direccionMac}</Dato>
              <Dato etiqueta="Nombre en la red">{equipo.nombreEnRed}</Dato>
              <Dato etiqueta="Acceso remoto">{ETIQUETA_ACCESO[equipo.accesoRemoto]}</Dato>
              <Dato etiqueta="ID de acceso">{equipo.accesoRemotoId}</Dato>
            </Datos>
          </>
        )}

        {(equipo.proveedorNombre || equipo.fechaCompra || equipo.garantiaHasta || equipo.compra) && (
          <>
            <TituloSeccion>Compra</TituloSeccion>
            <Datos>
              <Dato etiqueta="Proveedor">{equipo.proveedorNombre}</Dato>
              <Dato etiqueta="Orden de compra">
                {equipo.compra ? `Comprado en la ${equipo.compra.numero}` : null}
              </Dato>
              <Dato etiqueta="Fecha de compra">
                {equipo.fechaCompra ? formatearFechaSola(equipo.fechaCompra) : null}
              </Dato>
              <Dato etiqueta="Garantía hasta">
                {equipo.garantiaHasta
                    ? `${formatearFechaSola(equipo.garantiaHasta)}${equipo.garantiaVencida ? ' (vencida)' : ''}`
                    : null}
              </Dato>
            </Datos>
          </>
        )}

        {equipo.notas && (
          <>
            <TituloSeccion>Notas</TituloSeccion>
            <Nota className="whitespace-pre-line">{equipo.notas}</Nota>
          </>
        )}

        <TituloSeccion>Quién tuvo este equipo</TituloSeccion>
        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}
        {historial?.length === 0 && <Nota>Sin movimientos registrados.</Nota>}
        {!!historial?.length && (
          <ul data-slot="historial" className="grid gap-3">
            {historial.map((a) => (
              <li key={a.id} data-slot="paso" className="border-l-3 pl-3 text-sm">
                <span className="flex items-center gap-2">
                  <strong>{a.responsableNombre ?? 'Depósito'}</strong>
                  {a.vigente && <Badge variant="exito">Actual</Badge>}
                </span>
                <span className="block text-muted-foreground">
                  Desde {formatearFecha(a.desde)}
                  {a.hasta ? ` hasta ${formatearFecha(a.hasta)}` : ''}
                  {a.motivo ? ` · ${a.motivo}` : ''}
                  {a.registradoPorNombre ? ` · registró ${a.registradoPorNombre}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Muchas de estas maquinas tienen clave de ingreso: el inicio de
            sesion de la PC, el acceso a una grabadora. Aca se ven las que le
            pertenecen, que es donde alguien parado frente al equipo las va a
            buscar. Desde aca se ven (el pedido queda registrado igual que
            en el baul) y se cargan nuevas, con el equipo ya elegido. */}
        <CredencialesDelEquipo equipoItId={equipo.id} equipoNombre={nombreDelEquipo(equipo)} />

        {/* Las limpiezas, las actualizaciones de software y los arreglos: lo
            mismo que se anota de una máquina de planta, con el mismo módulo.
            Una PC formateada dos veces en un mes es un dato que solo aparece si
            queda escrito en algún lado. Un equipo dado de baja no recibe
            trabajos nuevos: el historial queda como está. */}
        <TrabajosDelEquipo
          equipoItId={equipo.id}
          equipoNombre={nombreDelEquipo(equipo)}
          permiteNuevos={equipo.estado !== 'DADO_DE_BAJA'}
        />

        {eliminar.error && <MensajeError error={eliminar.error} />}

        <AccionesVentana>
          <Button
            variant="destructive"
            className="sm:mr-auto"
            disabled={eliminar.isPending}
            onClick={borrar}
          >
            Eliminar
          </Button>
          <Button variant="outline" onClick={alCerrar}>
            Cerrar
          </Button>
          <Button onClick={alEditar}>
            <Pencil aria-hidden />
            Editar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
