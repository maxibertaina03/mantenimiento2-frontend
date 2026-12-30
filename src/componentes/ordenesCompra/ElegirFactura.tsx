import { FileText, ScanText, Upload } from 'lucide-react';
import { BotonArchivo } from '@/componentes/BotonArchivo';
import { Nota } from '@/componentes/Campos';
import { Lista, Renglon } from '@/componentes/Datos';
import { Button } from '@/componentes/ui/button';

/** El primer paso de los precios desde la factura: una ya adjuntada, u otra. */
export function ElegirFactura({
  proveedor,
  facturas,
  abriendo,
  onLeerAdjuntada,
  onSubir,
}: {
  proveedor: string | null;
  facturas: { id: string; nombre: string }[];
  abriendo: boolean;
  onLeerAdjuntada: (id: string) => void;
  onSubir: (archivo: File) => void;
}) {
  return (
    <>
      <Nota>
        Elegí la factura de <strong>{proveedor}</strong>. Se lee en esta computadora: un PDF al
        instante; una foto tarda un poco más y conviene que esté derecha, de cerca y con buena luz.
      </Nota>
      {facturas.length > 0 && (
        <Lista>
          {facturas.map((c) => (
            <Renglon key={c.id}>
              <span className="flex min-w-0 items-center gap-2 wrap-anywhere">
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">{c.nombre}</span>
              </span>
              <Button
                className="max-sm:h-11"
                disabled={abriendo}
                onClick={() => onLeerAdjuntada(c.id)}
              >
                <ScanText aria-hidden />
                Leer
              </Button>
            </Renglon>
          ))}
        </Lista>
      )}
      <div className="flex">
        <BotonArchivo accept=".pdf,image/*" onElegir={onSubir}>
          <Upload aria-hidden />
          {facturas.length > 0 ? 'Subir otra factura' : 'Subir la factura (PDF o foto)'}
        </BotonArchivo>
      </div>
    </>
  );
}
