import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCategorias } from '@/api/categorias';
import { useEstanterias } from '@/api/estanterias';
import { useAbrirToma, useTomas } from '@/api/inventario';
import { AccionesVentana, Campo, CuerpoVentana, Nota } from '@/componentes/Campos';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from '@/componentes/TablaTarjetas';
import { VARIANTE_ESTADO_TOMA } from '@/componentes/tomaInventario/conteo';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { formatearFecha } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { alcanceDeToma, ETIQUETA_ESTADO_TOMA } from '@/tipos/inventario';

/**
 * Las tomas de inventario: contar lo que hay en el pañol y ajustar el stock.
 *
 * Una toma se abre sobre una categoría, una estantería o todo el pañol; se
 * cuenta desde el celular o con la planilla impresa, y al confirmarla cada
 * diferencia se ajusta.
 */
export function InventarioPage() {
  const puede = usePuede();
  const navegar = useNavigate();
  const { data, isLoading, error } = useTomas();
  const [abriendo, setAbriendo] = useState(false);

  return (
    <>
      <CabeceraPagina
        titulo="Toma de inventario"
        detalle="Contar lo que hay en el pañol y ajustar el stock a lo contado. Se puede hacer por categoría, por estantería o todo junto."
      >
        {puede(P.INVENTARIO_CONTAR) && (
          <Button onClick={() => setAbriendo(true)}>
            <Plus aria-hidden />
            Nueva toma
          </Button>
        )}
      </CabeceraPagina>

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {data && data.length === 0 && (
        <EstadoVacio>Todavía no se hizo ninguna toma de inventario.</EstadoVacio>
      )}

      {data && data.length > 0 && (
        <TablaTarjetas columnas={['Número', 'Qué se cuenta', 'Avance', 'Abierta', 'Estado']}>
          {data.map((t) => (
            <Fila key={t.id} onClick={() => navegar(`/inventario/${t.id}`)}>
              <CeldaTitulo>
                <Link
                  data-slot="numero-toma"
                  to={`/inventario/${t.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {t.numero}
                </Link>
              </CeldaTitulo>
              <Celda etiqueta="Qué se cuenta">{alcanceDeToma(t)}</Celda>
              <Celda etiqueta="Avance">
                {t.contados} de {t.totalRenglones} contados
              </Celda>
              <Celda etiqueta="Abierta">
                {formatearFecha(t.abiertaEn)}
                {t.abiertaPorNombre && (
                  <div className="text-xs text-muted-foreground">{t.abiertaPorNombre}</div>
                )}
              </Celda>
              <Celda etiqueta="Estado">
                <Badge variant={VARIANTE_ESTADO_TOMA[t.estado]}>
                  {ETIQUETA_ESTADO_TOMA[t.estado]}
                </Badge>
              </Celda>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      {abriendo && (
        <NuevaToma
          onCerrar={() => setAbriendo(false)}
          onAbierta={(id) => navegar(`/inventario/${id}`)}
        />
      )}
    </>
  );
}

function NuevaToma({
  onCerrar,
  onAbierta,
}: {
  onCerrar: () => void;
  onAbierta: (id: string) => void;
}) {
  const abrir = useAbrirToma();
  const { data: categorias } = useCategorias();
  const { data: estanterias } = useEstanterias(true);
  const [categoriaId, setCategoriaId] = useState('');
  const [estanteriaId, setEstanteriaId] = useState('');
  const [notas, setNotas] = useState('');

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const toma = await abrir.mutateAsync({
        categoriaId: categoriaId || undefined,
        estanteriaId: estanteriaId || undefined,
        notas: notas.trim() || undefined,
      });
      onAbierta(toma.id);
    } catch {
      // El rechazo se muestra abajo.
    }
  };

  return (
    <Modal titulo="Nueva toma de inventario" abierto onCerrar={onCerrar}>
      <CuerpoVentana onEnviar={enviar}>
        <Nota>
          Elegí qué contar. Sin elegir nada, se cuenta todo el pañol. Se arma la lista de los
          materiales en uso, ordenada por estantería y fila.
        </Nota>
        <Campo etiqueta="Categoría">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              {(categorias ?? []).map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Estantería">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={estanteriaId}
              onChange={(e) => setEstanteriaId(e.target.value)}
            >
              <NativeSelectOption value="">Todas</NativeSelectOption>
              {(estanterias ?? []).map((e) => (
                <NativeSelectOption key={e.id} value={e.id}>
                  {e.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Notas (opcional)">
          {(p) => (
            <Input
              {...p}
              value={notas}
              maxLength={500}
              placeholder="Ej: conteo de fin de mes"
              onChange={(e) => setNotas(e.target.value)}
            />
          )}
        </Campo>
        {abrir.error && <MensajeError error={abrir.error} />}
        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={abrir.isPending}>
            {abrir.isPending ? 'Armando la lista…' : 'Abrir la toma'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
