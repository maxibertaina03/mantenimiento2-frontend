import { ClipboardList, Hand } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useOrdenesDeHoy, useTomarOrdenTrabajo } from "@/api/ordenesTrabajo";
import { useCapacidades, useUsuarioActual } from "@/api/usuarios";
import { MensajeError } from "@/componentes/Estados";
import { ModalDetalleOrden } from "@/componentes/ordenesTrabajo/ModalDetalleOrden";
import { P, usePuede } from "@/lib/permisos";
import { sobreQue, type OrdenTrabajo } from "@/tipos/ordenTrabajo";

/** Cuántos días lleva abierta, en palabras. */
export function haceCuanto(abiertaEn: string, ahora = new Date()): string {
  const dias = Math.floor(
    (ahora.getTime() - new Date(abiertaEn).getTime()) / 86_400_000,
  );
  if (dias <= 0) return "abierta hoy";
  if (dias === 1) return "abierta ayer";
  return `abierta hace ${dias} días`;
}

/**
 * Las órdenes de trabajo abiertas en la pantalla Hoy: las mías y las que son
 * para cualquiera de mantenimiento.
 *
 * Lo de cualquiera va primero y con «La hago yo»: el primero que la toma queda
 * a cargo y a los demás deja de aparecerles. Lo mío se abre para cargarle
 * materiales o cerrarlo. El encargado no ve acá lo de cualquiera: lo reparte
 * desde el tablero, y en su Hoy le taparía lo propio.
 */
export function MisOrdenesDeHoy() {
  const puede = usePuede();
  const habilitado = puede(P.TRABAJOS_VER);
  const { data, error } = useOrdenesDeHoy(habilitado);
  const { data: yo } = useUsuarioActual();
  const tomar = useTomarOrdenTrabajo();
  const [abierta, setAbierta] = useState<string | null>(null);
  // Lo decide el backend: quién toma lo de cualquiera (ver useCapacidades).
  const puedeTomar = useCapacidades().tomaOrdenesDeCualquiera;

  if (!habilitado) return null;
  if (error) return <MensajeError error={error} />;
  const ordenes = data ?? [];
  if (ordenes.length === 0) return null;

  const deCualquiera = ordenes.filter((o) => o.asignadoAId === null);
  const mias = ordenes.filter(
    (o) => o.asignadoAId !== null && o.asignadoAId === yo?.id,
  );

  const fila = (o: OrdenTrabajo) => {
    const sinDueno = o.asignadoAId === null;
    const sobre = sobreQue(o);
    return (
      <li key={o.id} className="fila-tarea-hoy">
        <span className="tarea-que">
          <button
            type="button"
            className="btn-enlace"
            onClick={() => setAbierta(o.id)}
          >
            <strong>{o.titulo}</strong>
          </button>
          <span className="texto-suave texto-chico">
            {[o.numero, sobre, haceCuanto(o.abiertaEn)]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {sinDueno && (
            <span className="etiqueta etiqueta-sin-responsable">
              Cualquiera de mantenimiento
            </span>
          )}
        </span>
        <span className="fila-acciones">
          {sinDueno && puedeTomar ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={tomar.isPending}
              onClick={() => tomar.mutate(o.id)}
            >
              <Hand className="icono" aria-hidden />
              La hago yo
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-fantasma btn-sm"
              onClick={() => setAbierta(o.id)}
            >
              Abrir
            </button>
          )}
        </span>
      </li>
    );
  };

  return (
    <section className="panel panel-lista" aria-label="Órdenes de trabajo">
      <div className="panel-cabecera">
        <h2>
          Órdenes de trabajo
          <span className="badge">{ordenes.length}</span>
        </h2>
        <Link to="/ordenes-trabajo" className="btn btn-fantasma btn-sm">
          <ClipboardList className="icono" aria-hidden />
          Todas
        </Link>
      </div>
      {tomar.error && <MensajeError error={tomar.error} />}
      <ul className="lista-tareas">
        {deCualquiera.map(fila)}
        {mias.map(fila)}
      </ul>
      {deCualquiera.length > 0 && (
        <p className="texto-suave texto-chico">
          Las de «cualquiera de mantenimiento» le aparecen a todo
          mantenimiento: el primero que toca «La hago yo» queda a cargo.
        </p>
      )}
      {abierta && (
        <ModalDetalleOrden id={abierta} onCerrar={() => setAbierta(null)} />
      )}
    </section>
  );
}
