import { cn } from 'cn';
import { Upload } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';

interface Props {
  /** Lo que se pide, en grande: «Subí una foto de la máquina». */
  titulo: string;
  /** Una línea abajo: qué formatos, qué pasa con el archivo. */
  ayuda?: string;
  /** Tipos aceptados, como en <input accept>. */
  accept?: string;
  multiple?: boolean;
  /** Elegir una carpeta entera (con sus subcarpetas) en vez de archivos. */
  carpeta?: boolean;
  disabled?: boolean;
  /** Texto mientras se procesa lo elegido: «Subiendo…». */
  ocupado?: string | null;
  /** Ícono grande de la izquierda (Lucide). */
  icono?: ReactNode;
  /** Más chico, en una línea: para cambiar algo que ya está (otra foto). */
  compacto?: boolean;
  onElegir: (archivos: File[]) => void;
}

/**
 * El selector de archivos del sistema: una zona para tocar o arrastrar.
 *
 * Reemplaza al «Seleccionar archivo · Sin archivos seleccionados» del
 * navegador, que se ve distinto en cada uno, no dice qué se espera y en el
 * celular es un botón gris diminuto. Acá dice qué subir, en qué formato, y
 * muestra el nombre de lo que se eligió.
 *
 * Una carpeta no se puede arrastrar (el navegador no da sus subcarpetas por
 * esa vía), así que en modo carpeta solo se elige tocando.
 */
export function SelectorArchivo({
  titulo,
  ayuda,
  accept,
  multiple = false,
  carpeta = false,
  disabled = false,
  ocupado = null,
  icono = <Upload />,
  compacto = false,
  onElegir,
}: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const idAyuda = useId();
  const [encima, setEncima] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);
  const inactivo = disabled || Boolean(ocupado);

  const recibir = (lista: FileList | null) => {
    const archivos = Array.from(lista ?? []);
    if (archivos.length === 0) return;
    setElegido(
      carpeta
        ? `${archivos.length} archivos de «${(archivos[0].webkitRelativePath || '').split('/')[0] || 'la carpeta'}»`
        : archivos.length === 1
          ? archivos[0].name
          : `${archivos.length} archivos`,
    );
    onElegir(archivos);
  };

  // Las dos clases viejas quedan: legado.css las usa para separarlo de la foto.
  const clases = cn(
    'selector-archivo rounded-xl border-2 border-dashed border-(--primario-borde) bg-secondary transition-colors',
    compacto && 'selector-archivo-compacto inline-block rounded-full border border-solid',
    encima && 'border-primary',
    inactivo ? 'opacity-80' : 'hover:border-primary',
  );

  return (
    <div
      className={clases}
      onDragOver={(e) => {
        if (inactivo || carpeta) return;
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        if (inactivo || carpeta) return;
        e.preventDefault();
        setEncima(false);
        recibir(e.dataTransfer.files);
      }}
    >
      <button
        type="button"
        data-slot="selector-archivo-boton"
        className={cn(
          'flex w-full cursor-pointer items-center gap-3.5 rounded-lg px-4.5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-progress',
          compacto && 'gap-2 rounded-full py-1.5 pr-3.5 pl-1.5',
        )}
        disabled={inactivo}
        aria-describedby={ayuda ? idAyuda : undefined}
        onClick={() => entrada.current?.click()}
      >
        <span
          className={cn(
            'grid size-11 flex-none place-items-center rounded-lg bg-primary text-xl text-primary-foreground [&_svg]:size-5',
            compacto && 'size-7 rounded-full text-base [&_svg]:size-4',
          )}
          aria-hidden="true"
        >
          {icono}
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span className="font-semibold text-primary">{ocupado ?? titulo}</span>
          {!compacto && (
            <span className="text-(length:--texto-sm) wrap-anywhere text-muted-foreground" id={idAyuda}>
              {elegido && !ocupado ? `Elegido: ${elegido}` : ayuda}
              {!carpeta && !elegido && ' · o arrastralo acá'}
            </span>
          )}
        </span>
      </button>
      <input
        ref={entrada}
        type="file"
        hidden
        accept={accept}
        multiple={multiple || carpeta}
        {...(carpeta ? ({ webkitdirectory: '', directory: '' } as Record<string, string>) : {})}
        onChange={(e) => {
          recibir(e.target.files);
          // Para poder volver a elegir el mismo archivo si algo falló.
          e.target.value = '';
        }}
      />
    </div>
  );
}
