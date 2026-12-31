import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarTipoEquipo,
  useCrearTipoEquipo,
  useEliminarTipoEquipo,
  useTiposEquipo,
} from '@/api/equiposIt';
import { AccionesFila } from './AccionesFila';
import { AccionesVentana, Campo, Casilla, CuerpoVentana, Nota } from './Campos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Celda, CeldaAcciones, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import type { CrearTipoEquipoInput, TipoEquipo } from '@/tipos/equipoIt';
import { confirmar } from '@/lib/confirmar';

const FORM_VACIO: CrearTipoEquipoInput = {
  nombre: '',
  alias: '',
  llevaEspecificaciones: true,
  orden: 0,
  activo: true,
};

/**
 * Administración del catálogo de tipos de equipo.
 *
 * Antes los tipos eran un enum en la base: agregar "ISP" o "Cargador" requería
 * tocar el código y migrar. Ahora se dan de alta desde acá.
 */
export function TiposEquipo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { data: tipos, isLoading, error } = useTiposEquipo();
  const eliminar = useEliminarTipoEquipo();
  const [editando, setEditando] = useState<TipoEquipo | null>(null);
  const [creando, setCreando] = useState(false);

  const borrar = async (t: TipoEquipo) => {
    if (!(await confirmar({
      titulo: `¿Eliminar el tipo "${t.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(t.id);
  };

  return (
    <Modal titulo="Tipos de equipo" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Los tipos que se usan al cargar un equipo. Los <strong>alias</strong> son los términos
          que reconoce la importación de planillas.
        </Nota>

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}
        {eliminar.error && <MensajeError error={eliminar.error} />}

        {tipos && tipos.length === 0 && <EstadoVacio>No hay tipos cargados.</EstadoVacio>}

        {tipos && tipos.length > 0 && (
          <TablaTarjetas
            angosta
            columnas={['Tipo', 'Alias', 'Especificaciones', 'Equipos', 'Estado', '']}
          >
            {tipos.map((t) => (
              <Fila key={t.id}>
                <CeldaTitulo>{t.nombre}</CeldaTitulo>
                <Celda etiqueta="Alias" className="min-w-32 whitespace-normal wrap-anywhere text-muted-foreground">
                  {t.alias ? t.alias.split(',').join(', ') : '—'}
                </Celda>
                <Celda etiqueta="Especificaciones">
                  {t.llevaEspecificaciones ? 'Pide RAM y disco' : 'No'}
                </Celda>
                <Celda etiqueta="Equipos">{t.equipos}</Celda>
                <Celda etiqueta="Estado">
                  <Badge variant={t.activo ? 'exito' : 'outline'}>
                    {t.activo ? 'Activo' : 'Inactivo'}
                  </Badge>
                </Celda>
                <CeldaAcciones menu>
                  <AccionesFila
                    menuEnTarjeta
                    descripcion={`el tipo ${t.nombre}`}
                    onEditar={() => setEditando(t)}
                    // Un tipo en uso no se borra: se desactiva.
                    onEliminar={t.equipos === 0 ? () => borrar(t) : undefined}
                  />
                </CeldaAcciones>
              </Fila>
            ))}
          </TablaTarjetas>
        )}

        <Nota>
          Un tipo que ya usan equipos no se puede eliminar: desactivalo y deja de ofrecerse al
          cargar, sin perder la clasificación de los que ya lo tienen.
        </Nota>

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button onClick={() => setCreando(true)}>
            <Plus aria-hidden />
            Nuevo tipo
          </Button>
        </AccionesVentana>
      </CuerpoVentana>

      {(creando || editando) && (
        <FormularioTipo
          tipo={editando ?? undefined}
          alCerrar={() => {
            setCreando(false);
            setEditando(null);
          }}
        />
      )}
    </Modal>
  );
}

function FormularioTipo({ tipo, alCerrar }: { tipo?: TipoEquipo; alCerrar: () => void }) {
  const esEdicion = tipo !== undefined;
  const [form, setForm] = useState<CrearTipoEquipoInput>(
    tipo
      ? {
          nombre: tipo.nombre,
          alias: tipo.alias ?? '',
          llevaEspecificaciones: tipo.llevaEspecificaciones,
          orden: tipo.orden,
          activo: tipo.activo,
        }
      : FORM_VACIO,
  );

  const crear = useCrearTipoEquipo();
  const actualizar = useActualizarTipoEquipo();
  const guardando = crear.isPending || actualizar.isPending;
  const error = crear.error ?? actualizar.error;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (esEdicion) await actualizar.mutateAsync({ id: tipo.id, ...form });
    else await crear.mutateAsync(form);
    alCerrar();
  };

  return (
    <Modal
      titulo={esEdicion ? `Editar ${tipo.nombre}` : 'Nuevo tipo de equipo'}
      abierto
      onCerrar={alCerrar}
    >
      <CuerpoVentana onEnviar={enviar}>
        <Campo etiqueta="Nombre *">
          {(p) => (
            <Input
              {...p}
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              required
              minLength={2}
              placeholder="Proyector"
            />
          )}
        </Campo>

        <Campo
          etiqueta="Alias"
          ayuda="Separados por coma. Sirven para que la importación de planillas reconozca este tipo aunque esté escrito distinto."
        >
          {(p) => (
            <Input
              {...p}
              value={form.alias ?? ''}
              onChange={(e) => setForm({ ...form, alias: e.target.value })}
              placeholder="proyector,cañon"
            />
          )}
        </Campo>

        <div className="grid">
          <Casilla
            etiqueta="Pedir procesador, RAM y disco al cargar un equipo de este tipo"
            marcada={form.llevaEspecificaciones ?? true}
            onCambio={(llevaEspecificaciones) => setForm({ ...form, llevaEspecificaciones })}
          />
          <Casilla
            etiqueta="Activo (se ofrece al cargar equipos)"
            marcada={form.activo ?? true}
            onCambio={(activo) => setForm({ ...form, activo })}
          />
        </div>

        {error && <MensajeError error={error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear tipo'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
