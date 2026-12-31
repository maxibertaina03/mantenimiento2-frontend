import { FolderOpen, Upload } from 'lucide-react';
import { useState } from 'react';
import { useCambiarFotoEquipo, useTodosLosEquipos } from '@/api/equipos';
import { comprimirImagen } from '@/lib/comprimirImagen';
import { emparejarFotos, type ResultadoEmparejado } from '@/lib/emparejarFotos';
import { AccionesVentana, Casilla, CuerpoVentana, Nota } from './Campos';
import { Cifras, Lista, Renglon } from './Datos';
import { Cargando, MensajeError } from './Estados';
import { Modal } from './Modal';
import { TituloSeccion } from './Pagina';
import { SelectorArchivo } from './SelectorArchivo';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Progress } from './ui/progress';

/** Cuántas fotos se suben a la vez. */
const EN_PARALELO = 3;

interface Progreso {
  hechas: number;
  total: number;
  actual: string;
  fallidas: { nombre: string; motivo: string }[];
}

/**
 * Carga las fotos de todas las máquinas de una vez, desde la carpeta.
 *
 * Existe porque subirlas de a una es inviable: son 326 equipos, y las fotos ya
 * están todas en la misma carpeta de la que salieron los equipos, ordenadas por
 * sector. El nombre del archivo es el nombre del equipo.
 *
 * Las imágenes se achican en el navegador antes de subir, igual que en la ficha:
 * las 522 originales pesan 190 MB y no entrarían en el plan gratuito de
 * Supabase. Achicadas quedan en una fracción sin que se note en pantalla.
 *
 * Sube de a tres a la vez: de a una tarda demasiado, y todas juntas satura al
 * servidor, que en el plan gratuito tiene poca memoria.
 */
