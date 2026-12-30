import { useState } from 'react';
import { useActualizarUsuario, useUsuarioActual, useUsuarios } from '@/api/usuarios';
import { Correo, Lista, Renglon } from '@/componentes/Datos';
import { Cargando, EstadoVacio, MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from '@/componentes/TablaTarjetas';
import { Badge } from '@/componentes/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@/componentes/ui/card';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { formatearFecha } from '@/lib/formato';
import type { RolUsuario } from '@/tipos/usuario';
import { ROLES, usePermisosPorRol } from '@/api/permisos';
import { useSectores } from '@/api/sectores';
import { P, usePuede } from '@/lib/permisos';
import { confirmar } from '@/lib/confirmar';

/**
 * Los roles salen de la lista compartida, no de una copia escrita acá.
 *
 * Esta pantalla ofrecía dos roles cuando el sistema ya tenía cuatro, y elegir
 * "Operario" terminaba en un error del servidor que no explicaba nada.
 */
const ETIQUETA_ROL: Record<string, string> = Object.fromEntries(
  ROLES.map((r) => [r.rol, r.etiqueta]),
);

export function UsuariosPage() {
  const { data, isLoading, error } = useUsuarios(1, 100);
  const { data: yo } = useUsuarioActual();
  // Solo se pide si quien mira puede administrar permisos: es un numero al
  // lado de cada rol, no vale un 403 de fondo.
  const puede = usePuede();
  const permisosPorRol = usePermisosPorRol(puede(P.PERMISOS_ADMINISTRAR));
  const actualizar = useActualizarUsuario();
  // Para el rol Sector: de qué sector reporta cada uno.
  const hayDeSector = (data?.datos ?? []).some((u) => u.rol === 'SECTOR');
  const { data: sectores } = useSectores(hayDeSector && puede(P.TRABAJOS_VER));
  const [guardando, setGuardando] = useState<string | null>(null);

  const cambiarRol = async (id: string, rol: RolUsuario, nombre: string) => {
    // Bajarse el propio rol es la forma más fácil de perder el acceso sin
    // querer, así que se avisa antes.
    if (id === yo?.id && rol !== 'ADMIN') {
      const seguir = await confirmar({
        titulo: `¿Quitarte el rol de administrador a vos mismo (${nombre})?`,
        detalle:
          `Vas a pasar a ${ETIQUETA_ROL[rol] ?? rol} y vas a perder el acceso a esta pantalla ` +
          'y a la de permisos. Solo otro administrador va a poder devolvértelo.',
        aceptar: 'Quitarme el rol',
        peligro: true,
      });
      if (!seguir) return;
    }

    setGuardando(id);
    try {
      await actualizar.mutateAsync({ id, rol });
    } finally {
      setGuardando(null);
    }
  };

  const cambiarSector = async (id: string, sectorId: string | null) => {
    setGuardando(id);
    try {
      await actualizar.mutateAsync({ id, sectorId });
    } finally {
      setGuardando(null);
    }
  };

  return (
    <>
      <CabeceraPagina
        titulo="Usuarios"
        detalle="Los usuarios se crean solos la primera vez que alguien inicia sesión. Acá se define qué puede hacer cada uno."
      />

      {isLoading && <Cargando />}
      {error && <MensajeError error={error} />}
      {actualizar.error && <MensajeError error={actualizar.error} />}

      {data && data.datos.length === 0 && (
        <EstadoVacio>Todavía no hay usuarios registrados.</EstadoVacio>
      )}

      {data && data.datos.length > 0 && (
        <TablaTarjetas columnas={['Usuario', 'Email', 'Alta', 'Rol']}>
          {data.datos.map((u) => (
            <Fila key={u.id}>
              <CeldaTitulo>
                <span className="flex items-center gap-2">
                  {u.nombre}
                  {u.id === yo?.id && <Badge variant="exito">Vos</Badge>}
                </span>
                {!u.idExterno && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    Sin acceso al sistema
                  </span>
                )}
              </CeldaTitulo>
              <Celda etiqueta="Email">
                <Correo valor={u.email} />
              </Celda>
              <Celda etiqueta="Alta" className="text-muted-foreground">
                {formatearFecha(u.creadoEn)}
              </Celda>
              <Celda etiqueta="Rol" className="tarjeta:items-center">
                <div className="flex flex-wrap items-center gap-2 tarjeta:justify-end">
                  <NativeSelect
                    className="w-52"
                    value={u.rol}
                    disabled={guardando === u.id}
                    onChange={(e) => cambiarRol(u.id, e.target.value as RolUsuario, u.nombre)}
                    aria-label={`Rol de ${u.nombre}`}
                  >
                    {ROLES.map((r) => (
                      <NativeSelectOption key={r.rol} value={r.rol}>
                        {r.etiqueta}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  {u.rol === 'SECTOR' && (
                    <NativeSelect
                      className="w-52"
                      value={u.sectorId ?? ''}
                      disabled={guardando === u.id}
                      aria-label={`Sector de ${u.nombre}`}
                      onChange={(e) => cambiarSector(u.id, e.target.value || null)}
                    >
                      <NativeSelectOption value="">Elegí el sector</NativeSelectOption>
                      {sectores?.map((s) => (
                        <NativeSelectOption key={s.id} value={s.id}>
                          {s.nombre}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  )}
                  {guardando === u.id && (
                    <span role="status" className="text-xs text-muted-foreground">
                      guardando…
                    </span>
                  )}
                </div>
              </Celda>
            </Fila>
          ))}
        </TablaTarjetas>
      )}

      <Card size="sm" className="mt-4">
        <CardHeader>
          <h2 data-slot="card-title" className="text-base font-semibold">
            Qué puede hacer cada rol
          </h2>
        </CardHeader>
        <CardContent>
          <Lista>
            {ROLES.map((r) => (
              <Renglon key={r.rol}>
                <div>
                  <p data-slot="rol" className="font-medium">
                    {r.etiqueta}
                  </p>
                  <p data-slot="rol-detalle" className="text-sm text-muted-foreground">
                    {r.descripcion}
                  </p>
                </div>
                {permisosPorRol.data && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {permisosPorRol.data[r.rol]?.length ?? 0} permiso(s)
                  </span>
                )}
              </Renglon>
            ))}
          </Lista>
        </CardContent>
        <CardFooter>
          <CardDescription>
            Lo que puede hacer cada rol se define en <strong>Permisos</strong>, y se aplica en el
            momento. El sistema no permite quedarse sin ningún administrador: antes de quitarle el
            rol al último, hay que nombrar a otro.
          </CardDescription>
        </CardFooter>
      </Card>
    </>
  );
}
