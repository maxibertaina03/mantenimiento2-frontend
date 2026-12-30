import { PlusIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMaterial, useMateriales, useTraerMaterial } from '@/api/materiales';
import { formatearNumero } from '@/lib/formato';
import type { Escaneo } from '@/lib/escaneo';
import type { Material } from '@/tipos/material';
import { tieneMouse } from '@/lib/dispositivo';
import { useBuscador } from '@/lib/useBuscador';
import { BuscadorConLista } from './BuscadorConLista';
import { Button } from './ui/button';

interface Props {
  /** Id del material seleccionado (puede venir preseleccionado por query param). */
  materialId: string;
  onCambio: (material: Material | null) => void;
  /**
   * Si viene, el combo ofrece dar de alta un material con el texto buscado.
   * Sirve donde el material puede no existir todavía —comprar algo que nunca
   * se compró— sin obligar a salir de la pantalla y perder lo cargado.
   */
  onCrear?: (nombre: string) => void;
  /**
   * Qué hacer con un material escaneado con la pistola, si no es simplemente
   * elegirlo. En la orden de compra lo agrega como renglón y deja el buscador
   * libre para el próximo, que es lo que permite cargar diez seguidos.
   *
   * Sin esto, un escaneo elige el material igual que un clic en la lista.
   */
  onEscaneo?: (material: Material) => void;
  /** Toma el cursor al aparecer, para que el próximo escaneo caiga acá. */
  enfocarAlMontar?: boolean;
  /** Qué es este campo, para los lectores de pantalla. */
  etiqueta?: string;
}

/**
 * Buscador con autocompletado de materiales. Consulta la API por nombre
 * (soporta cientos de materiales sin cargarlos todos de una).
 *
 * También es por donde entran los escaneos de la pistola: para el navegador un
 * escaneo es alguien tecleando una dirección muy rápido, así que llega como
 * texto a este mismo campo.
 */
export function ComboMaterial({
  materialId,
  onCambio,
  onCrear,
  onEscaneo,
  enfocarAlMontar,
  etiqueta,
}: Props) {
  const buscador = useBuscador();
  const [seleccionado, setSeleccionado] = useState<Material | null>(null);
  /** Por qué un escaneo no se pudo usar. Se muestra al lado del campo. */
  const [avisoEscaneo, setAvisoEscaneo] = useState<string | null>(null);

  const traerMaterial = useTraerMaterial();

  // Si viene un material preseleccionado (ej: desde el detalle), lo traemos para mostrar su nombre.
  const { data: materialInicial } = useMaterial(materialId);
  useEffect(() => {
    if (materialInicial && !seleccionado) setSeleccionado(materialInicial);
  }, [materialInicial, seleccionado]);

  const { data, isFetching } = useMateriales(1, 20, buscador.abierto ? buscador.busq : '');

  // Se ofrece siempre, con o sin texto. Antes solo aparecía al escribir algo, y
  // así la función quedaba invisible justo para quien no sabe que existe.
  const buscado = buscador.texto.trim();

  const elegir = (m: Material) => {
    setSeleccionado(m);
    onCambio(m);
    buscador.cerrar();
  };

  const usarEscaneo = async (escaneo: Escaneo) => {
    if (escaneo.clase === 'equipo') {
      setAvisoEscaneo('Ese QR es de un equipo, no de un material.');
      return;
    }

    try {
      // Anotado a mano: el día que la API devuelva `null` en vez de un 404, el
      // material nulo se colaba hasta la orden y reventaba al guardarla.
      const material: Material | null = await traerMaterial(escaneo.id);
      if (!material) {
        setAvisoEscaneo('Ese código no es de ningún material del sistema.');
        return;
      }
      setAvisoEscaneo(null);
      if (onEscaneo) onEscaneo(material);
      else elegir(material);
    } catch {
      // Pasa con la etiqueta de un material borrado, o con un QR de otro
      // sistema que casualmente tenga la forma de un id.
      setAvisoEscaneo('Ese código no es de ningún material del sistema.');
    }
  };

  const datos = data?.datos ?? [];

  return (
    <BuscadorConLista
      buscador={buscador}
      elegido={seleccionado}
      etiqueta={etiqueta}
      placeholder="Buscar material por nombre…"
      enfocarAlMontar={enfocarAlMontar && tieneMouse()}
      opciones={
        isFetching
          ? []
          : datos.map((m) => ({
              id: m.id,
              nombre: m.nombre,
              detalle: `stock ${formatearNumero(m.stockActual)} ${m.unidad}`,
            }))
      }
      mensaje={isFetching ? 'Buscando…' : data && datos.length === 0 && 'Sin resultados'}
      nota={
        !isFetching &&
        data &&
        data.total > datos.length &&
        `Mostrando ${datos.length} de ${data.total}. Escribí para afinar la búsqueda.`
      }
      aviso={avisoEscaneo}
      onElegir={(id) => {
        const material = datos.find((m) => m.id === id);
        if (material) elegir(material);
      }}
      onEscaneo={(escaneo) => void usarEscaneo(escaneo)}
      // Fijo al pie: con veinte resultados, al final habría que scrollear para
      // descubrir que se puede crear.
      pie={
        onCrear && (
          <Button
            variant="ghost"
            className="h-auto min-h-10 w-full justify-start rounded-none border-t border-t-border bg-background px-3 py-2 text-left font-semibold whitespace-normal text-primary max-sm:min-h-11"
            onClick={() => {
              buscador.cerrar();
              onCrear(buscado);
            }}
          >
            <PlusIcon aria-hidden />
            {buscado ? `Crear el material «${buscado}»` : 'Crear un material nuevo'}
          </Button>
        )
      }
    />
  );
}
