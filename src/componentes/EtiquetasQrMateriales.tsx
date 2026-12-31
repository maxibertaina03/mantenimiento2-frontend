import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useMarcarQrMaterial, useTodosLosMateriales } from '@/api/materiales';
import { useCategorias } from '@/api/categorias';
import {
  FORMATOS,
  armarEtiquetasMateriales,
  baseDeLasEtiquetas,
  esDireccionLocal,
  etiquetasPorHoja,
  imprimirEtiquetas,
} from '@/lib/etiquetaQr';
import { AccionesVentana, Campo, Casilla, CuerpoVentana, Nota } from './Campos';
import { Lista, Renglon } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

/** El formato chico, para pegar en la cara de una caja de 30 × 85 mm. */
const FORMATO = FORMATOS.material;
const POR_HOJA = etiquetasPorHoja(FORMATO);

/** Cuántas etiquetas entran en una tanda. */
const MAXIMO_POR_TANDA = 200;

/**
 * Etiquetas con código QR para pegar en el estante de cada material.
 *
 * Al escanearla se abre la ficha: cuánto hay ahora, de qué categoría es, su
 * historial de movimientos, y desde ahí se puede cargar una entrada o salida.
 *
 * Por defecto ofrece solo los que **todavía no tienen etiqueta**: son más de
 * novecientos materiales y se etiquetan de a tandas, a medida que alguien
 * recorre el depósito.
 */
export function EtiquetasQrMateriales({ onCerrar }: { onCerrar: () => void }) {
  const { data: categorias } = useCategorias();
  const [categoriaId, setCategoriaId] = useState('');
  const [soloSinEtiqueta, setSoloSinEtiqueta] = useState(true);
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const { data, isLoading, error } = useTodosLosMateriales('activos', {
    sinQr: soloSinEtiqueta || undefined,
    categoriaId: categoriaId || undefined,
  });
  const marcar = useMarcarQrMaterial();

  const todos = data ?? [];
  const materiales = todos.slice(0, MAXIMO_POR_TANDA);
  const base = baseDeLasEtiquetas();
  const direccionInservible = esDireccionLocal(base);
  const hayMasQueUnaTanda = todos.length > materiales.length;

  const imprimir = async () => {
    setAviso(null);
    setPreparando(true);
    try {
      const listas = await armarEtiquetasMateriales(materiales);
      if (!imprimirEtiquetas(listas, FORMATOS.material)) {
        setAviso(
          'El navegador bloqueó la ventana de impresión. Permitila para este sitio y probá de nuevo.',
        );
        return;
      }
      // Se marcan DESPUÉS de abrir la ventana: si la impresión no se abrió, no
      // tiene sentido dar por etiquetados materiales que nadie va a poder pegar.
      await marcar.mutateAsync(materiales.map((m) => m.id));
    } finally {
      setPreparando(false);
    }
  };

  return (
    <Modal titulo="Etiquetas QR de materiales" abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Cada etiqueta lleva el nombre del material, su categoría y un código QR. Al escanearlo se
          abre la ficha: cuánto hay, el historial, y desde ahí se puede cargar un movimiento.
        </Nota>

        <Nota>
          Miden <strong>{FORMATO.ancho} × {FORMATO.alto} mm</strong>, para pegar en la cara de una
          caja de 85 × 30 mm sin que sobresalgan.
        </Nota>

        {/* La cantidad NO va impresa y conviene decirlo, porque es lo primero
            que alguien va a esperar ver en la etiqueta. */}
        <Alert variant="aviso" role="note">
          <AlertDescription>
            La etiqueta <strong>no lleva la cantidad impresa</strong>. El stock cambia todos los
            días y una etiqueta que dice «quedan 12» miente al día siguiente. La cantidad se ve al
            escanear, siempre actualizada.
          </AlertDescription>
        </Alert>

        <Nota>
          Los códigos van a apuntar a <code>{base}</code>
        </Nota>

        {direccionInservible && (
          <Alert variant="aviso" role="note">
            <AlertDescription>
              <strong>Esa dirección solo funciona en esta computadora.</strong> Si imprimís así, los
              códigos no van a abrir nada desde el celular. Entrá al sistema por su dirección real y
              generá las etiquetas desde ahí.
            </AlertDescription>
          </Alert>
        )}

        <Campo etiqueta="Categoría">
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
            >
              <NativeSelectOption value="">Todas las categorías</NativeSelectOption>
              {(categorias ?? []).map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>

        <Casilla
          etiqueta="Solo los materiales que todavía no tienen etiqueta"
          marcada={soloSinEtiqueta}
          onCambio={setSoloSinEtiqueta}
        />

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {data && materiales.length === 0 && (
          <EstadoVacio>
            {soloSinEtiqueta
              ? 'Todos los materiales de esta categoría ya tienen su etiqueta impresa.'
              : 'No hay materiales en esta categoría.'}
          </EstadoVacio>
        )}

        {materiales.length > 0 && (
          <>
            <div
              data-slot="cantidad"
              className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-y py-3"
            >
              <span>
                <b className="text-lg">{materiales.length}</b> etiqueta(s) a imprimir
              </span>
              <span className="text-sm text-muted-foreground">
                {Math.ceil(materiales.length / POR_HOJA)} hoja(s) A4, {POR_HOJA} por hoja
              </span>
            </div>

            {hayMasQueUnaTanda && (
              <Nota>
                Hay {todos.length} materiales que cumplen el filtro. Se imprimen los primeros{' '}
                {materiales.length}; al terminar, volvé a entrar acá y van a aparecer los que faltan.
              </Nota>
            )}

            <Lista className="max-h-64 overflow-y-auto">
              {materiales.map((m) => (
                <Renglon key={m.id}>
                  <span>{m.nombre}</span>
                  <span className="text-right text-muted-foreground">
                    {m.categoriaNombre ?? 'sin categoría'}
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
            disabled={
              materiales.length === 0 || preparando || marcar.isPending || direccionInservible
            }
            title={
              direccionInservible
                ? 'La dirección de los códigos solo funciona en esta computadora'
                : undefined
            }
          >
            <Printer aria-hidden />
            {preparando ? 'Generando…' : `Generar e imprimir ${materiales.length}`}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
