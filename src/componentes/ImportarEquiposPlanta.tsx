import { ChevronRight, FolderOpen } from 'lucide-react';
import { useState } from 'react';
import { useDetectarImportacion, useImportarEquiposPlanta } from '@/api/equipos';
import { AccionesVentana, Casilla, CuerpoVentana, Nota } from './Campos';
import { Cifras } from './Datos';
import { Cargando, MensajeError } from './Estados';
import { Modal } from './Modal';
import { SelectorArchivo } from './SelectorArchivo';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';
import { Alert, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import type { Advertencia, ResultadoImportacionEquipos } from '@/tipos/equipo';

const ETIQUETA_ADVERTENCIA: Record<Advertencia, string> = {
  posible_equipo_it: 'Puede ser de sistemas',
  posible_duplicado: 'Puede estar repetido',
  nombre_automatico: 'Nombre de cámara',
};

const EXPLICACION_ADVERTENCIA: Record<Advertencia, string> = {
  posible_equipo_it:
    'El nombre sugiere un equipo de sistemas (router, PC, impresora). Si ya está cargado en Equipos IT, importarlo lo dejaría duplicado en dos módulos.',
  posible_duplicado:
    'Existe el mismo nombre sin número y también con número. Suelen ser varias fotos del mismo equipo, no equipos distintos.',
  nombre_automatico:
    'El nombre lo puso la cámara o WhatsApp, no una persona. Conviene renombrar el archivo antes, o cargar el equipo a mano después.',
};

const ETIQUETA_DESCARTE: Record<string, string> = {
  sin_carpeta: 'Sueltos, sin sector',
  carpeta_excluida: 'En carpetas excluidas (manuales)',
  no_es_imagen: 'No son imágenes',
  sin_nombre: 'Sin nombre',
};

/**
 * Importación de equipos de planta desde la carpeta de fotos.
 *
 * El navegador manda solo los NOMBRES de los archivos, no los archivos: la
 * regla de qué es un equipo vive en el dominio del servidor, y así existe una
 * sola copia. Si la pantalla la repitiera, en algún momento las dos versiones
 * diferirían y mostraría algo distinto de lo que después se importa.
 *
 * Las fotos todavía no se suben; eso es la fase siguiente.
 */
export function ImportarEquiposPlanta({ onCerrar }: { onCerrar: () => void }) {
  const detectar = useDetectarImportacion();
  const importar = useImportarEquiposPlanta();
  const [descartadas, setDescartadas] = useState<Set<string>>(new Set());
  const [hecho, setHecho] = useState<ResultadoImportacionEquipos | null>(null);

  const deteccion = detectar.data;

  const elegirCarpeta = async (archivos: File[]) => {
    if (archivos.length === 0) return;

    // webkitRelativePath trae la ruta con la carpeta adelante, que es
    // justamente lo que el servidor necesita para saber el sector.
    const rutas = archivos.map((a) => a.webkitRelativePath || a.name);
    const resultado = await detectar.mutateAsync({ rutas });

    // Las filas con advertencia arrancan destildadas: es más seguro dejar algo
    // afuera y cargarlo a mano que importar veintisiete duplicados sin querer.
    setDescartadas(
      new Set(resultado.equipos.filter((eq) => eq.advertencias.length > 0).map((eq) => eq.ruta)),
    );
  };

  const alternar = (ruta: string) =>
    setDescartadas((s) => {
      const nueva = new Set(s);
      if (nueva.has(ruta)) nueva.delete(ruta);
      else nueva.add(ruta);
      return nueva;
    });

  const seleccionados = (deteccion?.equipos ?? []).filter((eq) => !descartadas.has(eq.ruta));
  const hayAdvertencias = (deteccion?.equipos ?? []).some((eq) => eq.advertencias.length > 0);

  const confirmar = async () => {
    const r = await importar.mutateAsync({
      filas: seleccionados.map((eq) => ({
        nombre: eq.nombre,
        ubicacion: eq.ubicacion,
        // Lo que esta en la carpeta "Taller" entra como herramienta: si no se
        // mandara, habria que recategorizar cien fichas a mano.
        clasificacion: eq.clasificacion,
      })),
    });
    setHecho(r);
  };

  if (hecho) {
    return (
      <Modal titulo="Importación terminada" abierto tamano="ancho" onCerrar={onCerrar}>
        <CuerpoVentana>
          <Alert variant="exito" role="status">
            <AlertDescription>
              Se crearon <strong>{hecho.creados} equipos</strong>.
              {hecho.yaExistian > 0 && (
                <> {hecho.yaExistian} ya estaban cargados y no se tocaron.</>
              )}
            </AlertDescription>
          </Alert>

          {hecho.ubicacionesCreadas.length > 0 && (
            <Nota>Sectores nuevos: {hecho.ubicacionesCreadas.join(', ')}.</Nota>
          )}

          {hecho.fallidos.length > 0 && (
            <Alert variant="aviso">
              <AlertDescription>
                <strong>{hecho.fallidos.length} no se pudieron cargar:</strong>
                <ul data-slot="fallidos" className="list-disc pl-5">
                  {hecho.fallidos.slice(0, 10).map((f, i) => (
                    <li key={`${f.nombre}-${i}`}>
                      {f.nombre || '(sin nombre)'} — {f.motivo}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <AccionesVentana>
            <Button onClick={onCerrar}>Listo</Button>
          </AccionesVentana>
        </CuerpoVentana>
      </Modal>
    );
  }

  return (
    <Modal titulo="Importar equipos desde una carpeta" abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Elegí la carpeta con las fotos de la planta. Cada subcarpeta se toma como el sector y
          cada nombre de archivo como el nombre del equipo. Lo que esté en la carpeta{' '}
          <strong>Taller</strong> entra como herramienta.{' '}
          <strong>Las fotos todavía no se suben</strong>: eso viene en la fase siguiente.
        </Nota>

        <SelectorArchivo
          carpeta
          icono={<FolderOpen />}
          titulo="Elegí la carpeta con las fotos de la planta"
          ayuda="Una subcarpeta por sector, una foto por equipo"
          ocupado={detectar.isPending ? 'Leyendo la carpeta…' : null}
          onElegir={elegirCarpeta}
        />

        {detectar.isPending && <Cargando />}
        {detectar.error && <MensajeError error={detectar.error} />}

        {deteccion && (
          <>
            <Cifras
              cifras={[
                { numero: deteccion.equipos.length, texto: 'detectados' },
                { numero: deteccion.ubicaciones.length, texto: 'sectores' },
                { numero: deteccion.descartados.length, texto: 'descartados' },
                { numero: seleccionados.length, texto: 'se importan' },
              ]}
            />

            {hayAdvertencias && (
              <Alert variant="aviso" role="note">
                <AlertDescription>
                  Las filas con advertencia vienen <strong>destildadas</strong>. Es más seguro
                  dejarlas afuera y cargarlas a mano que importar algo repetido. Revisalas y tildá
                  las que sí quieras.
                </AlertDescription>
              </Alert>
            )}

            <div className="max-h-100 overflow-y-auto">
              <TablaTarjetas angosta columnas={['Importar', 'Qué es', 'Sector', 'Advertencias']}>
                {deteccion.equipos.map((eq) => (
                  <Fila
                    key={eq.ruta}
                    className={descartadas.has(eq.ruta) ? 'text-muted-foreground' : undefined}
                  >
                    <CeldaTitulo className="py-1">
                      <Casilla
                        className="font-semibold"
                        etiqueta={
                          <span>
                            <span className="sr-only">Importar </span>
                            {eq.nombre}
                          </span>
                        }
                        marcada={!descartadas.has(eq.ruta)}
                        onCambio={() => alternar(eq.ruta)}
                      />
                    </CeldaTitulo>
                    <Celda etiqueta="Qué es">
                      {eq.clasificacion === 'HERRAMIENTA' ? (
                        <Badge variant="info">Herramienta</Badge>
                      ) : (
                        <span className="text-muted-foreground">Equipo</span>
                      )}
                    </Celda>
                    <Celda etiqueta="Sector">{eq.ubicacion}</Celda>
                    <Celda etiqueta="Advertencias">
                      {eq.advertencias.length === 0
                        ? '—'
                        : eq.advertencias.map((a) => (
                            <Badge key={a} variant="alerta" title={EXPLICACION_ADVERTENCIA[a]}>
                              {ETIQUETA_ADVERTENCIA[a]}
                            </Badge>
                          ))}
                    </Celda>
                  </Fila>
                ))}
              </TablaTarjetas>
            </div>

            {deteccion.descartados.length > 0 && (
              <Collapsible>
                <CollapsibleTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-auto min-h-8 text-left whitespace-normal text-muted-foreground max-sm:min-h-11"
                    />
                  }
                >
                  <ChevronRight
                    className="transition-transform group-aria-expanded/button:rotate-90"
                    aria-hidden
                  />
                  Ver por qué se descartaron {deteccion.descartados.length} archivos
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ul
                    data-slot="descartados"
                    className="list-disc pt-1 pl-6 text-sm text-muted-foreground"
                  >
                    {Object.entries(
                      deteccion.descartados.reduce<Record<string, number>>((acc, d) => {
                        acc[d.motivo] = (acc[d.motivo] ?? 0) + 1;
                        return acc;
                      }, {}),
                    ).map(([motivo, cuantos]) => (
                      <li key={motivo}>
                        {ETIQUETA_DESCARTE[motivo] ?? motivo}: {cuantos}
                      </li>
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            )}

            <Nota>
              Se puede correr de nuevo sin problema: un equipo que ya existe con el mismo nombre
              en el mismo sector no se duplica.
            </Nota>

            {importar.error && <MensajeError error={importar.error} />}

            <AccionesVentana>
              <Button variant="outline" onClick={onCerrar}>
                Cancelar
              </Button>
              <Button
                onClick={confirmar}
                disabled={seleccionados.length === 0 || importar.isPending}
              >
                {importar.isPending ? 'Importando…' : `Importar ${seleccionados.length} equipos`}
              </Button>
            </AccionesVentana>
          </>
        )}
      </CuerpoVentana>
    </Modal>
  );
}
