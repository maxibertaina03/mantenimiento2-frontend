import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useMarcarQrGenerado, useTodosLosEquipos } from '@/api/equipos';
import { useCatalogoEquipos } from '@/api/catalogosEquipo';
import {
  armarEtiquetas,
  baseDeLasEtiquetas,
  esDireccionLocal,
  etiquetasPorHoja,
  FORMATOS,
  imprimirEtiquetas,
} from '@/lib/etiquetaQr';
import { AccionesVentana, Campo, Casilla, CuerpoVentana, Nota } from './Campos';
import { Cifras, Lista, Renglon } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

/** Entran 21 por hoja, no 24: antes el numero estaba escrito a mano y mentia. */
const POR_HOJA = etiquetasPorHoja(FORMATOS.equipo);

/**
 * Cuántas etiquetas entran en una tanda: doce hojas A4.
 *
 * Es el mismo tope que acepta el endpoint que las marca como impresas. Los
 * equipos se traen recorriendo páginas, porque el listado no da más de 100 por
 * vez, y después se corta acá.
 */
const MAXIMO_POR_TANDA = 300;

/**
 * Genera las etiquetas con código QR para pegar en las máquinas.
 *
 * El QR lleva la dirección de la ficha del equipo, así que escanearlo con la
 * cámara del celular la abre directamente, con la foto, el historial y los
 * planes.
 *
 * Por defecto ofrece solo las que **todavía no tienen etiqueta**: son 326
 * máquinas y se etiquetan de a tandas, a medida que alguien baja a la planta
 * con las etiquetas impresas. Volver a imprimir las que ya están pegadas es
 * gasto de papel y confusión.
 */
export function EtiquetasQr({ onCerrar }: { onCerrar: () => void }) {
  const { ubicaciones } = useCatalogoEquipos();
  const [ubicacionId, setUbicacionId] = useState('');
  const [soloSinEtiqueta, setSoloSinEtiqueta] = useState(true);
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const { data, isLoading, error } = useTodosLosEquipos({
    ubicacionId: ubicacionId || undefined,
    sinQr: soloSinEtiqueta || undefined,
    ordenarPor: 'ubicacion',
  });
  const marcar = useMarcarQrGenerado();

  const todos = data ?? [];
  const equipos = todos.slice(0, MAXIMO_POR_TANDA);
  const base = baseDeLasEtiquetas();
  const direccionInservible = esDireccionLocal(base);
  const total = todos.length;
  const hayMasQueUnaTanda = total > equipos.length;

  const imprimir = async () => {
    setAviso(null);
    setPreparando(true);
    try {
      const listas = await armarEtiquetas(equipos);
      if (!imprimirEtiquetas(listas)) {
        setAviso(
          'El navegador bloqueó la ventana de impresión. Permitila para este sitio y probá de nuevo.',
        );
        return;
      }
      // Se marcan DESPUÉS de abrir la ventana: si la impresión no se abrió, no
      // tiene sentido dar por etiquetadas máquinas que nadie va a poder pegar.
      await marcar.mutateAsync(equipos.map((e) => e.id));
    } finally {
      setPreparando(false);
    }
  };

  return (
    <Modal titulo="Etiquetas QR" abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Cada etiqueta lleva el nombre de la máquina, su sector y un código QR. Al escanearlo con
          la cámara del celular se abre la ficha del equipo en el sistema.
        </Nota>

        <Nota>
          Los códigos van a apuntar a <code>{base}</code>
        </Nota>

        {/* Una etiqueta impresa con la dirección local es papel tirado: en el
            celular esa dirección no es ningún lado, y no se descubre hasta
            tenerlas pegadas en la planta. */}
        {direccionInservible && (
          <Alert variant="aviso" role="note">
            <AlertDescription>
              <strong>Esa dirección solo funciona en esta computadora.</strong> Si imprimís así, los
              códigos no van a abrir nada desde el celular. Entrá al sistema por su dirección real y
              generá las etiquetas desde ahí, o configurá <code>VITE_URL_PUBLICA</code>.
            </AlertDescription>
          </Alert>
        )}

        <Campo etiqueta="Sector">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={ubicacionId}
              onChange={(e) => setUbicacionId(e.target.value)}
            >
              <NativeSelectOption value="">Todos los sectores</NativeSelectOption>
              {(ubicaciones.data ?? []).map((u) => (
                <NativeSelectOption key={u.id} value={u.id}>
                  {u.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>

        <Casilla
          etiqueta="Solo las máquinas que todavía no tienen etiqueta"
          marcada={soloSinEtiqueta}
          onCambio={setSoloSinEtiqueta}
        />

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {data && equipos.length === 0 && (
          <EstadoVacio>
            {soloSinEtiqueta
              ? 'Todas las máquinas de este sector ya tienen su etiqueta impresa.'
              : 'No hay equipos en este sector.'}
          </EstadoVacio>
        )}

        {equipos.length > 0 && (
          <>
            <Cifras
              cifras={[
                { numero: equipos.length, texto: 'etiqueta(s) a imprimir' },
                {
                  numero: Math.ceil(equipos.length / POR_HOJA),
                  texto: `hoja(s) A4, ${POR_HOJA} por hoja`,
                },
              ]}
            />

            {hayMasQueUnaTanda && (
              <Nota>
                Hay {total} máquinas que cumplen el filtro. Se imprimen las primeras{' '}
                {equipos.length}; al terminar, volvé a entrar acá y van a aparecer las que faltan.
              </Nota>
            )}

            <Lista className="max-h-64 overflow-y-auto">
              {equipos.map((e) => (
                <Renglon key={e.id}>
                  <span>{e.nombre}</span>
                  <span className="text-right text-muted-foreground">
                    {e.ubicacionNombre ?? 'sin sector'}
                  </span>
                </Renglon>
              ))}
            </Lista>
          </>
        )}

        {aviso && (
          <Alert variant="aviso">
            <AlertDescription>{aviso}</AlertDescription>
          </Alert>
        )}
        {marcar.error && <MensajeError error={marcar.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button
            onClick={imprimir}
            disabled={equipos.length === 0 || preparando || marcar.isPending || direccionInservible}
            title={
              direccionInservible
                ? 'La dirección de los códigos solo funciona en esta computadora'
                : undefined
            }
          >
            <Printer aria-hidden />
            {preparando ? 'Generando…' : `Generar e imprimir ${equipos.length}`}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
