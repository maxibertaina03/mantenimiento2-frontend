import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useConfirmarToma, useContarEnCero, useToma } from '@/api/inventario';
import { ElegirColumnas } from '@/componentes/ElegirColumnas';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { CampoBuscar, TituloSeccion } from '@/componentes/Pagina';
import { Pestanas, type Pestana } from '@/componentes/Pestanas';
import { CabeceraToma } from '@/componentes/tomaInventario/CabeceraToma';
import { ConfirmarCeros } from '@/componentes/tomaInventario/ConfirmarCeros';
import { ConfirmarToma, ResultadoDeConfirmar } from '@/componentes/tomaInventario/ConfirmarToma';
import { difiere, enCero, resuelto } from '@/componentes/tomaInventario/conteo';
import { RenglonConteo } from '@/componentes/tomaInventario/RenglonConteo';
import { ReubicarMaterial } from '@/componentes/tomaInventario/ReubicarMaterial';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { leerEscaneo, useEscaneoSuelto } from '@/lib/escaneo';
import {
  COLUMNAS_INFORME_TOMA,
  descargarInforme,
  filasReubicados,
} from '@/lib/pdfTomaInventario';
import { P, usePuede } from '@/lib/permisos';
import type { RenglonToma, ResultadoConfirmacion } from '@/tipos/inventario';

type Vista = 'porContar' | 'enCero' | 'contados' | 'diferencias' | 'recontar' | 'todos';

/**
 * Una toma de inventario: contar, mirar las diferencias y ajustar.
 *
 * Mientras se cuenta no se muestra cuánto figura: el que cuenta escribe lo
 * que ve, no lo que espera ver. Las diferencias aparecen en su propia pestaña,
 * para revisarlas antes de confirmar.
 *
 * Pensada para el celular: un renglón por material, ordenados como se recorre
 * el pañol, y lo contado se guarda al salir del campo. Escanear el QR de un
 * material lo trae directo.
 */
