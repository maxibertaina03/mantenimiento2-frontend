import { Plus } from 'lucide-react';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Campo, CampoCompuesto, Recuadro } from '@/componentes/Campos';
import { ComboMaterial } from '@/componentes/ComboMaterial';
import { Button } from '@/componentes/ui/button';
import type { Material } from '@/tipos/material';
import type { MaterialBorrador } from './borradores';

/** Elegir un material del pañol y sumarlo a la orden, a mano o con la pistola. */
export function AgregarMaterial({
  valor,
  onCambio,
  renglones,
  onCrear,
  onEscaneo,
  onAgregar,
}: {
  valor: MaterialBorrador;
  onCambio: (cambio: Partial<MaterialBorrador>) => void;
  /** Cuántos renglones tiene ya la orden. */
  renglones: number;
  onCrear: (nombre: string) => void;
  onEscaneo: (material: Material) => boolean;
  onAgregar: () => void;
}) {
  return (
    <Recuadro className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_8.5rem_auto]">
      <CampoCompuesto etiqueta="Material" className="max-sm:col-span-full">
        {/* La `key` fuerza a remontar el combo tras cada alta: mantiene
            estado interno y si no, seguiría mostrando el material anterior.
            Solo ofrece materiales cargados en el sistema (busca en la API). */}
        <ComboMaterial
          key={`material-${renglones}-${valor.nuevoId ?? ''}`}
          etiqueta="Material"
          materialId={valor.nuevoId ?? ''}
          onCambio={(material) => onCambio({ material })}
          onCrear={onCrear}
          // Escanear agrega el renglón directamente, sin cantidad. Es lo que
          // permite pasar diez etiquetas de corrido sin soltar la pistola.
          onEscaneo={onEscaneo}
          // Al agregar un renglón el combo se remonta (cambia la `key`), así
          // que sin esto el cursor se perdería y el escaneo siguiente caería
          // en cualquier lado. Al abrir la orden no se lo roba al proveedor.
          enfocarAlMontar={renglones > 0}
        />
      </CampoCompuesto>
      <Campo etiqueta="Cantidad *">
        {(p) => (
          <CampoNumero
            {...p}
            step="0.001"
            min="0.001"
            placeholder="0"
            valor={valor.cantidad}
            onCambio={(cantidad) => onCambio({ cantidad })}
          />
        )}
      </Campo>
      <Campo etiqueta="Precio unitario">
        {(p) => (
          <CampoNumero
            {...p}
            step="0.01"
            min="0"
            placeholder="opcional"
            valor={valor.precio}
            onCambio={(precio) => onCambio({ precio })}
          />
        )}
      </Campo>
      <Button
        className="max-sm:col-span-full max-sm:h-11"
        onClick={onAgregar}
        disabled={!valor.material}
      >
        <Plus aria-hidden />
        Agregar
      </Button>
    </Recuadro>
  );
}
