import { MapPin, Pencil, Plus, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useAgregarRepuesto,
  useCambiarRepuesto,
  useQuitarRepuesto,
  useRepuestos,
} from '@/api/equipos';
import { formatearNumero } from '@/lib/formato';
import { P, usePuede } from '@/lib/permisos';
import { stockDeRepuesto } from '@/lib/stockDeRepuesto';
import type { Equipo, RepuestoEquipo } from '@/tipos/equipo';
import type { Material } from '@/tipos/material';
import { confirmar } from '@/lib/confirmar';
import { CampoNumero } from './CampoNumero';
import { Acciones, Campo, CampoCompuesto, GrillaCampos, Nota, Recuadro } from './Campos';
import { ComboMaterial } from './ComboMaterial';
import { StockDelRepuesto } from './equipos/Insignias';
import { Cargando, MensajeError } from './Estados';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';

/**
 * Los repuestos de la máquina: qué materiales del pañol lleva.
 *
 * Es para el día que se rompe: abrir la ficha y ver qué ir a buscar, si hay y
 * dónde está, sin revolver el historial. No mueve stock; lo que se usa en una
 * reparación sigue saliendo por la orden de trabajo.
 */
export function RepuestosEquipo({ equipo }: { equipo: Equipo }) {
  const puede = usePuede();
  const puedeEditar = puede(P.EQUIPOS_EDITAR) && equipo.estado !== 'DADO_DE_BAJA';
  const repuestos = useRepuestos(equipo.id);
  const agregar = useAgregarRepuesto(equipo.id);
  const quitar = useQuitarRepuesto(equipo.id);

  const [agregando, setAgregando] = useState(false);
  const [material, setMaterial] = useState<Material | null>(null);
  const [cantidad, setCantidad] = useState<number | undefined>(undefined);
  const [notas, setNotas] = useState('');
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const lista = repuestos.data ?? [];
  const sinStock = lista.filter((r) => stockDeRepuesto(r).clase === 'sin').length;
  const porReponer = lista.filter((r) => stockDeRepuesto(r).clase === 'bajo').length;
  const yaEsta = material !== null && lista.some((r) => r.materialId === material.id);

  const cerrarAlta = () => {
    setAgregando(false);
    setMaterial(null);
    setCantidad(undefined);
    setNotas('');
    agregar.reset();
  };

  const confirmarAlta = async () => {
    if (!material) return;
    await agregar.mutateAsync({
      materialId: material.id,
      cantidad: cantidad ?? null,
      notas: notas.trim() || null,
    });
    cerrarAlta();
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloSeccion>Repuestos{lista.length > 0 ? ` (${lista.length})` : ''}</TituloSeccion>
        {puedeEditar && !agregando && (
          <Button className="max-sm:h-11" onClick={() => setAgregando(true)}>
            <Plus aria-hidden />
            Agregar repuesto
          </Button>
        )}
      </div>

      {(sinStock > 0 || porReponer > 0) && (
        <p
          data-slot="aviso-repuestos"
          className="flex items-center gap-2 text-sm text-(--alerta-texto)"
        >
          <TriangleAlert className="size-4 flex-none" aria-hidden />
          <span>
            {[
              sinStock > 0 ? `${sinStock} sin stock` : null,
              porReponer > 0 ? `${porReponer} con poco stock` : null,
            ]
              .filter(Boolean)
              .join(' · ')}{' '}
            en el pañol
          </span>
        </p>
      )}

      {agregando && (
        <Recuadro>
          <CampoCompuesto etiqueta={`¿Qué material del pañol lleva «${equipo.nombre}»?`}>
            <ComboMaterial
              materialId=""
              etiqueta={`¿Qué material del pañol lleva «${equipo.nombre}»?`}
              onCambio={setMaterial}
              enfocarAlMontar
            />
          </CampoCompuesto>
          {yaEsta && (
            <Alert variant="error">
              <AlertDescription>
                Ya está en la lista. Si lleva más de uno, cambiá la cantidad con el lápiz.
              </AlertDescription>
            </Alert>
          )}
          <GrillaCampos>
            <Campo etiqueta="¿Cuántos lleva? (opcional)">
              {(p) => (
                <CampoNumero
                  {...p}
                  step="0.001"
                  min="0.001"
                  placeholder="Ej: 2"
                  valor={cantidad}
                  onCambio={setCantidad}
                />
              )}
            </Campo>
            <Campo etiqueta="Nota (opcional)">
              {(p) => (
                <Input
                  {...p}
                  maxLength={200}
                  value={notas}
                  placeholder="Ej: lado motor, el de la tapa"
                  onChange={(e) => setNotas(e.target.value)}
                />
              )}
            </Campo>
          </GrillaCampos>
          {agregar.error && <MensajeError error={agregar.error} />}
          <Acciones>
            <Button variant="outline" className="bg-card" onClick={cerrarAlta}>
              Cancelar
            </Button>
            <Button
              className="h-auto min-h-9 py-1.5 whitespace-normal max-sm:h-auto! max-sm:min-h-11"
              disabled={!material || yaEsta || agregar.isPending}
              onClick={confirmarAlta}
            >
              {agregar.isPending
                ? 'Agregando…'
                : material
                  ? `Agregar «${material.nombre}»`
                  : 'Elegí el material'}
            </Button>
          </Acciones>
        </Recuadro>
      )}

      {repuestos.isLoading && <Cargando />}
      {repuestos.error && <MensajeError error={repuestos.error} />}
      {quitar.error && <MensajeError error={quitar.error} />}

      {repuestos.data && lista.length === 0 && !agregando && (
        <Nota>
          Todavía no tiene repuestos cargados. Sumá los materiales del pañol que lleva esta máquina:
          el día que se rompa, vas a saber qué buscar y si hay.
        </Nota>
      )}

      {lista.length > 0 && (
        <ul data-slot="repuestos" className="grid gap-2">
          {lista.map((r) =>
            editandoId === r.id ? (
              <EditarRepuesto
                key={r.id}
                equipoId={equipo.id}
                repuesto={r}
                onListo={() => setEditandoId(null)}
              />
            ) : (
              <FilaRepuesto
                key={r.id}
                repuesto={r}
                puedeEditar={puedeEditar}
                ocupado={quitar.isPending}
                onEditar={() => setEditandoId(r.id)}
                onQuitar={async () => {
                  if (await confirmar({
                    titulo: `¿Sacar «${r.materialNombre}» de los repuestos de ${equipo.nombre}?`,
                    aceptar: 'Sacar',
                    peligro: true,
                  })) {
                    quitar.mutate(r.id);
                  }
                }}
              />
            ),
          )}
        </ul>
      )}
    </>
  );
}

