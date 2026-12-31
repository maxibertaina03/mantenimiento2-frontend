import { cn } from 'cn';
import { ArrowDownToLine, ArrowUpFromLine, Scale, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCrearMovimiento } from '@/api/movimientos';
import { CampoNumero } from '@/componentes/CampoNumero';
import {
  Acciones,
  Campo,
  CampoCompuesto,
  CuerpoVentana,
  GrillaCampos,
} from '@/componentes/Campos';
import { ComboMaterial } from '@/componentes/ComboMaterial';
import { ComboProveedor } from '@/componentes/ComboProveedor';
import { MensajeError } from '@/componentes/Estados';
import { CabeceraPagina } from '@/componentes/Pagina';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { NativeSelect, NativeSelectOption } from '@/componentes/ui/native-select';
import { RadioGroup, RadioGroupItem } from '@/componentes/ui/radio-group';
import { Textarea } from '@/componentes/ui/textarea';
import { formatearNumero } from '@/lib/formato';
import type { Material } from '@/tipos/material';
import {
  ETIQUETA_MOTIVO,
  ETIQUETA_TIPO,
  MOTIVOS_POR_TIPO,
  TIPOS_MOVIMIENTO,
  type CrearMovimientoInput,
  type MotivoMovimiento,
  type TipoMovimiento,
} from '@/tipos/movimiento';

/**
 * Borrador del formulario. Se distingue de `CrearMovimientoInput` (el payload
 * que espera la API) porque mientras se escribe la cantidad puede estar vacía:
 * el input es obligatorio, así que el navegador no deja enviar sin completarla.
 */
type BorradorMovimiento = Omit<CrearMovimientoInput, 'cantidad'> & {
  cantidad?: number;
};

/** Cada tipo con su ícono y su color: se elige de un toque, sin desplegar nada. */
const ICONO_TIPO: Record<TipoMovimiento, LucideIcon> = {
  ENTRADA: ArrowDownToLine,
  SALIDA: ArrowUpFromLine,
  AJUSTE: Scale,
};
const COLOR_TIPO: Record<TipoMovimiento, string> = {
  ENTRADA: 'has-data-checked:border-exito has-data-checked:bg-exito-suave has-data-checked:text-exito',
  SALIDA:
    'has-data-checked:border-peligro has-data-checked:bg-peligro-suave has-data-checked:text-peligro',
  AJUSTE: 'has-data-checked:border-info has-data-checked:bg-info-suave has-data-checked:text-info',
};

const FORM_INICIAL = (materialId: string): BorradorMovimiento => ({
  materialId,
  tipo: 'ENTRADA',
  motivo: 'COMPRA',
  cantidad: undefined,
});

