import { cn } from 'cn';
import { ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, buttonVariants } from '@/componentes/ui/button';

/**
 * La factura tal cual se leyó, al lado de la revisión, para comparar con los
 * ojos: el PDF con el visor del navegador; la foto, con lupa.
 */
export function FacturaOriginal({ archivo }: { archivo: Blob }) {
  const [url, setUrl] = useState<string | null>(null);
  const [ampliada, setAmpliada] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(archivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [archivo]);
  const esPdf = archivo.type === 'application/pdf';

  return (
    <section aria-label="La factura leída" className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="flex-1 max-sm:basis-full">La factura</strong>
        {!esPdf && (
          <Button
            variant="outline"
            size="sm"
            className="bg-card max-sm:h-11"
            aria-pressed={ampliada}
            onClick={() => setAmpliada((a) => !a)}
          >
            {ampliada ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
            {ampliada ? 'Ajustar' : 'Ampliar'}
          </Button>
        )}
        {url && (
          <a
            data-slot="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'bg-card max-sm:h-11')}
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden />
            Abrir en otra pestaña
          </a>
        )}
      </div>
      <div
        data-slot="factura-vista"
        className="min-h-0 flex-1 overflow-auto rounded-xl border bg-muted/40 max-md:h-[70vh] max-md:flex-none"
      >
        {url &&
          (esPdf ? (
            // Fit: la hoja entera a la vista, sin desplazarse.
            <iframe
              src={`${url}#view=Fit`}
              title="Factura en PDF"
              className="block size-full border-0"
            />
          ) : (
            <img
              src={url}
              alt="Foto de la factura"
              className={
                // Ampliada: a tamaño real, para leer un número dudoso.
                ampliada
                  ? 'block h-auto w-auto max-w-none cursor-zoom-out'
                  : 'block size-full cursor-zoom-in object-contain'
              }
              onClick={() => setAmpliada((a) => !a)}
            />
          ))}
      </div>
    </section>
  );
}
