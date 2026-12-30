import { useRef, type ReactNode } from 'react';
import { Button } from './ui/button';

/**
 * Un botón que abre el selector de archivos, para cuando la zona grande de
 * `SelectorArchivo` ocuparía de más. Se usa con el teclado, como cualquiera.
 */
export function BotonArchivo({
  accept,
  disabled,
  onElegir,
  children,
}: {
  accept: string;
  disabled?: boolean;
  onElegir: (archivo: File) => void;
  children: ReactNode;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant="outline"
        className="bg-card max-sm:h-11"
        disabled={disabled}
        onClick={() => entrada.current?.click()}
      >
        {children}
      </Button>
      <input
        ref={entrada}
        type="file"
        accept={accept}
        hidden
        disabled={disabled}
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          // Sin esto, elegir dos veces el mismo archivo no dispara el evento y
          // parece que el botón dejó de andar.
          e.target.value = '';
          if (archivo) onElegir(archivo);
        }}
      />
    </>
  );
}
