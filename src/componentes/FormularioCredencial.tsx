import { useState } from 'react';
import {
  useActualizarCredencial,
  useCrearCredencial,
  useCrearTipoCredencial,
  useTiposCredencial,
  type Credencial,
} from '@/api/credenciales';
import { P, usePuede } from '@/lib/permisos';
import {
  AccionesVentana,
  Campo,
  CampoCompuesto,
  CuerpoVentana,
  GrillaCampos,
} from './Campos';
import { ComboEquipoIt } from './ComboEquipoIt';
import { MensajeError } from './Estados';
import { Modal } from './Modal';
import { SelectConAlta } from './SelectConAlta';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

interface FormCredencial {
  nombre: string;
  tipoId: string;
  usuario: string;
  secreto: string;
  url: string;
  notas: string;
  rotarCadaDias: string;
  /** A qué equipo de IT pertenece. `null` es «no es de ninguno». */
  equipoIt: { id: string; nombre: string } | null;
}

const FORM_VACIO: FormCredencial = {
  nombre: '',
  tipoId: '',
  usuario: '',
  secreto: '',
  url: '',
  notas: '',
  rotarCadaDias: '',
  equipoIt: null,
};

function formDe(c: Credencial): FormCredencial {
  return {
    nombre: c.nombre,
    tipoId: c.tipoId ?? '',
    usuario: c.usuario ?? '',
    // Vacío a propósito: la contraseña no se edita acá, se cambia rotando.
    secreto: '',
    url: c.url ?? '',
    notas: c.notas ?? '',
    rotarCadaDias: c.rotarCadaDias ? String(c.rotarCadaDias) : '',
    equipoIt:
      c.equipoItId !== null ? { id: c.equipoItId, nombre: c.equipoItNombre ?? 'Equipo' } : null,
  };
}

/**
 * Cargar una credencial nueva o editar los datos de una (la contraseña no: esa
 * se cambia con «Cambiar», que deja registro).
 *
 * Se abre desde Contraseñas y desde la ficha de un equipo de informática; desde
 * la ficha llega con el equipo ya elegido, que es lo que se va a querer.
 */
export function FormularioCredencial({
  editando = null,
  equipoInicial = null,
  onCerrar,
}: {
  /** La que se edita; sin ella es una nueva. */
  editando?: Credencial | null;
  /** El equipo con que arranca una nueva. */
  equipoInicial?: { id: string; nombre: string } | null;
  onCerrar: () => void;
}) {
  const puede = usePuede();
  const puedeEditar = puede(P.CREDENCIALES_EDITAR);
  const { data: tipos } = useTiposCredencial();
  const crear = useCrearCredencial();
  const actualizar = useActualizarCredencial();
  const crearTipo = useCrearTipoCredencial();
  const [form, setForm] = useState<FormCredencial>(() =>
    editando ? formDe(editando) : { ...FORM_VACIO, equipoIt: equipoInicial },
  );
  const cerrarFormulario = onCerrar;

  const guardar = async () => {
    const comun = {
      nombre: form.nombre.trim(),
      // `null` y no `undefined` cuando está vacío: así se puede sacar el tipo
      // o despegar una credencial del equipo al que dejó de pertenecer.
      tipoId: form.tipoId || null,
      usuario: form.usuario.trim() || undefined,
      url: form.url.trim() || undefined,
      notas: form.notas.trim() || undefined,
      rotarCadaDias: form.rotarCadaDias ? Number(form.rotarCadaDias) : undefined,
      equipoItId: form.equipoIt?.id ?? null,
    };

    if (editando) await actualizar.mutateAsync({ id: editando.id, ...comun });
    else await crear.mutateAsync({ ...comun, secreto: form.secreto });
    cerrarFormulario();
  };

  const puedeGuardar =
    form.nombre.trim().length >= 2 && (editando !== null || form.secreto.length > 0);

  return (
    <Modal
      titulo={editando ? `Editar ${editando.nombre}` : 'Nueva credencial'}
      abierto
      onCerrar={cerrarFormulario}
    >
      <CuerpoVentana>
        <Campo etiqueta="Nombre *">
          {(p) => (
            <Input
              {...p}
              autoFocus
              value={form.nombre}
              placeholder="Correo administración, AnyDesk PC1, Router principal…"
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            />
          )}
        </Campo>

        <GrillaCampos>
          <CampoCompuesto etiqueta="Tipo">
            <SelectConAlta
              etiqueta="Tipo"
              masculino
              valor={form.tipoId}
              opciones={tipos ?? []}
              vacio="Sin tipo"
              textoAgregar="+ Agregar tipo…"
              puedeAgregar={puedeEditar}
              onCambio={(id) => setForm({ ...form, tipoId: id })}
              onAgregar={async (nombre) => (await crearTipo.mutateAsync(nombre)).id}
            />
          </CampoCompuesto>
          <Campo etiqueta="Usuario o dirección">
            {(p) => (
              <Input
                {...p}
                value={form.usuario}
                placeholder="administracion@lacteoslastres.com.ar"
                onChange={(e) => setForm({ ...form, usuario: e.target.value })}
              />
            )}
          </Campo>
        </GrillaCampos>

        {!editando && (
          <Campo etiqueta="Contraseña *">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={form.secreto}
                onChange={(e) => setForm({ ...form, secreto: e.target.value })}
              />
            )}
          </Campo>
        )}

        {editando && (
          <Alert variant="aviso" role="note">
            <AlertDescription>
              La contraseña no se edita acá. Para cambiarla usá <strong>Cambiar</strong>, que deja
              registro de cuándo se hizo.
            </AlertDescription>
          </Alert>
        )}

        <GrillaCampos>
          <Campo etiqueta="Dónde se usa">
            {(p) => (
              <Input
                {...p}
                value={form.url}
                placeholder="https://webmail…"
                onChange={(e) => setForm({ ...form, url: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Cambiarla cada (días)"
            ayuda="Vacío es sin vencimiento. No todo acceso necesita cambiarse."
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                value={form.rotarCadaDias}
                placeholder="90"
                onChange={(e) => setForm({ ...form, rotarCadaDias: e.target.value })}
              />
            )}
          </Campo>
        </GrillaCampos>

        {/* Muchas claves son de una máquina concreta: el inicio de sesión de
            una PC, el ingreso a una grabadora. Atarlas al equipo hace que
            después aparezcan en su ficha, que es donde alguien las va a
            buscar. Las casillas de correo no son de ninguna máquina, y por
            eso es opcional. */}
        <CampoCompuesto
          etiqueta="Equipo de informática (opcional)"
          ayuda="Buscalo por código, marca o modelo, o escaneá su etiqueta. Vacío: no es de ningún equipo."
        >
          <ComboEquipoIt
            etiqueta="Equipo de informática (opcional)"
            inicial={form.equipoIt}
            onCambio={(e) => setForm({ ...form, equipoIt: e })}
          />
        </CampoCompuesto>

        <Campo etiqueta="Notas">
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              value={form.notas}
              placeholder="Para qué es, quién la usa, cualquier dato para no tener que preguntar"
              onChange={(e) => setForm({ ...form, notas: e.target.value })}
            />
          )}
        </Campo>

        {crear.error && <MensajeError error={crear.error} />}
        {actualizar.error && <MensajeError error={actualizar.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={cerrarFormulario}>
            Cancelar
          </Button>
          <Button
            onClick={guardar}
            disabled={!puedeGuardar || crear.isPending || actualizar.isPending}
          >
            {crear.isPending || actualizar.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