function FilaRepuesto({
  repuesto: r,
  puedeEditar,
  ocupado,
  onEditar,
  onQuitar,
}: {
  repuesto: RepuestoEquipo;
  puedeEditar: boolean;
  ocupado: boolean;
  onEditar: () => void;
  onQuitar: () => void;
}) {
  const stock = stockDeRepuesto(r);
  const detalle = [
    r.cantidad !== null ? `Lleva ${formatearNumero(r.cantidad)}${r.unidad ? ` ${r.unidad}` : ''}` : null,
    r.notas,
  ].filter(Boolean);

  return (
    <li
      data-slot="repuesto"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2.5"
    >
      <div className="min-w-0 flex-1 text-sm max-sm:basis-full">
        <Link
          data-slot="enlace"
          to={`/materiales/${r.materialId}`}
          className="font-semibold wrap-anywhere underline-offset-4 celular:inline-flex celular:min-h-11 celular:items-center hover:text-primary hover:underline"
        >
          {r.materialNombre}
        </Link>
        {detalle.length > 0 && <div className="text-xs">{detalle.join(' · ')}</div>}
        {r.ubicacion && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3.5 flex-none" aria-hidden />
            <span>{r.ubicacion}</span>
          </div>
        )}
      </div>
      <StockDelRepuesto {...stock} />
      {puedeEditar && (
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground max-sm:size-11"
            title="Cambiar cantidad o nota"
            aria-label={`Cambiar ${r.materialNombre}`}
            onClick={onEditar}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            variant="destructive"
            size="icon"
            className="bg-transparent text-muted-foreground hover:text-destructive max-sm:size-11"
            title="Sacar de la lista"
            aria-label={`Sacar ${r.materialNombre}`}
            disabled={ocupado}
            onClick={onQuitar}
          >
            <X aria-hidden />
          </Button>
        </div>
      )}
    </li>
  );
}

function EditarRepuesto({
  equipoId,
  repuesto,
  onListo,
}: {
  equipoId: string;
  repuesto: RepuestoEquipo;
  onListo: () => void;
}) {
  const cambiar = useCambiarRepuesto(equipoId);
  const [cantidad, setCantidad] = useState<number | undefined>(repuesto.cantidad ?? undefined);
  const [notas, setNotas] = useState(repuesto.notas ?? '');

  const guardar = async () => {
    await cambiar.mutateAsync({
      repuestoId: repuesto.id,
      cantidad: cantidad ?? null,
      notas: notas.trim() || null,
    });
    onListo();
  };

  return (
    <li data-slot="repuesto">
      <Recuadro>
        <strong className="text-sm wrap-anywhere">{repuesto.materialNombre}</strong>
        <GrillaCampos>
          <Campo etiqueta="¿Cuántos lleva?">
            {(p) => (
              <CampoNumero
                {...p}
                step="0.001"
                min="0.001"
                placeholder="Vacío: no se dice"
                valor={cantidad}
                onCambio={setCantidad}
              />
            )}
          </Campo>
          <Campo etiqueta="Nota">
            {(p) => (
              <Input
                {...p}
                maxLength={200}
                value={notas}
                placeholder="Ej: lado motor"
                onChange={(e) => setNotas(e.target.value)}
              />
            )}
          </Campo>
        </GrillaCampos>
        {cambiar.error && <MensajeError error={cambiar.error} />}
        <Acciones>
          <Button variant="outline" className="bg-card" onClick={onListo}>
            Cancelar
          </Button>
          <Button disabled={cambiar.isPending} onClick={guardar}>
            {cambiar.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
        </Acciones>
      </Recuadro>
    </li>
  );
}
