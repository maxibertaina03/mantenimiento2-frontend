import { useEffect, useMemo, useState } from 'react';
import {
  ROLES,
  useCatalogoPermisos,
  useGuardarPermisos,
  usePermisosPorRol,
  type Rol,
} from '@/api/permisos';
import { Campo, Casilla } from '@/componentes/Campos';
import { Lista, Renglon } from '@/componentes/Datos';
import { Cargando, MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader } from '@/componentes/ui/card';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';

/**
 * Qué puede hacer cada rol.
 *
 * Los permisos existentes salen del servidor y no de una lista escrita acá:
 * así, si mañana aparece un permiso nuevo, aparece solo en esta pantalla en vez
 * de faltar hasta que alguien se acuerde de agregarlo de los dos lados.
 *
 * Importa entender qué NO hace esta pantalla: no esconde botones, reparte
 * permisos de verdad. Quien decide si una acción pasa es el servidor, y lo que
 * se marca acá es exactamente lo que el servidor va a exigir.
 */
export function PermisosPage() {
  const catalogo = useCatalogoPermisos();
  const porRol = usePermisosPorRol();
  const guardar = useGuardarPermisos();

  const [rol, setRol] = useState<Rol>('GERENCIA');
  const [marcados, setMarcados] = useState<Set<string> | null>(null);

  // Al cambiar de rol, se parte de lo que está guardado.
  useEffect(() => {
    if (porRol.data) setMarcados(new Set(porRol.data[rol] ?? []));
  }, [rol, porRol.data]);

  const grupos = useMemo(() => {
    const mapa = new Map<string, { permiso: string; etiqueta: string }[]>();
    for (const item of catalogo.data ?? []) {
      if (!mapa.has(item.grupo)) mapa.set(item.grupo, []);
      mapa.get(item.grupo)!.push({ permiso: item.permiso, etiqueta: item.etiqueta });
    }
    return [...mapa.entries()];
  }, [catalogo.data]);

  const guardados = porRol.data?.[rol] ?? [];
  const hayCambios =
    marcados !== null &&
    (marcados.size !== guardados.length || guardados.some((p) => !marcados.has(p)));

  const esAdmin = rol === 'ADMIN';
  const definicion = ROLES.find((r) => r.rol === rol);

  const alternar = (permiso: string) => {
    setMarcados((previos) => {
      const copia = new Set(previos ?? []);
      if (copia.has(permiso)) copia.delete(permiso);
      else copia.add(permiso);
      return copia;
    });
  };

  const aplicar = async () => {
    if (!marcados) return;
    await guardar.mutateAsync({ rol, permisos: [...marcados] });
  };

  if (catalogo.isLoading || porRol.isLoading) return <Cargando />;
  if (catalogo.error) return <MensajeError error={catalogo.error} />;
  if (porRol.error) return <MensajeError error={porRol.error} />;

  return (
    <>
      <CabeceraPagina
        titulo="Permisos"
        detalle="Qué puede hacer cada rol. Se aplica en el momento."
      />

      <Campo etiqueta="Rol" ayuda={definicion?.descripcion} className="mb-4 max-w-md">
        {(p) => (
          <NativeSelect
            {...p}
            className="w-full"
            value={rol}
            onChange={(e) => setRol(e.target.value as Rol)}
          >
            {ROLES.map((r) => (
              <NativeSelectOption key={r.rol} value={r.rol}>
                {r.etiqueta}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Campo>

      {esAdmin && (
        <Alert variant="aviso" role="note" className="mb-4">
          <AlertDescription>
            Al administrador no se le puede quitar{' '}
            <strong>Cambiar qué puede hacer cada rol</strong>. Si se pudiera, y sos el único
            administrador, el sistema quedaría sin nadie capaz de volver a habilitarlo y habría que
            arreglarlo por fuera.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        {grupos.map(([grupo, items]) => (
          <Card key={grupo} size="sm" className="gap-2">
            <CardHeader>
              <h2 data-slot="card-title" className="text-base font-semibold">
                {grupo}
              </h2>
            </CardHeader>
            <CardContent>
              <Lista>
                {items.map((item) => (
                  <Renglon
                    key={item.permiso}
                    className="py-0 max-sm:flex-col max-sm:items-stretch max-sm:gap-0"
                  >
                    <Casilla
                      className="flex-1 py-1.5"
                      etiqueta={item.etiqueta}
                      marcada={marcados?.has(item.permiso) ?? false}
                      disabled={esAdmin && item.permiso === 'permisos.administrar'}
                      onCambio={() => alternar(item.permiso)}
                    />
                    <span className="shrink-0 text-xs text-muted-foreground max-sm:-mt-1 max-sm:pb-2 max-sm:pl-7">
                      {item.permiso}
                    </span>
                  </Renglon>
                ))}
              </Lista>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pegada abajo, siempre a la vista; en el celular, arriba de la barra. */}
      <div
        data-slot="barra-guardar"
        className="sticky bottom-3 z-10 mt-4 rounded-xl border bg-card px-4 py-3 shadow-md celular:bottom-[calc(4.25rem+env(safe-area-inset-bottom))]"
      >
        {guardar.error && <MensajeError error={guardar.error} />}
        <div className="flex flex-wrap items-center justify-end gap-2 max-sm:[&>button]:h-11 max-sm:[&>button]:flex-1">
          <span className="mr-auto text-sm text-muted-foreground max-sm:basis-full" aria-live="polite">
            {marcados?.size ?? 0} permiso(s) marcado(s)
            {hayCambios ? ' · sin guardar' : ''}
          </span>
          <Button
            variant="outline"
            className="bg-card"
            disabled={!hayCambios}
            onClick={() => setMarcados(new Set(guardados))}
          >
            Deshacer
          </Button>
          <Button disabled={!hayCambios || guardar.isPending} onClick={aplicar}>
            {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>
      </div>
    </>
  );
}