export function NuevoMovimientoPage() {
  const [params] = useSearchParams();
  const materialIdInicial = params.get('materialId') ?? '';

  const crear = useCrearMovimiento();

  const [form, setForm] = useState<BorradorMovimiento>(FORM_INICIAL(materialIdInicial));
  // Material elegido en el combo (para mostrar stock y validar).
  const [materialSel, setMaterialSel] = useState<Material | null>(null);
  // El input datetime-local trabaja con 'YYYY-MM-DDTHH:mm'; convertimos a ISO al enviar.
  const [fechaLocal, setFechaLocal] = useState('');
  const [exito, setExito] = useState<string | null>(null);

  const set = <K extends keyof BorradorMovimiento>(clave: K, valor: BorradorMovimiento[K]) =>
    setForm((f) => ({ ...f, [clave]: valor }));

  const elegirMaterial = (m: Material | null) => {
    setMaterialSel(m);
    set('materialId', m?.id ?? '');
  };

  // Motivos válidos para el tipo elegido.
  const motivosDisponibles = MOTIVOS_POR_TIPO[form.tipo];

  // Al cambiar el tipo, si el motivo actual ya no aplica, lo ajustamos al primero válido.
  const cambiarTipo = (nuevoTipo: TipoMovimiento) => {
    const validos = MOTIVOS_POR_TIPO[nuevoTipo];
    setForm((f) => ({
      ...f,
      tipo: nuevoTipo,
      motivo: validos.includes(f.motivo) ? f.motivo : validos[0],
    }));
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setExito(null);
    if (!form.materialId) return; // sin material no se puede registrar
    const payload: CrearMovimientoInput = {
      ...form,
      cantidad: form.cantidad ?? 0,
      fecha: fechaLocal ? new Date(fechaLocal).toISOString() : undefined,
      // El proveedor solo aplica a compras.
      proveedorId: form.motivo === 'COMPRA' ? form.proveedorId || undefined : undefined,
    };
    crear.mutate(payload, {
      onSuccess: (mov) => {
        setExito(
          `Movimiento registrado: ${ETIQUETA_TIPO[mov.tipo].toLowerCase()} de ${formatearNumero(mov.cantidad)}.`,
        );
        setForm(FORM_INICIAL(form.materialId)); // conserva el material elegido
        setFechaLocal('');
      },
    });
  };

  return (
    <>
      <CabeceraPagina
        titulo="Registrar movimiento"
        detalle="Lo que entra al pañol, lo que sale y las correcciones de stock."
      />

      <Card className="max-w-2xl [--card-spacing:--spacing(5)] max-sm:[--card-spacing:--spacing(4)]">
        <CardContent>
          {exito && (
            <Alert variant="exito" role="status" className="mb-1">
              <AlertDescription>{exito}</AlertDescription>
            </Alert>
          )}
          {crear.error && <MensajeError error={crear.error} />}

          <CuerpoVentana onEnviar={enviar}>
            <CampoCompuesto
              etiqueta="Material"
              ayuda={
                materialSel &&
                `Stock actual: ${formatearNumero(materialSel.stockActual)} ${materialSel.unidad}`
              }
            >
              <ComboMaterial
                etiqueta="Material"
                materialId={materialIdInicial}
                onCambio={elegirMaterial}
              />
            </CampoCompuesto>

            {/* El tipo, en tres botones grandes: en el celular se elige con el
                pulgar, sin abrir un desplegable. */}
            <CampoCompuesto etiqueta="Tipo">
              <RadioGroup
                aria-label="Tipo"
                className="grid-cols-3 gap-2"
                value={form.tipo}
                onValueChange={(t) => cambiarTipo(t as TipoMovimiento)}
              >
                {TIPOS_MOVIMIENTO.map((t) => {
                  const Icono = ICONO_TIPO[t];
                  return (
                    <label
                      key={t}
                      data-slot="opcion-tipo"
                      className={cn(
                        'group/tipo relative flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-input px-2 py-3 text-sm font-semibold transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                        COLOR_TIPO[t],
                      )}
                    >
                      {/* El círculo queda para el teclado y los lectores de
                          pantalla; lo que se ve es el botón. */}
                      <RadioGroupItem value={t} className="absolute opacity-0" />
                      <Icono
                        className="size-5.5 text-(--texto-tenue) group-has-data-checked/tipo:text-current"
                        aria-hidden
                      />
                      {ETIQUETA_TIPO[t]}
                    </label>
                  );
                })}
              </RadioGroup>
            </CampoCompuesto>

            <Campo etiqueta="Motivo">
              {(p) => (
                <NativeSelect
                  {...p}
                  className="w-full"
                  value={form.motivo}
                  onChange={(e) => set('motivo', e.target.value as MotivoMovimiento)}
                >
                  {motivosDisponibles.map((m) => (
                    <NativeSelectOption key={m} value={m}>
                      {ETIQUETA_MOTIVO[m]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>

            <Campo
              etiqueta={`Cantidad${form.tipo === 'AJUSTE' ? ' (fija el stock a este valor absoluto)' : ''}`}
              error={
                form.tipo === 'SALIDA' &&
                materialSel &&
                (form.cantidad ?? 0) > materialSel.stockActual &&
                `La salida supera el stock disponible (${formatearNumero(materialSel.stockActual)}). El backend la rechazará.`
              }
            >
              {(p) => (
                <CampoNumero
                  {...p}
                  min={0}
                  step="0.001"
                  required
                  valor={form.cantidad}
                  onCambio={(v) => set('cantidad', v)}
                />
              )}
            </Campo>

            {form.motivo === 'COMPRA' && (
              <CampoCompuesto etiqueta="Proveedor (opcional)">
                <ComboProveedor
                  etiqueta="Proveedor (opcional)"
                  onCambio={(p) => set('proveedorId', p?.id ?? undefined)}
                />
              </CampoCompuesto>
            )}

            <GrillaCampos>
              <Campo etiqueta="Fecha (opcional)">
                {(p) => (
                  <Input
                    {...p}
                    type="datetime-local"
                    value={fechaLocal}
                    onChange={(e) => setFechaLocal(e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Referencia de trabajo (opcional)">
                {(p) => (
                  <Input
                    {...p}
                    value={form.referenciaTrabajo ?? ''}
                    onChange={(e) => set('referenciaTrabajo', e.target.value || undefined)}
                    placeholder="OT-1001"
                  />
                )}
              </Campo>
            </GrillaCampos>

            <Campo etiqueta="Notas (opcional)">
              {(p) => (
                <Textarea
                  {...p}
                  rows={2}
                  value={form.notas ?? ''}
                  onChange={(e) => set('notas', e.target.value || undefined)}
                />
              )}
            </Campo>

            <Acciones>
              <Button type="submit" disabled={crear.isPending}>
                {crear.isPending ? 'Registrando…' : 'Registrar movimiento'}
              </Button>
            </Acciones>
          </CuerpoVentana>
        </CardContent>
      </Card>
    </>
  );
}
