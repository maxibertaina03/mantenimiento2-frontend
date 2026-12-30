import { useState } from "react";
import {
  useCrearOrden,
  useEmitirOrdenPorId,
  useSolicitantes,
} from "@/api/ordenesCompra";
import { useUsuarioActual } from "@/api/usuarios";
import {
  AccionesVentana,
  Campo,
  CampoCompuesto,
  CuerpoVentana,
  Nota,
} from "@/componentes/Campos";
import { NuevoMaterialRapido } from "@/componentes/NuevoMaterialRapido";
import { ComboProveedor } from "@/componentes/ComboProveedor";
import { MensajeError } from "@/componentes/Estados";
import { Modal } from "@/componentes/Modal";
import { TituloSeccion } from "@/componentes/Pagina";
import { Alert, AlertDescription } from "@/componentes/ui/alert";
import { Button } from "@/componentes/ui/button";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select";
import { Textarea } from "@/componentes/ui/textarea";
import { useTraerMaterial } from "@/api/materiales";
import { useEscaneoSuelto } from "@/lib/escaneo";
import { descargarPdfOrdenCompra } from "@/lib/pdfOrdenCompra";
import type { OrdenCompra } from "@/tipos/ordenCompra";
import type { Material } from "@/tipos/material";
import {
  renglonesParaEnviar,
  type RenglonBorrador,
} from "@/lib/renglonesOrden";
import { confirmar } from "@/lib/confirmar";
import { AgregarEquipo } from "./AgregarEquipo";
import { AgregarMaterial } from "./AgregarMaterial";
import { EQUIPO_VACIO, MATERIAL_VACIO } from "./borradores";
import { RenglonesNuevos } from "./RenglonesNuevos";

