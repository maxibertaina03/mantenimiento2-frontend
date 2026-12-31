import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useActualizarMaterial, useMaterialConHistorial } from '@/api/materiales';
import { BadgeMovimiento } from '@/componentes/BadgeMovimiento';
import { EquiposDeMaterial } from '@/componentes/EquiposDeMaterial';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { FormularioMaterial } from '@/componentes/FormularioMaterial';
import { FotoMaterial } from '@/componentes/FotoMaterial';
import { Dato, Datos } from '@/componentes/Datos';
import { Modal } from '@/componentes/Modal';
import { CabeceraPagina, TituloSeccion } from '@/componentes/Pagina';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from '@/componentes/TablaTarjetas';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { formatearFecha, formatearFechaSola, formatearNumero } from '@/lib/formato';
import { ETIQUETA_MOTIVO } from '@/tipos/movimiento';
import { useVolverA } from '@/lib/listaEnUrl';
import { P, usePuede } from '@/lib/permisos';
import type { UltimoInventario } from '@/tipos/material';

/** «hoy», «ayer», «hace 12 días»: para ver de un vistazo si está fresco. */
function haceCuanto(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}

/**
 * La última vez que se contó: en una toma (con enlace, si se la puede ver) o
 * con un ajuste a mano.
 */
function UltimoInventarioDato({
  ultimo,
  unidad,
}: {
  ultimo: UltimoInventario | null;
  unidad: string;
}) {
  const puede = usePuede();
  if (!ultimo) return 'Nunca se contó';

  const por = ultimo.porNombre ? ` · ${ultimo.porNombre}` : '';
  let detalle: string;
  if (ultimo.origen === 'AJUSTE') {
    detalle = `Ajuste a mano a ${formatearNumero(ultimo.contado)} ${unidad}${por}`;
  } else if (ultimo.resultado === 'SIN_DIFERENCIA') {
    detalle = `Se contaron ${formatearNumero(ultimo.contado)} ${unidad}, sin diferencia${por}`;
  } else {
    detalle =
      `Se contaron ${formatearNumero(ultimo.contado)} ${unidad}` +
      (ultimo.figuraba !== null ? `, figuraban ${formatearNumero(ultimo.figuraba)}` : '') +
      ` · se ajustó${por}`;
  }

  return (
    <>
      <span className="block">
        {formatearFechaSola(ultimo.fecha)}{' '}
        <span className="text-muted-foreground">({haceCuanto(ultimo.fecha)})</span>
        {ultimo.origen === 'TOMA' && ultimo.tomaId && (
          <>
            {' · '}
            {puede(P.INVENTARIO_VER) ? (
              <Link
                data-slot="enlace"
                className="text-primary underline-offset-4 hover:underline"
                to={`/inventario/${ultimo.tomaId}`}
              >
                {ultimo.tomaNumero}
              </Link>
            ) : (
              ultimo.tomaNumero
            )}
          </>
        )}
      </span>
      <span className="block text-xs text-muted-foreground">{detalle}</span>
    </>
  );
}

