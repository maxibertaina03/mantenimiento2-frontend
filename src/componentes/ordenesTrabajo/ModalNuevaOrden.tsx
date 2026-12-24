import { useState } from 'react';
import { useAsignables, useCrearOrdenTrabajo } from '@/api/ordenesTrabajo';
import { useCapacidades } from '@/api/usuarios';
import { ComboEquipo } from '@/componentes/ComboEquipo';
import { ComboEquipoItParaTrabajo } from '@/componentes/ComboEquipoItParaTrabajo';
import { ElegirSectores } from '@/componentes/ElegirSectores';
import { MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { P, usePuede } from '@/lib/permisos';
import { ETIQUETA_TIPO_TRABAJO, TIPOS_TRABAJO } from '@/tipos/ordenTrabajo';
import type { TipoTrabajo } from '@/tipos/ordenTrabajo';

/** El valor del desplegable para «Cualquiera de mantenimiento». */
const CUALQUIERA = 'cualquiera';

type Sobre = 'nada' | 'maquina' | 'informatica' | 'sector';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Abierta desde la ficha de un equipo de informática: ya viene elegido. */
  equipoItInicial?: { id: string; nombre: string } | null;
}

export function ModalNuevaOrden({ abierto, onCerrar, equipoItInicial = null }: Props) {
  const puede = usePuede();
  const crear = useCrearOrdenTrabajo();
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<TipoTrabajo>('CORRECTIVO');
  const [descripcion, setDescripcion] = useState('');
  const [equipo, setEquipo] = useState<{ id: string; nombre: string } | null>(null);
  const [equipoIt, setEquipoIt] = useState(equipoItInicial);
  /**
   * Sobre qué es: una máquina, un equipo de informática, uno o varios sectores
   * de la planta, o no se dice.
   */
  const inicialSobre: Sobre = equipoItInicial ? 'informatica' : 'nada';
  const [sobre, setSobre] = useState<Sobre>(inicialSobre);
  const [sectorIds, setSectorIds] = useState<string[]>([]);
  /**
   * Vacío quiere decir "para mí": el backend lo resuelve así. Quien reparte el
   * trabajo (el encargado) arranca en «cualquiera de mantenimiento», que es lo
   * que más carga; un operario, en «para mí».
   */
  // Se calcula al mostrar y no al montar: el modal se monta antes de que
  // lleguen las capacidades, y entonces el encargado arrancaba en «para mí».
  const { reparteOrdenes: reparte } = useCapacidades();
  const [elegido, setAsignadoA] = useState<string | null>(null);
  const asignadoA = elegido ?? (reparte ? CUALQUIERA : '');
  const { data: asignables } = useAsignables(abierto);

  const limpiar = () => {
    setTitulo('');
    setTipo('CORRECTIVO');
    setDescripcion('');
    setEquipo(null);
    setEquipoIt(equipoItInicial);
    setSobre(inicialSobre);
    setSectorIds([]);
    setAsignadoA(null);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    await crear.mutateAsync({
      titulo,
      tipo,
      descripcion: descripcion || undefined,
      equipoId: sobre === 'maquina' ? (equipo?.id ?? undefined) : undefined,
      equipoItId: sobre === 'informatica' ? (equipoIt?.id ?? undefined) : undefined,
      sectorIds: sobre === 'sector' && sectorIds.length > 0 ? sectorIds : undefined,
      ...(asignadoA === CUALQUIERA
        ? { paraCualquiera: true }
        : { asignadoAId: asignadoA || undefined }),
    });
    limpiar();
    onCerrar();
  };

  return (
    <Modal titulo="Nueva orden de trabajo" abierto={abierto} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="formulario-modal">
        <label className="campo">
          ¿Qué pasó, o para qué es el trabajo? *
          <input
            type="text"
            value={titulo}
            maxLength={200}
            required
            placeholder="Perdida en la bomba de recibo"
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <label className="campo">
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoTrabajo)}>
            {TIPOS_TRABAJO.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO_TRABAJO[t]}
              </option>
            ))}
          </select>
        </label>

        {/* «Para mí» es abrirse una orden propia. «Cualquiera de
            mantenimiento» les aparece en Hoy a todos los operarios y el primero
            que la toma queda a cargo. Elegir a alguien es repartir. */}
        <label className="campo">
          Asignar a
          <select value={asignadoA} onChange={(e) => setAsignadoA(e.target.value)}>
            <option value="">Para mí</option>
            <option value={CUALQUIERA}>Cualquiera de mantenimiento</option>
            {(asignables ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </label>

        {/* La máquina solo la puede elegir quien ve equipos. Mantenimiento
            todavía no tiene ese módulo: carga la orden sin máquina, contándolo
            en el título, y después un administrador la relaciona. Un equipo de
            informática sí: lo elige sin ver su ficha (trabajos.informatica). */}
        <label className="campo">
          ¿Sobre qué es?
          <select value={sobre} onChange={(e) => setSobre(e.target.value as Sobre)}>
            <option value="nada">No lo digo</option>
            {puede(P.EQUIPOS_VER) && <option value="maquina">Una máquina</option>}
            {(puede(P.TRABAJOS_INFORMATICA) || puede(P.IT_VER)) && (
              <option value="informatica">Un equipo de informática (PC, impresora…)</option>
            )}
            <option value="sector">Uno o varios sectores de la planta</option>
          </select>
        </label>
        {sobre === 'maquina' && (
          <label className="campo">
            Máquina
            <ComboEquipo onCambio={setEquipo} />
          </label>
        )}
        {sobre === 'informatica' && (
          <div className="campo">
            Equipo de informática
            <ComboEquipoItParaTrabajo inicial={equipoIt} onCambio={setEquipoIt} />
          </div>
        )}
        {sobre === 'sector' && (
          <div className="campo">
            Sectores
            <ElegirSectores
              valor={sectorIds}
              onCambio={setSectorIds}
              habilitado={abierto && puede(P.TRABAJOS_VER)}
            />
            <span className="texto-suave texto-chico">
              Si el mismo trabajo es para varios sectores, agregalos todos: va una sola orden.
            </span>
          </div>
        )}

        <label className="campo">
          Detalle (opcional)
          <textarea
            rows={3}
            value={descripcion}
            maxLength={2000}
            placeholder="Lo que se vio, desde cuándo, qué se probó"
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </label>

        {crear.error && <MensajeError error={crear.error} />}

        <div className="acciones">
          <button type="button" className="btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn btn-primario"
            disabled={
              crear.isPending ||
              titulo.trim() === '' ||
              (sobre === 'sector' && sectorIds.length === 0) ||
              (sobre === 'informatica' && !equipoIt)
            }
          >
            {crear.isPending ? 'Abriendo…' : 'Abrir orden'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ─────────────────────── Detalle ───────────────────────