export function TomaInventarioPage() {
  const { id = '' } = useParams();
  const puede = usePuede();
  const { data, isLoading, error } = useToma(id);
  const confirmar = useConfirmarToma(id);

  const [vista, setVista] = useState<Vista | null>(null);
  const [buscar, setBuscar] = useState('');
  const [soloMaterial, setSoloMaterial] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoConfirmacion | null>(null);
  const [reubicando, setReubicando] = useState<RenglonToma | null>(null);
  const [confirmandoCeros, setConfirmandoCeros] = useState(false);
  const [salteados, setSalteados] = useState<string[]>([]);
  const [eligiendoInforme, setEligiendoInforme] = useState(false);
  const contarEnCero = useContarEnCero(id);

  // Escanear la etiqueta de un material (con el cursor fuera de un campo) lo trae.
  useEscaneoSuelto(Boolean(data), (escaneo) => {
    if (escaneo.clase === 'material' || escaneo.clase === 'sin-dato') setSoloMaterial(escaneo.id);
  });

  const renglones = data?.renglones ?? [];
  const cuenta = useMemo(
    () => ({
      porContar: renglones.filter((r) => r.contado === null && !enCero(r)).length,
      enCero: renglones.filter(enCero).length,
      contados: renglones.filter((r) => r.contado !== null).length,
      diferencias: renglones.filter(difiere).length,
      recontar: renglones.filter((r) => r.resultado === 'RECONTAR').length,
      todos: renglones.length,
    }),
    [renglones],
  );

  if (isLoading) return <Cargando />;
  if (error) return <MensajeError error={error} />;
  if (!data) return null;

  const abierta = data.toma.estado === 'ABIERTA';
  const puedeContar = abierta && puede(P.INVENTARIO_CONTAR);
  const puedeConfirmar = abierta && puede(P.INVENTARIO_AJUSTAR);
  /** Contados que todavía no se confirmaron: lo que «Confirmar» va a procesar. */
  const porConfirmar = renglones.filter((r) => r.contado !== null && !resuelto(r)).length;
  // Abierta: lo que falta contar (o volver a contar); cerrada: todo.
  // Si ya no queda nada por contar pero sí en cero, se arranca por ahí.
  const vistaActual: Vista =
    vista ??
    (!abierta
      ? 'todos'
      : cuenta.recontar > 0
        ? 'recontar'
        : cuenta.porContar === 0 && cuenta.enCero > 0
          ? 'enCero'
          : 'porContar');

  const texto = buscar.trim().toLocaleLowerCase('es');
  const visibles = renglones.filter((r) => {
    if (soloMaterial) return r.materialId === soloMaterial;
    if (texto && !r.materialNombre.toLocaleLowerCase('es').includes(texto)) return false;
    if (vistaActual === 'porContar') return r.contado === null && !enCero(r);
    if (vistaActual === 'enCero') return enCero(r);
    if (vistaActual === 'contados') return r.contado !== null;
    if (vistaActual === 'diferencias') return difiere(r);
    if (vistaActual === 'recontar') return r.resultado === 'RECONTAR';
    return true;
  });

  // Agrupados por estantería, como se recorre el pañol.
  const grupos: { titulo: string; renglones: RenglonToma[] }[] = [];
  for (const r of visibles) {
    const titulo = r.estanteriaNombre ? `Estantería ${r.estanteriaNombre}` : 'Sin ubicación';
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.titulo === titulo) ultimo.renglones.push(r);
    else grupos.push({ titulo, renglones: [r] });
  }

  const pestanas: Pestana<Vista>[] = [
    { id: 'porContar', titulo: 'Por contar', cuenta: cuenta.porContar },
    ...(abierta && cuenta.enCero > 0
      ? [{ id: 'enCero' as const, titulo: 'En cero', cuenta: cuenta.enCero }]
      : []),
    { id: 'contados', titulo: 'Contados', cuenta: cuenta.contados },
    { id: 'diferencias', titulo: 'Con diferencia', cuenta: cuenta.diferencias },
    ...(cuenta.recontar > 0
      ? [{ id: 'recontar' as const, titulo: 'Volver a contar', cuenta: cuenta.recontar }]
      : []),
    { id: 'todos', titulo: 'Todos', cuenta: cuenta.todos },
  ];

  const cambiarBusqueda = (valor: string) => {
    // Una pistola escribe la dirección de la etiqueta en el campo.
    const escaneo = leerEscaneo(valor);
    if (escaneo && (escaneo.clase === 'material' || escaneo.clase === 'sin-dato')) {
      setSoloMaterial(escaneo.id);
      setBuscar('');
    } else {
      setBuscar(valor);
    }
  };

  return (
    <>
      <CabeceraToma
        detalle={data}
        puedeConfirmar={puedeConfirmar}
        porConfirmar={porConfirmar}
        onConfirmar={() => setConfirmando(true)}
        onInforme={() => setEligiendoInforme(true)}
      />

      {resultado && (
        <div className="mb-4">
          <ResultadoDeConfirmar resultado={resultado} />
        </div>
      )}

      <Pestanas<Vista | ''>
        etiqueta="Qué mostrar"
        pestanas={pestanas}
        // Con un material escaneado no hay ninguna elegida: tocar cualquiera
        // vuelve a la lista.
        elegida={soloMaterial ? '' : vistaActual}
        onCambio={(v) => {
          if (v) setVista(v);
          setSoloMaterial(null);
        }}
      >
        <CampoBuscar
          valor={buscar}
          onCambio={cambiarBusqueda}
          placeholder="Buscar material, o escanear su QR…"
        />

        {soloMaterial && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span role="status">Mostrando el material escaneado.</span>
            <Button
              variant="outline"
              className="bg-card max-sm:h-11"
              onClick={() => setSoloMaterial(null)}
            >
              <X aria-hidden />
              Ver todos
            </Button>
          </div>
        )}

        {!soloMaterial && vistaActual === 'porContar' && abierta && cuenta.enCero > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span>
              Además hay <strong>{cuenta.enCero}</strong> que figuran en 0.
            </span>
            <Button
              variant="link"
              className="px-0 max-sm:h-11"
              onClick={() => setVista('enCero')}
            >
              Ver «En cero»
            </Button>
          </div>
        )}

        {!soloMaterial && vistaActual === 'enCero' && cuenta.enCero > 0 && (
          <Card className="[--card-spacing:--spacing(4)]">
            <CardContent className="flex-row flex-wrap items-center justify-between">
              <p data-slot="en-cero" className="flex-[1_1_18rem]">
                Estos <strong>{cuenta.enCero}</strong> figuran en 0. Mirá el estante: si alguno
                tiene algo, escribí la cantidad y sale de esta lista. Los demás, confirmalos juntos.
              </p>
              {puedeContar && (
                <Button
                  className="max-sm:h-11 max-sm:w-full"
                  disabled={contarEnCero.isPending}
                  onClick={() => setConfirmandoCeros(true)}
                >
                  <Check aria-hidden />
                  Confirmar que están en 0
                </Button>
              )}
              {contarEnCero.error && <MensajeError error={contarEnCero.error} />}
            </CardContent>
          </Card>
        )}

        {salteados.length > 0 && (
          <Alert variant="aviso">
            <AlertDescription>
              No se contaron en 0 porque mientras tanto les entró stock:{' '}
              <strong>{salteados.join(', ')}</strong>. Contalos en «Por contar».
            </AlertDescription>
          </Alert>
        )}

        {visibles.length === 0 && (
          <EstadoVacio>
            {soloMaterial
              ? 'Ese material no está en esta toma.'
              : vistaActual === 'porContar'
                ? 'No queda nada por contar.'
                : 'No hay nada para mostrar acá.'}
          </EstadoVacio>
        )}

        {grupos.map((g) => (
          <section key={g.titulo} data-slot="grupo-toma" className="flex flex-col gap-2">
            <TituloSeccion nivel={2} className="mt-1">
              {g.titulo}
            </TituloSeccion>
            <ul data-slot="renglones-toma" className="flex flex-col gap-2">
              {g.renglones.map((r) => (
                <RenglonConteo
                  key={r.id}
                  tomaId={id}
                  renglon={r}
                  editable={puedeContar && !resuelto(r)}
                  // Lo que figura recién se muestra cuando ya se contó: el que cuenta
                  // escribe lo que ve, no lo que espera ver.
                  mostrarFigura={r.contado !== null}
                  // Cambiarlo de lugar se puede aunque ya esté confirmado: la
                  // ubicación no tiene que ver con el stock.
                  onReubicar={puedeContar ? () => setReubicando(r) : undefined}
                />
              ))}
            </ul>
          </section>
        ))}

        {data.reubicaciones.length > 0 && (
          <Card className="[--card-spacing:--spacing(4)]">
            <CardContent>
              <TituloSeccion nivel={2}>
                Reubicados en esta toma · {data.reubicaciones.length}
              </TituloSeccion>
              <ul data-slot="reubicados" className="grid list-disc gap-1 pl-5 text-sm">
                {filasReubicados(data.reubicaciones).map(([material, desde, hacia, quien], i) => (
                  <li key={data.reubicaciones[i].id}>
                    <strong>{material}</strong>: {desde} → {hacia}
                    <span className="text-muted-foreground"> · {quien}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </Pestanas>

      {confirmandoCeros && (
        <ConfirmarCeros
          cuantos={cuenta.enCero}
          pendiente={contarEnCero.isPending}
          onCancelar={() => setConfirmandoCeros(false)}
          onConfirmar={() =>
            contarEnCero.mutate(
              renglones.filter(enCero).map((r) => r.id),
              {
                onSuccess: (res) => {
                  setSalteados(res.salteados);
                  setConfirmandoCeros(false);
                },
                onError: () => setConfirmandoCeros(false),
              },
            )
          }
        />
      )}

      {eligiendoInforme && (
        <ElegirColumnas
          titulo="Informe de la toma"
          reporte="informe-toma"
          columnas={COLUMNAS_INFORME_TOMA}
          muestra={renglones.filter((r) => r.contado !== null)}
          formatos={['pdf']}
          onExportar={(_, elegidas) => {
            void descargarInforme(data, elegidas);
            setEligiendoInforme(false);
          }}
          onCerrar={() => setEligiendoInforme(false)}
        />
      )}

      {reubicando && (
        <ReubicarMaterial tomaId={id} renglon={reubicando} onCerrar={() => setReubicando(null)} />
      )}

      {confirmando && (
        <ConfirmarToma
          detalle={data}
          pendiente={confirmar.isPending}
          error={confirmar.error}
          onCancelar={() => setConfirmando(false)}
          onConfirmar={async () => {
            try {
              const res = await confirmar.mutateAsync();
              setResultado(res);
              setConfirmando(false);
              setVista(null);
            } catch {
              // El rechazo se muestra en el modal.
            }
          }}
        />
      )}
    </>
  );
}
