import { cn } from 'cn';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import {
  armarTabla,
  clavesPorDefecto,
  guardarElegidas,
  leerElegidas,
  type ColumnaReporte,
} from '@/lib/columnasReporte';
import { AccionesVentana, Casilla, CuerpoVentana, Nota } from './Campos';
import { Modal } from './Modal';
import { Button } from './ui/button';
import { FieldLegend, FieldSet } from './ui/field';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';

export type FormatoExportacion = 'pdf' | 'csv';

/** Cuántas filas muestra la vista previa: alcanza para ver cómo queda. */
const FILAS_DE_MUESTRA = 15;

/**
 * Antes de bajar un reporte, qué columnas lleva, y cómo queda.
 *
 * A la izquierda, las columnas; a la derecha, la vista previa con las primeras
 * filas de verdad, que cambia al tildar o destildar. Viene marcado lo que se
 * eligió la última vez, así que quien siempre baja lo mismo toca «PDF» y
 * listo. Las columnas salen en el orden del reporte, no en el que se tildaron.
 */
export function ElegirColumnas<T>({
  titulo,
  reporte,
  columnas,
  muestra = [],
  totalFilas,
  orientacion,
  formatos = ['pdf', 'csv'],
  exportando = false,
  onExportar,
  onCerrar,
}: {
  titulo: string;
  /** Con qué nombre se recuerda la elección. */
  reporte: string;
  columnas: ColumnaReporte<T>[];
  /** Filas para la vista previa (se muestran las primeras). Sin filas, no hay vista previa. */
  muestra?: T[];
  /** Cuántas filas va a tener el reporte entero, si se sabe. */
  totalFilas?: number;
  /** Cómo sale la hoja según cuántas columnas haya. Por defecto, apaisada desde 5. */
  orientacion?: (columnas: number) => 'vertical' | 'apaisada';
  formatos?: FormatoExportacion[];
  exportando?: boolean;
  onExportar: (formato: FormatoExportacion, elegidas: string[]) => void;
  onCerrar: () => void;
}) {
  const [elegidas, setElegidas] = useState(() => leerElegidas(reporte, columnas));

  const alternar = (clave: string) =>
    setElegidas((actual) =>
      actual.includes(clave) ? actual.filter((c) => c !== clave) : [...actual, clave],
    );

  const exportar = (formato: FormatoExportacion) => {
    guardarElegidas(reporte, elegidas);
    onExportar(formato, elegidas);
  };

  const ninguna = elegidas.length === 0;
  const conPrevia = muestra.length > 0;
  const previa = armarTabla(columnas, muestra.slice(0, FILAS_DE_MUESTRA), elegidas);
  const hoja = (orientacion ?? ((n) => (n > 4 ? 'apaisada' : 'vertical')))(
    previa.encabezados.length,
  );

  const eleccion = (
    <div data-slot="columnas" className="flex flex-col gap-3">
      <FieldSet className="gap-0">
        <FieldLegend variant="label" className="mb-1 font-normal text-muted-foreground">
          ¿Qué columnas querés que tenga?
        </FieldLegend>
        <div
          className={cn(
            'grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-3',
            conPrevia && 'md:grid-cols-1',
          )}
        >
          {columnas.map((c) => (
            <Casilla
              key={c.clave}
              etiqueta={c.titulo}
              marcada={elegidas.includes(c.clave)}
              onCambio={() => alternar(c.clave)}
            />
          ))}
        </div>
      </FieldSet>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          className="max-sm:h-11 max-sm:flex-1"
          onClick={() => setElegidas(columnas.map((c) => c.clave))}
        >
          Todas
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="max-sm:h-11 max-sm:flex-1"
          onClick={() => setElegidas(clavesPorDefecto(columnas))}
        >
          Las de siempre
        </Button>
      </div>
      {ninguna && (
        <Nota role="status" className="text-destructive">
          Elegí al menos una columna.
        </Nota>
      )}
    </div>
  );

  return (
    <Modal
      titulo={titulo}
      abierto
      onCerrar={onCerrar}
      avisarSiHayCambios={false}
      tamano={conPrevia ? 'completo' : 'normal'}
    >
      {/* Con vista previa, en la computadora la hoja llena el alto que queda. */}
      <CuerpoVentana className={conPrevia ? 'md:min-h-0 md:flex-1' : undefined}>
        {conPrevia ? (
          <div className="grid gap-5 md:min-h-0 md:flex-1 md:grid-cols-[minmax(13.75rem,16.25rem)_minmax(0,1fr)]">
            <div className="md:overflow-y-auto">{eleccion}</div>
            <section
              className="flex min-w-0 flex-col gap-2 md:min-h-0"
              aria-label="Vista previa del reporte"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <strong className="text-sm">Vista previa</strong>
                <span className="text-xs text-muted-foreground">
                  {ninguna
                    ? 'sin columnas'
                    : `${previa.encabezados.length} ${previa.encabezados.length === 1 ? 'columna' : 'columnas'} · hoja ${hoja}`}
                  {totalFilas !== undefined && ` · ${totalFilas} filas en total`}
                </span>
              </div>
              <div
                data-slot="hoja"
                className="overflow-auto rounded-lg border bg-white p-3.5 ring-4 ring-muted ring-inset max-md:max-h-75 max-md:min-h-70 md:min-h-0 md:flex-1"
              >
                {ninguna ? (
                  <Nota className="my-6 text-center">
                    Tildá columnas a la izquierda para ver cómo queda.
                  </Nota>
                ) : (
                  // Los colores son los del PDF: encabezado azul y filas alternadas.
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-primary hover:bg-primary">
                        {previa.encabezados.map((e) => (
                          <TableHead
                            key={e}
                            className="h-auto px-2 py-1.5 font-bold text-primary-foreground"
                          >
                            {e}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previa.filas.map((fila, i) => (
                        <TableRow key={i} className="even:bg-muted/60">
                          {fila.map((valor, j) => (
                            <TableCell
                              key={j}
                              className="max-w-72 px-2 py-1.5 align-top whitespace-normal"
                            >
                              {valor}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
              {muestra.length > FILAS_DE_MUESTRA && (
                <Nota className="text-xs">
                  Se muestran las primeras {FILAS_DE_MUESTRA} filas.
                </Nota>
              )}
            </section>
          </div>
        ) : (
          eleccion
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          {formatos.includes('csv') && (
            <Button
              variant="outline"
              disabled={ninguna || exportando}
              onClick={() => exportar('csv')}
            >
              <FileSpreadsheet aria-hidden />
              Planilla (CSV)
            </Button>
          )}
          {formatos.includes('pdf') && (
            <Button disabled={ninguna || exportando} onClick={() => exportar('pdf')}>
              <FileText aria-hidden />
              {exportando ? 'Preparando…' : 'PDF'}
            </Button>
          )}
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
