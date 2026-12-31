import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarResponsable,
  useCrearResponsable,
  useEliminarResponsable,
  useResponsables,
  useUnificarResponsables,
  type Responsable,
} from '@/api/responsables';
import { confirmar } from '@/lib/confirmar';
import { AccionesVentana, Campo, CuerpoVentana, Nota } from './Campos';
import { Lista } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { RenglonCatalogo } from './RenglonCatalogo';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';

/** La clave con la que se comparan dos nombres: sin acentos ni mayúsculas. */
function clave(nombre: string): string {
  return nombre
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * Pares que PODRÍAN ser la misma persona cargada dos veces.
 *
 * Solo se marcan los casos en que un nombre completo es el principio del otro:
 * "Julieta" dentro de "Julieta Redolfi". Es deliberadamente conservador. En el
 * inventario real conviven "Jose ignacio Carassai" y "José Luis Carassai", que
 * son dos personas distintas, y cualquier regla más suelta las junta.
 *
 * Por eso esto solo SUGIERE. Quien sabe quién es quién es quien usa el sistema.
 */
export function paresSospechosos(responsables: Responsable[]): [Responsable, Responsable][] {
  const pares: [Responsable, Responsable][] = [];
  for (const a of responsables) {
    for (const b of responsables) {
      if (a.id >= b.id) continue;
      const ka = clave(a.nombre);
      const kb = clave(b.nombre);
      const corto = ka.length <= kb.length ? ka : kb;
      const largo = ka.length <= kb.length ? kb : ka;
      // Prefijo de palabra completa: "julieta" en "julieta redolfi" sí,
      // "jose" en "josefina" no.
      if (largo !== corto && largo.startsWith(corto + ' ')) {
        pares.push(ka.length <= kb.length ? [b, a] : [a, b]);
      }
    }
  }
  return pares;
}

/**
 * Las personas y sectores que tienen equipos de informática a cargo.
 *
 * No son usuarios del sistema, y esa es toda la razón por la que existen: antes
 * cada persona a la que se le asignaba una notebook entraba como usuario con un
 * correo inventado y un rol que nunca usaba.
 */
export function ResponsablesEquipo({ onCerrar }: { onCerrar: () => void }) {
  const { data, isLoading, error } = useResponsables(false);
  const crear = useCrearResponsable();
  const actualizar = useActualizarResponsable();
  const eliminar = useEliminarResponsable();
  const unificar = useUnificarResponsables();

  const [nombre, setNombre] = useState('');
  const [sector, setSector] = useState('');

  const responsables = data ?? [];
  const sospechosos = paresSospechosos(responsables.filter((r) => r.activo));

  const agregar = async () => {
    const limpio = nombre.trim();
    if (!limpio) return;
    await crear.mutateAsync({ nombre: limpio, sector: sector.trim() || undefined });
    setNombre('');
    setSector('');
  };

  const juntar = async (queda: Responsable, seAbsorbe: Responsable) => {
    const seguir = await confirmar({
      titulo: `¿"${seAbsorbe.nombre}" es la misma persona que "${queda.nombre}"?`,
      detalle:
        `Sus ${seAbsorbe.equipos} equipo(s) y su historial pasan a "${queda.nombre}", y ` +
        `"${seAbsorbe.nombre}" queda desactivado. No se borra: si te equivocaste, se puede reactivar.`,
      aceptar: 'Sí, juntarlos',
    });
    if (!seguir) return;
    await unificar.mutateAsync({ queda: queda.id, seAbsorbe: seAbsorbe.id });
  };

  const borrar = async (r: Responsable) => {
    if (!(await confirmar({
      titulo: `¿Eliminar a "${r.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(r.id);
  };

  return (
    <Modal titulo="Responsables de equipos" abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          Quién tiene cada equipo de informática. <strong>No son usuarios del sistema</strong>: no
          tienen clave ni entran a ningún lado. Puede ser una persona, o un sector entero.
        </Nota>

        <div className="flex flex-wrap items-end gap-3">
          <Campo etiqueta="Nombre" className="w-auto min-w-0 flex-[1_1_14rem]">
            {(p) => (
              <Input
                {...p}
                value={nombre}
                placeholder="Julieta Redolfi, Operarios de expedición…"
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void agregar();
                  }
                }}
              />
            )}
          </Campo>
          <Campo etiqueta="Sector (opcional)" className="w-auto min-w-0 flex-[1_1_11rem]">
            {(p) => (
              <Input
                {...p}
                value={sector}
                placeholder="Administración"
                onChange={(e) => setSector(e.target.value)}
              />
            )}
          </Campo>
          <Button
            className="max-sm:h-11 max-sm:w-full"
            onClick={agregar}
            disabled={!nombre.trim() || crear.isPending}
          >
            <Plus aria-hidden />
            {crear.isPending ? 'Agregando…' : 'Agregar'}
          </Button>
        </div>

        {crear.error && <MensajeError error={crear.error} />}
        {eliminar.error && <MensajeError error={eliminar.error} />}
        {unificar.error && <MensajeError error={unificar.error} />}

        {sospechosos.length > 0 && (
          <Alert variant="aviso" role="note">
            <AlertDescription className="grid gap-3">
              <span>
                <strong>Puede que alguno esté cargado dos veces.</strong> La importación original
                tomó los nombres como venían en la planilla. Revisá estos casos: si son la misma
                persona, juntalos; si no, dejalos como están.
              </span>
              <ul data-slot="repetidos" className="grid gap-2 text-foreground">
                {sospechosos.map(([largo, corto]) => (
                  <li
                    key={`${largo.id}-${corto.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2"
                  >
                    <span>
                      <strong>{corto.nombre}</strong> ({corto.equipos} equipo(s)) y{' '}
                      <strong>{largo.nombre}</strong> ({largo.equipos} equipo(s))
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-8 py-1.5 whitespace-normal max-sm:min-h-11 max-sm:w-full"
                      disabled={unificar.isPending}
                      onClick={() => juntar(largo, corto)}
                    >
                      Son la misma: dejar «{largo.nombre}»
                    </Button>
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {data && responsables.length === 0 && (
          <EstadoVacio>Todavía no hay ningún responsable cargado.</EstadoVacio>
        )}

        {responsables.length > 0 && (
          <Lista>
            {responsables.map((r) => (
              // Solo se borra al que nunca tuvo nada. Si figura en el historial,
              // borrarlo dejaría tramos sin decir quién tenía el equipo; lo
              // correcto es desactivarlo.
              <RenglonCatalogo
                key={r.id}
                nombre={r.nombre}
                uso={r.equipos === 0 ? 'sin equipos' : `${r.equipos} equipo(s)`}
                activo={r.activo}
                onAlternar={() => actualizar.mutate({ id: r.id, activo: !r.activo })}
                onEliminar={
                  r.equipos === 0 && r.asignaciones === 0 ? () => borrar(r) : undefined
                }
              >
                {r.nombre}
                {r.sector && <span className="text-xs text-muted-foreground"> · {r.sector}</span>}
              </RenglonCatalogo>
            ))}
          </Lista>
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
