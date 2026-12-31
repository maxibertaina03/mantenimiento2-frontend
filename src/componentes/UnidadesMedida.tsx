import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarUnidad,
  useCrearUnidad,
  useEliminarUnidad,
  useUnidadesMedida,
} from '@/api/unidadesMedida';
import { useAsignarUnidadMasiva, useMaterialesSinUnidad } from '@/api/materiales';
import { AccionesFila } from './AccionesFila';
import { Acciones, AccionesVentana, Campo, CuerpoVentana, Nota } from './Campos';
import { CampoNumero } from './CampoNumero';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Celda, CeldaAcciones, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import type { UnidadMedida } from '@/tipos/unidadMedida';
import { confirmar } from '@/lib/confirmar';

/**
 * Administración del catálogo de unidades de medida.
 *
 * La unidad dejó de ser texto libre: antes cada uno escribía la suya y "lt",
 * "Lt" y "litros" terminaban siendo tres unidades distintas, así que cualquier
 * reporte que agrupe por unidad daba números que no cierran.
 */
export function UnidadesMedida({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { data: unidades, isLoading, error } = useUnidadesMedida();
  const eliminar = useEliminarUnidad();
  const actualizar = useActualizarUnidad();
  const [editando, setEditando] = useState<UnidadMedida | null>(null);
  const [creando, setCreando] = useState(false);

  const borrar = async (u: UnidadMedida) => {
    if (!(await confirmar({
      titulo: `¿Eliminar la unidad "${u.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(u.id);
  };

  return (
    <Modal titulo="Unidades de medida" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          El símbolo es lo que se muestra al lado de cada cantidad (450 <strong>kg</strong>).
        </Nota>

        <CargaMasiva unidades={unidades ?? []} />

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}
        {eliminar.error && <MensajeError error={eliminar.error} />}
        {actualizar.error && <MensajeError error={actualizar.error} />}

        {unidades && unidades.length === 0 && <EstadoVacio>Todavía no hay unidades.</EstadoVacio>}

        {unidades && unidades.length > 0 && (
          <TablaTarjetas angosta columnas={['Unidad', 'Símbolo', 'Materiales', 'Estado', '']}>
            {unidades.map((u) => (
              <Fila key={u.id} className={u.activo ? undefined : 'opacity-60'}>
                <CeldaTitulo>{u.nombre}</CeldaTitulo>
                <Celda etiqueta="Símbolo">
                  <code>{u.simbolo}</code>
                </Celda>
                <Celda etiqueta="Materiales" className="text-muted-foreground">
                  {u.materiales}
                </Celda>
                <Celda etiqueta="Estado" className="tarjeta:items-center">
                  {/* Desactivar es la alternativa a borrar cuando la unidad
                      ya está en uso: deja de ofrecerse, sin tocar los
                      materiales que la tienen. */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="bg-card tarjeta:h-11"
                    onClick={() => actualizar.mutate({ id: u.id, activo: !u.activo })}
                  >
                    {u.activo ? 'Activa' : 'Inactiva'}
                  </Button>
                </Celda>
                <CeldaAcciones menu>
                  <AccionesFila
                    menuEnTarjeta
                    descripcion={`la unidad ${u.nombre}`}
                    onEditar={() => setEditando(u)}
                    onEliminar={() => borrar(u)}
                  />
                </CeldaAcciones>
              </Fila>
            ))}
          </TablaTarjetas>
        )}

        <Nota>
          Una unidad que ya usan materiales no se puede eliminar: desactivala y deja de ofrecerse
          al cargar, sin cambiarle la unidad a los materiales que ya la tienen.
        </Nota>

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button onClick={() => setCreando(true)}>
            <Plus aria-hidden />
            Nueva unidad
          </Button>
        </AccionesVentana>
      </CuerpoVentana>

      {(creando || editando) && (
        <FormularioUnidad
          unidad={editando ?? undefined}
          alCerrar={() => {
            setCreando(false);
            setEditando(null);
          }}
        />
      )}
    </Modal>
  );
}

function FormularioUnidad({ unidad, alCerrar }: { unidad?: UnidadMedida; alCerrar: () => void }) {
  const esEdicion = unidad !== undefined;
  const [nombre, setNombre] = useState(unidad?.nombre ?? '');
  const [simbolo, setSimbolo] = useState(unidad?.simbolo ?? '');
  const [orden, setOrden] = useState<number | undefined>(unidad?.orden);

  const crear = useCrearUnidad();
  const actualizar = useActualizarUnidad();
  const guardando = crear.isPending || actualizar.isPending;
  const error = crear.error ?? actualizar.error;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const datos = { nombre: nombre.trim(), simbolo: simbolo.trim(), orden: orden ?? 0 };
    if (esEdicion) {
      await actualizar.mutateAsync({ id: unidad.id, ...datos });
    } else {
      await crear.mutateAsync(datos);
    }
    alCerrar();
  };

  return (
    <Modal titulo={esEdicion ? `Editar ${unidad.nombre}` : 'Nueva unidad'} abierto onCerrar={alCerrar}>
      <CuerpoVentana onEnviar={enviar}>
        <Campo etiqueta="Nombre *">
          {(p) => (
            <Input
              {...p}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              placeholder="Kilogramo"
              autoFocus
            />
          )}
        </Campo>

        <Campo etiqueta="Símbolo *">
          {(p) => (
            <Input
              {...p}
              value={simbolo}
              onChange={(e) => setSimbolo(e.target.value)}
              required
              maxLength={10}
              placeholder="kg"
            />
          )}
        </Campo>

        <Campo etiqueta="Orden en el listado">
          {(p) => (
            <CampoNumero {...p} valor={orden} onCambio={setOrden} min={0} placeholder="0" />
          )}
        </Campo>

        {error && <MensajeError error={error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear unidad'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}

/**
 * Carga masiva de la unidad por defecto.
 *
 * Los materiales importados de los listados viejos vinieron sin unidad, y son
 * cientos: asignarlas de a una no es viable. Esto pone una por defecto y
 * después se corrigen las que hagan falta desde cada material.
 */
function CargaMasiva({ unidades }: { unidades: UnidadMedida[] }) {
  const { data: pendientes } = useMaterialesSinUnidad();
  const asignar = useAsignarUnidadMasiva();
  const [unidadId, setUnidadId] = useState('');
  const [hecho, setHecho] = useState<number | null>(null);
  const [oculto, setOculto] = useState(false);

  const sinUnidad = pendientes?.sinUnidad ?? 0;
  // Es una carga de una sola vez: una vez que no quedan materiales sin unidad,
  // el bloque no vuelve a mostrarse (la unidad es obligatoria al crear, así que
  // el hueco no se puede volver a abrir).
  if (oculto || (sinUnidad === 0 && hecho === null)) return null;

  const elegida = unidades.find((u) => u.id === unidadId);

  const aplicar = async () => {
    if (!elegida) return;
    const seguir = await confirmar({
      titulo: `¿Asignar "${elegida.nombre}" a ${sinUnidad} material(es)?`,
      detalle: 'Son los que no tienen unidad. Los que ya tienen una NO se tocan.',
      aceptar: 'Asignar',
    });
    if (!seguir) return;
    const res = await asignar.mutateAsync({ unidadId });
    setHecho(res.actualizados);
  };

  return (
    <Alert variant="aviso" role="note">
      <AlertDescription className="flex flex-col gap-3">
        {hecho !== null ? (
          <>
            <div role="status">
              Listo: {hecho} material(es) quedaron con la unidad asignada. Ajustá desde cada
              material los que necesiten otra. Este aviso no vuelve a aparecer.
            </div>
            <Acciones>
              <Button variant="outline" className="bg-card" onClick={() => setOculto(true)}>
                Entendido
              </Button>
            </Acciones>
          </>
        ) : (
          <>
            <div>
              Hay <strong>{sinUnidad} material(es) sin unidad</strong> (vienen así de la
              importación de los listados viejos). Podés asignarles una por defecto y corregir
              después los que necesiten otra.
            </div>
            <div className="flex flex-wrap gap-2 text-foreground">
              <NativeSelect
                className="min-w-0 flex-[1_1_14rem]"
                aria-label="Unidad por defecto"
                value={unidadId}
                onChange={(e) => setUnidadId(e.target.value)}
              >
                <NativeSelectOption value="">Elegí la unidad por defecto…</NativeSelectOption>
                {unidades
                  .filter((u) => u.activo)
                  .map((u) => (
                    <NativeSelectOption key={u.id} value={u.id}>
                      {u.nombre} ({u.simbolo})
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
              <Button
                className="max-sm:h-11 max-sm:flex-1"
                onClick={aplicar}
                disabled={!unidadId || asignar.isPending}
              >
                {asignar.isPending ? 'Asignando…' : `Asignar a los ${sinUnidad} sin unidad`}
              </Button>
            </div>
            {asignar.error && <MensajeError error={asignar.error} />}
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