export function MaterialDetallePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  // La lista como estaba al entrar (filtro, búsqueda, página), o la lista sola.
  const volverA = useVolverA('/materiales');
  const { data: material, isLoading, error } = useMaterialConHistorial(id);
  const actualizar = useActualizarMaterial(id);
  // La ficha es a donde cae quien escanea el QR del estante: desde acá tiene
  // que poder corregir lo que ve, sin volver al listado a buscarlo.
  const [editando, setEditando] = useState(false);

  if (isLoading) return <Cargando />;
  if (error) return <MensajeError error={error} />;
  if (!material) return null;

  return (
    <>
      <CabeceraPagina
        titulo={material.nombre}
        volver={{ a: volverA, texto: 'Volver a materiales' }}
      >
        <Button
          variant="outline"
          className="bg-card"
          disabled={actualizar.isPending}
          onClick={() => actualizar.mutate({ activo: !material.activo })}
        >
          {material.activo ? 'Sacar de circulación' : 'Volver a poner en uso'}
        </Button>
        <Button variant="outline" className="bg-card" onClick={() => setEditando(true)}>
          <Pencil aria-hidden />
          Editar
        </Button>
        {material.activo && (
          <Button onClick={() => navigate(`/movimientos/nuevo?materialId=${material.id}`)}>
            <Plus aria-hidden />
            Registrar movimiento
          </Button>
        )}
      </CabeceraPagina>

      {!material.activo && (
        <Alert variant="aviso" role="note" className="mb-4">
          <AlertDescription>
            <b>Este material está fuera de circulación.</b> No se puede usar en movimientos ni
            en órdenes de compra nuevas. Su historial se conserva entero y se puede volver a
            poner en uso cuando haga falta.
          </AlertDescription>
        </Alert>
      )}

      {actualizar.error && <MensajeError error={actualizar.error} />}

      <div className="flex flex-col gap-5">
        <Card className="[--card-spacing:--spacing(5)] max-sm:[--card-spacing:--spacing(4)]">
          {/* La foto, al costado; en el celular, abajo de los datos. */}
          <CardContent className="grid items-start gap-5 md:has-data-[slot=foto-material]:grid-cols-[minmax(0,1fr)_16.25rem]">
            <Datos>
              <Dato etiqueta="Stock actual">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-2xl font-bold tracking-tight whitespace-nowrap tabular-nums">
                    {formatearNumero(material.stockActual)} {material.unidad}
                  </span>
                  {material.bajoStock && <Badge variant="peligro">Bajo stock</Badge>}
                </span>
              </Dato>
              <Dato etiqueta="Dónde está">
                {material.estanteriaNombre
                  ? `${material.estanteriaNombre}${material.fila ? ` · fila ${material.fila}` : ''}`
                  : 'Sin ubicar'}
              </Dato>
              <Dato etiqueta="Stock mínimo">{formatearNumero(material.stockMinimo)}</Dato>
              <Dato etiqueta="Categoría">{material.categoriaNombre ?? '—'}</Dato>
              <Dato etiqueta="Unidad">{material.unidad || '—'}</Dato>
              <Dato etiqueta="Último inventario">
                <UltimoInventarioDato ultimo={material.ultimoInventario} unidad={material.unidad} />
              </Dato>
              <Dato etiqueta="Notas">{material.notas}</Dato>
            </Datos>
            <FotoMaterial material={material} />
          </CardContent>
        </Card>

        <EquiposDeMaterial materialId={material.id} unidad={material.unidad} />

        <section className="flex flex-col gap-3">
          <TituloSeccion nivel={2}>Historial de movimientos</TituloSeccion>
          {material.movimientos.length === 0 ? (
            <EstadoVacio>Este material no tiene movimientos todavía.</EstadoVacio>
          ) : (
            <TablaTarjetas
              columnas={['Fecha', 'Tipo', 'Motivo', 'Cantidad', 'Referencia', 'Notas']}
            >
              {material.movimientos.map((m) => (
                <Fila key={m.id}>
                  <CeldaTitulo className="font-normal tarjeta:font-semibold">
                    {formatearFecha(m.fecha)}
                  </CeldaTitulo>
                  <Celda etiqueta="Tipo">
                    <BadgeMovimiento tipo={m.tipo} />
                  </Celda>
                  <Celda etiqueta="Motivo">{ETIQUETA_MOTIVO[m.motivo] ?? m.motivo}</Celda>
                  <Celda etiqueta="Cantidad" className="font-semibold tabular-nums">
                    {formatearNumero(m.cantidad)}
                  </Celda>
                  <Celda etiqueta="Referencia">{m.referenciaTrabajo ?? '—'}</Celda>
                  <Celda etiqueta="Notas">{m.notas ?? '—'}</Celda>
                </Fila>
              ))}
            </TablaTarjetas>
          )}
        </section>
      </div>

      {editando && (
        <Modal titulo={`Editar ${material.nombre}`} abierto onCerrar={() => setEditando(false)}>
          <FormularioMaterial material={material} onListo={() => setEditando(false)} />
        </Modal>
      )}
    </>
  );
}