export function CargarFotosPlanta({ onCerrar }: { onCerrar: () => void }) {
  // Recorre las páginas: el servidor no acepta más de 100 por página, y acá
  // hace falta el padrón entero para poder cruzarlo con los archivos.
  const { data, isLoading, error } = useTodosLosEquipos();
  const cambiarFoto = useCambiarFotoEquipo();

  const [resultado, setResultado] = useState<ResultadoEmparejado | null>(null);
  const [reemplazar, setReemplazar] = useState(false);
  const [progreso, setProgreso] = useState<Progreso | null>(null);
  const [terminado, setTerminado] = useState(false);

  const equipos = data ?? [];

  const alElegirCarpeta = (archivos: File[]) => {
    setTerminado(false);
    setProgreso(null);
    setResultado(emparejarFotos(archivos, equipos));
  };

  /** Las que se van a subir según la casilla de reemplazar. */
  const aSubir = (resultado?.emparejadas ?? []).filter((e) => reemplazar || !e.yaTeniaFoto);

  const subir = async () => {
    const fallidas: { nombre: string; motivo: string }[] = [];
    let hechas = 0;
    setProgreso({ hechas: 0, total: aSubir.length, actual: '', fallidas });

    // Se avanza de a tres tomando de una cola compartida: así una foto pesada
    // no frena a las otras dos, y nunca hay más de tres subidas en vuelo.
    const cola = [...aSubir];
    const trabajador = async () => {
      for (;;) {
        const item = cola.shift();
        if (!item) return;
        setProgreso({ hechas, total: aSubir.length, actual: item.equipo.nombre, fallidas });
        try {
          const img = await comprimirImagen(item.archivo);
          await cambiarFoto.mutateAsync({
            id: item.equipo.id,
            imagenBase64: img.base64,
            nombreArchivo: img.nombreArchivo,
          });
        } catch (e) {
          fallidas.push({
            nombre: item.equipo.nombre,
            motivo: e instanceof Error ? e.message : 'no se pudo subir',
          });
        }
        hechas += 1;
        setProgreso({ hechas, total: aSubir.length, actual: item.equipo.nombre, fallidas });
      }
    };

    await Promise.all(Array.from({ length: EN_PARALELO }, trabajador));
    setTerminado(true);
  };

  const subiendo = progreso !== null && !terminado;

  return (
    <Modal titulo="Cargar fotos desde la carpeta" abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {!resultado && data && (
          <>
            <Nota>
              Elegí la carpeta con las fotos de las máquinas. Cada foto se asigna al equipo cuyo
              nombre coincide con el del archivo, dentro de su sector. La carpeta{' '}
              <strong>manuales</strong> se saltea: son PDF, no fotos de equipos.
            </Nota>
            <Nota>
              No sale nada de tu equipo hasta que confirmes: primero se muestra qué se encontró.
            </Nota>
            <SelectorArchivo
              carpeta
              accept="image/*"
              icono={<FolderOpen />}
              titulo="Elegir la carpeta"
              ayuda="Una subcarpeta por sector, una foto por equipo"
              onElegir={alElegirCarpeta}
            />
          </>
        )}

        {resultado && !progreso && (
          <>
            <Cifras
              cifras={[
                { numero: resultado.emparejadas.length, texto: 'fotos reconocidas' },
                resultado.sinEquipo.length > 0 && {
                  numero: resultado.sinEquipo.length,
                  texto: 'sin equipo',
                },
                resultado.equiposSinArchivo.length > 0 && {
                  numero: resultado.equiposSinArchivo.length,
                  texto: 'equipos sin foto',
                },
              ]}
            />

            <Casilla
              etiqueta="Reemplazar también las que ya tienen foto cargada"
              marcada={reemplazar}
              onCambio={setReemplazar}
            />

            {aSubir.length === 0 ? (
              <Alert variant="aviso" role="note">
                <AlertDescription>
                  No hay nada para subir. Todas las máquinas reconocidas ya tienen su foto; tildá la
                  casilla de arriba si querés reemplazarlas.
                </AlertDescription>
              </Alert>
            ) : (
              <Nota>
                Se van a subir <strong>{aSubir.length}</strong> fotos. Cada una se achica en tu
                navegador antes de salir, así que tarda un rato. No cierres esta ventana.
              </Nota>
            )}

            {resultado.sinEquipo.length > 0 && (
              <>
                <TituloSeccion>Archivos sin equipo</TituloSeccion>
                <Nota>
                  No hay ninguna máquina con ese nombre. Suelen ser fotos con nombre automático del
                  celular, o máquinas que todavía no están cargadas.
                </Nota>
                <Lista className="max-h-64 overflow-y-auto">
                  {resultado.sinEquipo.slice(0, 40).map((a) => (
                    <Renglon key={`${a.sector}-${a.nombre}`}>
                      <span className="min-w-0 wrap-anywhere">{a.nombre}</span>
                      <span className="text-right text-muted-foreground">
                        {a.sector ?? 'sin sector'}
                      </span>
                    </Renglon>
                  ))}
                </Lista>
                {resultado.sinEquipo.length > 40 && (
                  <Nota>y {resultado.sinEquipo.length - 40} más.</Nota>
                )}
              </>
            )}
          </>
        )}

        {progreso && (
          <>
            <TituloSeccion>{terminado ? 'Listo' : 'Subiendo…'}</TituloSeccion>
            <Progress
              aria-label="Fotos subidas"
              value={progreso.total === 0 ? 1 : progreso.hechas}
              max={Math.max(1, progreso.total)}
              className="[&_[data-slot=progress-track]]:h-2"
            />
            <Nota>
              {progreso.hechas} de {progreso.total}
              {!terminado && progreso.actual && ` · ${progreso.actual}`}
            </Nota>

            {terminado && (
              <Alert variant={progreso.fallidas.length === 0 ? 'exito' : 'aviso'} role="status">
                <AlertDescription>
                  Se subieron <strong>{progreso.hechas - progreso.fallidas.length}</strong> fotos
                  {progreso.fallidas.length > 0 && (
                    <>
                      {' '}
                      y fallaron <strong>{progreso.fallidas.length}</strong>. Podés volver a entrar
                      acá: las que ya subieron no se repiten
                    </>
                  )}
                  .
                </AlertDescription>
              </Alert>
            )}

            {progreso.fallidas.length > 0 && (
              <Lista className="max-h-64 overflow-y-auto">
                {progreso.fallidas.map((f) => (
                  <Renglon key={f.nombre}>
                    <span className="min-w-0 wrap-anywhere">{f.nombre}</span>
                    <span className="text-right text-muted-foreground">{f.motivo}</span>
                  </Renglon>
                ))}
              </Lista>
            )}
          </>
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar} disabled={subiendo}>
            {terminado ? 'Listo' : 'Cerrar'}
          </Button>
          {resultado && !progreso && aSubir.length > 0 && (
            <Button onClick={subir}>
              <Upload aria-hidden />
              Subir {aSubir.length} fotos
            </Button>
          )}
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
