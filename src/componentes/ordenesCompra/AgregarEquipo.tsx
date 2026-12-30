import { Plus } from 'lucide-react';
import { useTiposEquipo } from '@/api/equiposIt';
import { CampoNumero } from '@/componentes/CampoNumero';
import { Campo, Recuadro } from '@/componentes/Campos';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import type { RenglonBorrador } from '@/lib/renglonesOrden';
import {
  CLASIFICACIONES_EQUIPO,
  ETIQUETA_CLASIFICACION,
  type ClasificacionEquipo,
} from '@/tipos/ordenCompra';
import type { EquipoBorrador } from './borradores';

/**
 * Suma un renglón de equipo o herramienta.
 *
 * No lleva stock: al cerrar la compra, cada unidad queda como una ficha
 * aparte en el módulo de equipos, para completarle serie y demás. Por eso
 * las unidades tienen que ser enteras —media amoladora no existe— y por eso
 * no se busca en el pañol: todavía no existe.
 */
export function AgregarEquipo({
  valor,
  onCambio,
  onAgregar,
}: {
  valor: EquipoBorrador;
  onCambio: (cambio: Partial<EquipoBorrador>) => void;
  onAgregar: (renglon: Omit<RenglonBorrador, 'clave'>) => void;
}) {
  // Un equipo de informática llega a Informática, y ahí el tipo es obligatorio
  // (decide si lleva procesador, RAM y disco): se pide ya al comprarlo.
  const esInformatica = valor.clase === 'INFORMATICA';
  const tiposIt = useTiposEquipo(true, esInformatica);
  const descripcion = valor.texto.trim();
  const falta = descripcion === '' || (esInformatica && !valor.tipoItId);

  const agregar = () => {
    if (falta) return;
    const tipoIt = esInformatica ? tiposIt.data?.find((t) => t.id === valor.tipoItId) : undefined;
    onAgregar({
      descripcionEquipo: descripcion,
      clasificacion: valor.clase,
      ...(esInformatica ? { equipoItTipoId: valor.tipoItId } : {}),
      materialNombre: tipoIt ? `${descripcion} (${tipoIt.nombre})` : descripcion,
      unidad: valor.clase === 'HERRAMIENTA' ? 'herramienta' : 'equipo',
      cantidad: valor.cantidad,
      precioUnitario: valor.precio,
    });
    onCambio({ texto: '', cantidad: undefined, precio: undefined });
  };

  return (
    <Recuadro className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
      <Campo etiqueta="Qué se compra" className="col-span-2">
        {(p) => (
          <Input
            {...p}
            type="text"
            value={valor.texto}
            maxLength={200}
            placeholder="Amoladora angular 4 1/2"
            onChange={(e) => onCambio({ texto: e.target.value })}
          />
        )}
      </Campo>
      <Campo etiqueta="Qué es" className="col-span-2">
        {(p) => (
          <NativeSelect
            {...p}
            className="w-full"
            value={valor.clase}
            onChange={(e) => onCambio({ clase: e.target.value as ClasificacionEquipo })}
          >
            {CLASIFICACIONES_EQUIPO.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {ETIQUETA_CLASIFICACION[c]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Campo>
      {esInformatica && (
        <Campo
          etiqueta="Tipo"
          className="max-sm:col-span-full"
          error={tiposIt.error && 'No se pudieron traer los tipos de informática.'}
        >
          {(p) => (
            <NativeSelect
              {...p}
              className="w-full"
              value={valor.tipoItId}
              onChange={(e) => onCambio({ tipoItId: e.target.value })}
              disabled={!tiposIt.data}
            >
              <NativeSelectOption value="">
                {tiposIt.isLoading ? 'Cargando…' : 'Elegí el tipo'}
              </NativeSelectOption>
              {(tiposIt.data ?? []).map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
      )}
      <Campo etiqueta="Unidades">
        {/* Enteras: cada una va a ser una ficha, y media amoladora no existe. */}
        {(p) => (
          <CampoNumero
            {...p}
            step="1"
            min="1"
            placeholder="1"
            valor={valor.cantidad}
            onCambio={(cantidad) => onCambio({ cantidad })}
          />
        )}
      </Campo>
      <Campo etiqueta="P. unitario">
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
        className="max-sm:col-span-full max-sm:h-11 sm:col-start-4"
        onClick={agregar}
        disabled={falta}
      >
        <Plus aria-hidden />
        Agregar
      </Button>
    </Recuadro>
  );
}
