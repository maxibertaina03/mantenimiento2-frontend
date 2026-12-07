import { Plus, X } from "lucide-react";
import { useSectores } from "@/api/sectores";

/**
 * Elegir uno o varios sectores de la planta.
 *
 * Un trabajo de pintura o de pisos que es para Saladero, Envase y Cuadra es
 * una sola orden, no tres. Los elegidos quedan como fichas que se sacan con la
 * cruz; los demás se agregan desde el desplegable. Así entra en el celular aunque
 * la planta tenga muchos sectores.
 */
export function ElegirSectores({
  valor,
  onCambio,
  habilitado = true,
}: {
  valor: string[];
  onCambio: (ids: string[]) => void;
  habilitado?: boolean;
}) {
  const { data } = useSectores(habilitado);
  // Si la respuesta no es la lista esperada, se muestra vacío en vez de romper.
  const sectores = Array.isArray(data) ? data : [];
  const nombre = (id: string) =>
    sectores.find((s) => s.id === id)?.nombre ?? "…";
  const quedan = sectores.filter((s) => !valor.includes(s.id));

  return (
    <div className="elegir-sectores">
      {valor.length > 0 && (
        <ul className="fichas-sectores" aria-label="Sectores elegidos">
          {valor.map((id) => (
            <li key={id} className="ficha-sector">
              {nombre(id)}
              <button
                type="button"
                className="ficha-sector-quitar"
                aria-label={`Sacar ${nombre(id)}`}
                onClick={() => onCambio(valor.filter((x) => x !== id))}
              >
                <X className="icono" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {quedan.length > 0 && (
        <label className="agregar-sector">
          <Plus className="icono" aria-hidden />
          <select
            value=""
            aria-label={valor.length === 0 ? "Sector" : "Agregar otro sector"}
            onChange={(e) =>
              e.target.value && onCambio([...valor, e.target.value])
            }
          >
            <option value="">
              {valor.length === 0 ? "Elegí un sector…" : "Agregar otro sector…"}
            </option>
            {quedan.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
