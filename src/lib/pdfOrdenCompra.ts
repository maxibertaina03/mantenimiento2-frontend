import { dibujarMembrete, EMPRESA, GRIS, NEGRO, ROJO } from './pdfMembrete';
import { formatearFechaSola, formatearNumero } from './formato';
import { PEDIDO_FACTURA_PDF } from './pedidoFactura';
import { nombreDelRenglon, quienesRecibieron, type OrdenCompra } from '@/tipos/ordenCompra';

function moneda(valor: number | null): string {
  if (valor === null) return '—';
  return `$ ${valor.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Arma el PDF de una orden y devuelve el documento, sin guardarlo.
 *
 * Se separa del guardado porque el mismo PDF tiene dos destinos: la descarga y
 * el adjunto que se manda al backend para el envío automático. Generarlo dos
 * veces con código distinto garantizaría que en algún momento se despeguen.
 *
 * jsPDF y autotable se cargan dinámicamente para que no pesen en el bundle
 * inicial: solo se descargan cuando alguien imprime una orden.
 */
async function construirPdf(orden: OrdenCompra) {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const anchoPagina = doc.internal.pageSize.getWidth();
  const margen = 14;

  await dibujarMembrete(doc, 'ORDEN DE COMPRA', orden.numero);

  // ── Datos del proveedor y de la orden ──
  let y = 46;
  doc.setFontSize(9);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NEGRO);
  doc.text('PROVEEDOR', margen, y);
  doc.text('DATOS DE LA ORDEN', anchoPagina / 2 + 4, y);

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRIS);

  const izquierda: string[] = [
    orden.proveedorNombre ?? '—',
    orden.proveedorCuit ? `CUIT: ${orden.proveedorCuit}` : '',
  ].filter(Boolean);

  const derecha: string[] = [
    `Fecha de emisión: ${formatearFechaSola(orden.fecha)}`,
    orden.pedidaPorNombre || orden.creadoPorNombre
      ? `Solicitó: ${orden.pedidaPorNombre ?? orden.creadoPorNombre}`
      : '',
    // El comprobante con el que llegó: es lo que se compara contra el papel.
    orden.remito ? `Remito: ${orden.remito}` : '',
    orden.factura ? `Factura: ${orden.factura}` : '',
    orden.recibidaEn ? `Recibida: ${formatearFechaSola(orden.recibidaEn)}` : '',
    quienesRecibieron(orden).length > 0 ? `Recibió: ${quienesRecibieron(orden).join(', ')}` : '',
  ].filter(Boolean);

  const filas = Math.max(izquierda.length, derecha.length);
  for (let i = 0; i < filas; i++) {
    if (izquierda[i]) doc.text(izquierda[i], margen, y + i * 4.6);
    if (derecha[i]) doc.text(derecha[i], anchoPagina / 2 + 4, y + i * 4.6);
  }
  y += filas * 4.6 + 4;

  // ── Detalle ──
  const hayPrecios = orden.renglones.some((r) => r.precioUnitario !== null);

  // Una orden que llegó en partes, o que se cerró con faltante, dice cuánto
  // llegó de cada renglón: es lo que se le muestra al proveedor al reclamar.
  const conEntregas = orden.estado === 'RECIBIDA_PARCIAL' || orden.cerradaConFaltante === true;

  const cabecera = [
    '#',
    'Material',
    'Cantidad',
    'Unidad',
    ...(conEntregas ? ['Recibido'] : []),
    ...(hayPrecios ? ['P. unitario', 'Subtotal'] : []),
  ];

  const cuerpo = orden.renglones.map((r, i) => [
    String(i + 1),
    nombreDelRenglon(r) ?? r.materialId ?? '—',
    formatearNumero(r.cantidad),
    r.unidad ?? '—',
    ...(conEntregas
      ? [`${formatearNumero(r.cantidadRecibida ?? 0)} de ${formatearNumero(r.cantidad)}`]
      : []),
    ...(hayPrecios ? [moneda(r.precioUnitario), moneda(r.subtotal)] : []),
  ]);
  const colPrecio = conEntregas ? 5 : 4;

  autoTable(doc, {
    startY: y,
    head: [cabecera],
    body: cuerpo,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.4, textColor: NEGRO },
    headStyles: { fillColor: ROJO, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'center' },
      ...(conEntregas ? { 4: { halign: 'center' } } : {}),
      ...(hayPrecios
        ? { [colPrecio]: { halign: 'right' }, [colPrecio + 1]: { halign: 'right' } }
        : {}),
    },
    margin: { left: margen, right: margen },
  });

  // `lastAutoTable` lo agrega el plugin autotable al documento.
  const finTabla = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  y = finTabla + 8;

  // ── Total ──
  if (orden.total !== null) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NEGRO);
    doc.text('TOTAL', anchoPagina - margen - 46, y);
    doc.setTextColor(...ROJO);
    doc.text(moneda(orden.total), anchoPagina - margen, y, { align: 'right' });
    y += 10;
  }

  // ── Observaciones ──
  if (orden.observaciones) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NEGRO);
    doc.text('Observaciones', margen, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRIS);
    const lineas = doc.splitTextToSize(orden.observaciones, anchoPagina - margen * 2);
    doc.text(lineas, margen, y);
    y += lineas.length * 4.4 + 6;
  }

  // ── Factura digital ──
  // Un recuadro que se vea: es lo que hace que la factura llegue en PDF y el
  // precio se cargue leyéndola.
  {
    const texto = doc.splitTextToSize(PEDIDO_FACTURA_PDF, anchoPagina - margen * 2 - 8);
    const alto = texto.length * 4.4 + 4;
    doc.setDrawColor(...ROJO);
    doc.setLineWidth(0.4);
    doc.roundedRect(margen, y - 4, anchoPagina - margen * 2, alto, 1.5, 1.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NEGRO);
    doc.text(texto, margen + 4, y + 0.5);
    y += alto + 4;
  }

  // ── Cerrada con faltante ──
  if (orden.cerradaConFaltante) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NEGRO);
    doc.text('Cerrada con lo que llegó', margen, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRIS);
    const lineas = doc.splitTextToSize(
      orden.motivoFaltante ?? 'El proveedor no entregó todo lo pedido.',
      anchoPagina - margen * 2,
    );
    doc.text(lineas, margen, y);
    y += lineas.length * 4.4 + 6;
  }

  // ── Firmas ──
  const yFirmas = Math.max(y + 16, 236);
  doc.setDrawColor(150);
  doc.setLineWidth(0.3);
  const anchoFirma = 58;
  doc.line(margen, yFirmas, margen + anchoFirma, yFirmas);
  doc.line(anchoPagina - margen - anchoFirma, yFirmas, anchoPagina - margen, yFirmas);

  doc.setFontSize(8);
  doc.setTextColor(...GRIS);
  doc.text('Solicitado por', margen + anchoFirma / 2, yFirmas + 4, { align: 'center' });
  doc.text('Autorizado por', anchoPagina - margen - anchoFirma / 2, yFirmas + 4, {
    align: 'center',
  });

  // ── Pie ──
  doc.setFontSize(7.5);
  doc.setTextColor(...GRIS);
  doc.text(
    `${EMPRESA.nombre} · Orden ${orden.numero} · Generada el ${formatearFechaSola(new Date().toISOString())}`,
    anchoPagina / 2,
    doc.internal.pageSize.getHeight() - 10,
    { align: 'center' },
  );

  return doc;
}

/** Genera el PDF e inicia la descarga. */
export async function descargarPdfOrdenCompra(orden: OrdenCompra): Promise<void> {
  const doc = await construirPdf(orden);
  doc.save(`${orden.numero}.pdf`);
}

/**
 * El mismo PDF, en base64, para mandarlo al backend como adjunto.
 *
 * Se saca el prefijo `data:application/pdf;base64,` que agrega jsPDF: el
 * backend espera base64 puro y con el prefijo el Buffer saldría corrupto.
 */
export async function pdfOrdenComoBase64(orden: OrdenCompra): Promise<string> {
  const doc = await construirPdf(orden);
  const conPrefijo = doc.output('datauristring');
  return conPrefijo.slice(conPrefijo.indexOf(',') + 1);
}
