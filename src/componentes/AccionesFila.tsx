import {
  Archive,
  ArchiveRestore,
  EllipsisVertical,
  Eye,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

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
  /**
   * Cuando la fila es una tarjeta, un solo botón «⋯» en vez de los íconos. Para
   * los listados largos: cuatro botones por tarjeta ocupaban un renglón entero.
   * Con una sola acción, su ícono queda en el lugar del «⋯».
   * Va adentro de `CeldaAcciones menu`.
   */
  menuEnTarjeta?: boolean;
}

interface Accion {
  Icono: LucideIcon;
  /** Lo que dice el ícono al pasar el mouse, y el renglón del menú. */
  titulo: string;
  /** Con el nombre de la fila: es lo que lee un lector de pantalla. */
  etiqueta: string;
  peligro?: boolean;
  onElegir: () => void;
}

/** Un ícono solo. En las tablas que se vuelven tarjetas, se estira y se agranda. */
function BotonIcono({ Icono, titulo, etiqueta, peligro = false, onElegir }: Accion) {
  return (
    <Button
      variant={peligro ? 'destructive' : 'ghost'}
      size="icon-sm"
      className={`text-muted-foreground max-[700px]:in-[.tabla-cards]:h-11 max-[700px]:in-[.tabla-cards]:flex-1 tarjeta:in-data-[slot=tabla-tarjetas]:h-11 tarjeta:in-data-[slot=tabla-tarjetas]:flex-1 tarjeta:in-data-menu:w-11 ${
        peligro ? 'bg-transparent hover:text-destructive' : ''
      }`}
      onClick={onElegir}
      aria-label={etiqueta}
      title={titulo}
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
  menuEnTarjeta = false,
}: Props) {
  const acciones: Accion[] = [];
  if (onVer) {
    acciones.push({
      Icono: Eye,
      titulo: 'Ver detalle',
      etiqueta: `Ver ${descripcion}`,
      onElegir: onVer,
    });
  }
  if (onEditar) {
    acciones.push({
      Icono: Pencil,
      titulo: 'Editar',
      etiqueta: `Editar ${descripcion}`,
      onElegir: onEditar,
    });
  }
  if (onJubilar) {
    acciones.push({
      Icono: jubilado ? ArchiveRestore : Archive,
      titulo: jubilado ? 'Devolver a circulación' : 'Sacar de circulación',
      etiqueta: jubilado
        ? `Devolver ${descripcion} a circulación`
        : `Sacar ${descripcion} de circulación`,
      onElegir: onJubilar,
    });
  }
  if (onEliminar) {
    acciones.push({
      Icono: Trash2,
      titulo: 'Eliminar',
      etiqueta: `Eliminar ${descripcion}`,
      peligro: true,
      onElegir: onEliminar,
    });
  }

  const enMenu = menuEnTarjeta && acciones.length > 1;

  return (
    <>
      <div
        className={`flex items-center justify-end gap-0.5 max-[700px]:in-[.tabla-cards]:w-full max-[700px]:in-[.tabla-cards]:gap-2 ${
          enMenu ? 'tarjeta:hidden' : 'tarjeta:in-data-[slot=tabla-tarjetas]:gap-2'
        }`}
      >
        {acciones.map((a) => (
          <BotonIcono key={a.titulo} {...a} />
        ))}
      </div>
      {enMenu && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="hidden text-muted-foreground tarjeta:inline-flex tarjeta:size-11"
                aria-label={`Acciones de ${descripcion}`}
              />
            }
          >
            <EllipsisVertical className="size-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-52">
            {acciones.map(({ Icono, titulo, peligro, onElegir }) => (
              <DropdownMenuItem
                key={titulo}
                variant={peligro ? 'destructive' : 'default'}
                className="min-h-11"
                onClick={onElegir}
              >
                <Icono aria-hidden />
                {titulo}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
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
