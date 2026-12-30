import { Archive, ArchiveRestore, Eye, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import { Button } from './ui/button';

interface Props {
  /** Nombre de lo que se está tocando; va en las etiquetas accesibles. */
  descripcion: string;
  onVer?: () => void;
  onEditar?: () => void;
  onEliminar?: () => void;
  /**
   * Sacar de circulación o devolver, cuando la cosa tiene historial y borrarla
   * se lo llevaría puesto.
   *
   * Existe porque sin esto no había salida: el botón de eliminar respondía
   * "tiene movimientos, desactivalo", y desactivar no estaba en ninguna parte.
   */
  onJubilar?: () => void;
  /** Si ya está fuera de circulación, el botón ofrece devolverla. */
  jubilado?: boolean;
}

/** Un ícono solo. En las tablas que se vuelven tarjetas, se estira y se agranda. */
function BotonIcono({
  Icono,
  peligro = false,
  etiqueta,
  title,
  onClick,
}: {
  Icono: LucideIcon;
  peligro?: boolean;
  etiqueta: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant={peligro ? 'destructive' : 'ghost'}
      size="icon-sm"
      className={`text-muted-foreground max-[700px]:in-[.tabla-cards]:h-11 max-[700px]:in-[.tabla-cards]:flex-1 tarjeta:in-data-[slot=tabla-tarjetas]:h-11 tarjeta:in-data-[slot=tabla-tarjetas]:flex-1 ${
        peligro ? 'bg-transparent hover:text-destructive' : ''
      }`}
      onClick={onClick}
      aria-label={etiqueta}
      title={title}
    >
      <Icono aria-hidden />
    </Button>
  );
}

/**
 * Acciones de una fila/tarjeta: ver, editar y eliminar.
 *
 * Se usan íconos porque en el celular cada fila es una tarjeta y tres botones
 * con texto no entran cómodos. Cada botón lleva `aria-label` y `title`: el
 * ícono solo no dice nada a un lector de pantalla, y el title da el tooltip en
 * escritorio.
 */
export function AccionesFila({
  descripcion,
  onVer,
  onEditar,
  onEliminar,
  onJubilar,
  jubilado = false,
}: Props) {
  return (
    <div className="flex items-center justify-end gap-0.5 max-[700px]:in-[.tabla-cards]:w-full max-[700px]:in-[.tabla-cards]:gap-2 tarjeta:in-data-[slot=tabla-tarjetas]:gap-2">
      {onVer && (
        <BotonIcono Icono={Eye} etiqueta={`Ver ${descripcion}`} title="Ver detalle" onClick={onVer} />
      )}
      {onEditar && (
        <BotonIcono
          Icono={Pencil}
          etiqueta={`Editar ${descripcion}`}
          title="Editar"
          onClick={onEditar}
        />
      )}
      {onJubilar && (
        <BotonIcono
          Icono={jubilado ? ArchiveRestore : Archive}
          etiqueta={
            jubilado ? `Devolver ${descripcion} a circulación` : `Sacar ${descripcion} de circulación`
          }
          title={jubilado ? 'Devolver a circulación' : 'Sacar de circulación'}
          onClick={onJubilar}
        />
      )}
      {onEliminar && (
        <BotonIcono
          Icono={Trash2}
          peligro
          etiqueta={`Eliminar ${descripcion}`}
          title="Eliminar"
          onClick={onEliminar}
        />
      )}
    </div>
  );
}

interface PropsDato {
  etiqueta: string;
  valor: React.ReactNode;
}

/** Una línea "etiqueta: valor" dentro de una ficha de detalle. */
export function DatoFicha({ etiqueta, valor }: PropsDato) {
  if (valor === null || valor === undefined || valor === '') return null;
  return (
    <div className="dato">
      <span className="texto-suave texto-chico">{etiqueta}</span>
      <span>{valor}</span>
    </div>
  );
}