export function ModalNuevaOrden({
  abierto,
  onCerrar,
  onEnviar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  /** Se llama tras imprimir, para ofrecer el envío al proveedor. */
  onEnviar?: (orden: OrdenCompra) => void;
}) {
  const [proveedorId, setProveedorId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  // Para qué se compra: obligatorio e interno (no sale impreso).
  const [motivo, setMotivo] = useState("");
  // Quién la pidió. Sin elegir, quien la carga.
  const [pedidaPor, setPedidaPor] = useState<string | null>(null);
  const { data: yo } = useUsuarioActual();
  const { data: solicitantes } = useSolicitantes(abierto);
  const listaSolicitantes = Array.isArray(solicitantes) ? solicitantes : [];
  const pedidaPorElegida = pedidaPor ?? yo?.id ?? "";
  const sinMotivo = motivo.trim() === "";
  const [renglones, setRenglones] = useState<RenglonBorrador[]>([]);

  // El alta de un equipo o herramienta, que va por un camino aparte del pañol.
  const [equipo, setEquipo] = useState(EQUIPO_VACIO);
  // Renglón de material que se está armando.
  const [borrador, setBorrador] = useState(MATERIAL_VACIO);
  // Alta de un material que no existe todavia, sin salir de la orden.
  const [nombreACrear, setNombreACrear] = useState<string | null>(null);
  /** Lo último que pasó al agregar, para que se vea que el escaneo entró. */
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(
    null,
  );

  const traerMaterial = useTraerMaterial();
  const crear = useCrearOrden();
  const emitir = useEmitirOrdenPorId();

  const limpiar = () => {
    setProveedorId("");
    setObservaciones("");
    setMotivo("");
    setPedidaPor(null);
    setRenglones([]);
    setBorrador(MATERIAL_VACIO);
    setAviso(null);
  };

  /**
   * Mete el material en la orden. La cantidad puede venir vacía: escaneando no
   * hay ninguna, y se completa después en la tabla.
   *
   * Devuelve si entró, para que quien escanea sepa si hay que remontar el
   * buscador.
   */
  const sumarMaterial = (m: Material, c?: number, p?: number): boolean => {
    // El backend rechaza el mismo material dos veces: lo avisamos antes.
    if (renglones.some((r) => r.materialId === m.id)) {
      // Nada de `alert` acá. Es modal: se come el escaneo siguiente y corta la
      // ráfaga, y un doble disparo de la pistola sobre la misma etiqueta es lo
      // más común que va a pasar.
      setAviso({ texto: `«${m.nombre}» ya estaba en la orden.`, error: true });
      return false;
    }
    setAviso({ texto: `Agregado: ${m.nombre}`, error: false });
    setRenglones((rs) => [
      ...rs,
      {
        clave: `mat-${m.id}`,
        materialId: m.id,
        materialNombre: m.nombre,
        unidad: m.unidad,
        cantidad: c,
        precioUnitario: p,
      },
    ]);
    return true;
  };

  /** Trae el material escaneado y lo suma, venga del campo o del aire. */
  const usarEscaneo = async (id: string) => {
    try {
      sumarMaterial(await traerMaterial(id));
    } catch {
      setAviso({
        texto: "Ese código no es de ningún material del sistema.",
        error: true,
      });
    }
  };

  // Un escaneo cae donde esté el cursor. Si quedó en un botón —el «Quitar» de
  // un renglón— o en ningún lado, este enganche lo levanta igual en vez de
  // perderlo, y de paso frena el Enter para que no apriete ese botón.
  useEscaneoSuelto(abierto, (escaneo) => {
    if (escaneo.clase === "equipo") {
      setAviso({
        texto: "Ese QR es de un equipo, no de un material.",
        error: true,
      });
      return;
    }
    void usarEscaneo(escaneo.id);
  });

  const agregarRenglon = () => {
    const { material, cantidad, precio } = borrador;
    if (!material) return;
    if (!sumarMaterial(material, cantidad, precio)) return;
    // También el recién creado: si no, el combo remontado volvería a
    // preseleccionarlo en el renglón siguiente.
    setBorrador(MATERIAL_VACIO);
  };

  const agregarEquipo = (renglon: Omit<RenglonBorrador, "clave">) => {
    setRenglones((rs) => [
      ...rs,
      // Una clave por renglón y no por descripción: comprar dos veces la
      // misma herramienta en la misma orden es válido (dos sectores, dos
      // precios), al revés que con los materiales.
      { ...renglon, clave: `eq-${Date.now()}-${rs.length}` },
    ]);
    setAviso({ texto: `Agregado: ${renglon.descripcionEquipo}`, error: false });
  };

  const quitarRenglon = (clave: string) =>
    setRenglones((rs) => rs.filter((r) => r.clave !== clave));

  /** La cantidad y el precio se editan en la tabla, que es donde se completan. */
  const cambiarRenglon = (clave: string, cambio: Partial<RenglonBorrador>) =>
    setRenglones((rs) =>
      rs.map((r) => (r.clave === clave ? { ...r, ...cambio } : r)),
    );

  /** Los que entraron escaneados y todavía esperan que alguien ponga cuánto. */
  const sinCantidad = renglones.filter(
    (r) => r.cantidad === undefined || r.cantidad <= 0,
  );

  const total =
    renglones.length > 0 &&
    renglones.every(
      (r) => r.cantidad !== undefined && r.precioUnitario !== undefined,
    )
      ? renglones.reduce(
          (s, r) => s + (r.cantidad ?? 0) * (r.precioUnitario ?? 0),
          0,
        )
      : null;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    // El botón ya está deshabilitado, pero un Enter suelto no pasa por el botón.
    if (sinCantidad.length > 0 || sinMotivo) return;
    const orden = await crear.mutateAsync({
      proveedorId,
      motivo: motivo.trim(),
      // Solo si la pidió otro: si no, el servidor pone a quien la carga.
      ...(pedidaPorElegida && pedidaPorElegida !== yo?.id
        ? { pedidaPorId: pedidaPorElegida }
        : {}),
      observaciones: observaciones || undefined,
      renglones: renglonesParaEnviar(renglones),
    });
    limpiar();
    onCerrar();

    // Imprimir la orden es, en la practica, mandarsela al proveedor: si el
    // usuario baja el PDF, la orden pasa directo a "pendiente de recibo" y no
    // hay que acordarse de emitirla despues en otra pantalla.
    const imprimir = await confirmar({
      titulo: `Orden ${orden.numero} creada`,
      detalle:
        "¿Imprimir y enviar al proveedor? Se descarga el PDF y la orden queda pendiente de recibo.",
      aceptar: "Imprimir y enviar",
      cancelar: "Ahora no",
    });
    if (!imprimir) return;

    await descargarPdfOrdenCompra(orden);
    await emitir.mutateAsync(orden.id);
    // El PDF ya está bajado: ahora se ofrece a quién mandárselo. Si no hay
    // onEnviar (operario), termina acá, como antes del envío automático.
    onEnviar?.(orden);
  };

  return (
    <Modal titulo="Nueva orden de compra" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana onEnviar={enviar}>
        <CampoCompuesto etiqueta="Proveedor *">
          <ComboProveedor
            etiqueta="Proveedor"
            onCambio={(p) => setProveedorId(p?.id ?? "")}
          />
        </CampoCompuesto>

        <Campo
          etiqueta="Motivo *"
          ayuda="Es interno: no sale en la orden que va al proveedor."
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              maxLength={500}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Para qué se compra: «rulemanes para la bomba del saladero»"
              required
            />
          )}
        </Campo>

        {listaSolicitantes.length > 0 && (
          <Campo etiqueta="Pedida por">
            {(p) => (
              <NativeSelect
                {...p}
                className="w-full"
                value={pedidaPorElegida}
                onChange={(e) => setPedidaPor(e.target.value)}
              >
                {!yo && <NativeSelectOption value="">Yo</NativeSelectOption>}
                {listaSolicitantes.map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {u.id === yo?.id ? `${u.nombre} (yo)` : u.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        )}

        <TituloSeccion>Materiales del pañol</TituloSeccion>
        <AgregarMaterial
          valor={borrador}
          onCambio={(cambio) => setBorrador((b) => ({ ...b, ...cambio }))}
          renglones={renglones.length}
          onCrear={setNombreACrear}
          onEscaneo={(m) => sumarMaterial(m)}
          onAgregar={agregarRenglon}
        />

        <TituloSeccion>Equipos y herramientas</TituloSeccion>
        <Nota>
          No llevan stock. Al cerrar la compra, cada unidad queda como una ficha
          aparte en Equipos (o en Informática, si es una PC, una impresora…),
          para completarle el número de serie y el resto. Las herramientas
          chicas y de consumo —brocas, llaves— van arriba, como material.
        </Nota>
        <AgregarEquipo
          valor={equipo}
          onCambio={(cambio) => setEquipo((e) => ({ ...e, ...cambio }))}
          onAgregar={agregarEquipo}
        />

        {aviso && (
          <Alert variant={aviso.error ? "error" : "exito"} role="status">
            <AlertDescription>{aviso.texto}</AlertDescription>
          </Alert>
        )}

        {renglones.length === 0 ? (
          <Nota>
            Escaneá el QR del material con la pistola y entra solo, uno atrás
            del otro. O buscálo por nombre y tocá «Agregar». Las cantidades se
            cargan después, en la tabla. La orden necesita al menos un material.
          </Nota>
        ) : (
          <RenglonesNuevos
            renglones={renglones}
            total={total}
            onCambio={cambiarRenglon}
            onQuitar={quitarRenglon}
          />
        )}

        <Campo etiqueta="Observaciones">
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Salen impresas en la orden"
            />
          )}
        </Campo>

        {sinCantidad.length > 0 && (
          <Alert variant="error" role="note">
            <AlertDescription>
              {sinCantidad.length === 1
                ? `Falta la cantidad de «${sinCantidad[0].materialNombre}».`
                : `Faltan las cantidades de ${sinCantidad.length} materiales.`}
            </AlertDescription>
          </Alert>
        )}

        {crear.error && <MensajeError error={crear.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={
              crear.isPending ||
              !proveedorId ||
              sinMotivo ||
              renglones.length === 0 ||
              sinCantidad.length > 0
            }
          >
            {crear.isPending ? "Creando…" : "Crear orden"}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>

      {nombreACrear !== null && (
        <NuevoMaterialRapido
          nombreInicial={nombreACrear}
          onCerrar={() => setNombreACrear(null)}
          onCreado={(nuevo) => {
            // Queda elegido en el combo: quien lo creó ya lo queria usar.
            setBorrador((b) => ({ ...b, material: nuevo, nuevoId: nuevo.id }));
            setNombreACrear(null);
          }}
        />
      )}
    </Modal>
  );
}
