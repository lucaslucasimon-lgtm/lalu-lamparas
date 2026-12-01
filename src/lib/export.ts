import { jsPDF } from "jspdf";
import { calcCotizacion, formatCLP } from "./calculations";
import type { ClienteMadera, Cotizacion, LaluConfig } from "./types";

export function buildWhatsAppQuoteMessage(
  quote: Pick<
    Cotizacion,
    | "descripcion"
    | "cliente_nombre"
    | "costo_materiales"
    | "horas"
    | "pieza_unica"
    | "madera_rescatada"
    | "notas"
  >,
  config: LaluConfig
): string {
  const res = calcCotizacion(
    quote.costo_materiales,
    quote.horas,
    quote.pieza_unica,
    quote.madera_rescatada,
    config
  );

  const saludo = quote.cliente_nombre
    ? `Hola ${quote.cliente_nombre}! Te comparto la cotización de *Lalú Lámparas*:`
    : `Hola! Te comparto la cotización de *Lalú Lámparas*:`;

  const tags: string[] = [];
  if (quote.pieza_unica) tags.push("Pieza única a pedido");
  if (quote.madera_rescatada) tags.push("Madera rescatada Patagonia");

  const lines = [
    saludo,
    "",
    `💡 *Proyecto:* ${quote.descripcion}`,
    ...(tags.length ? [`✨ *Características:* ${tags.join(" · ")}`] : []),
    ...(quote.notas ? [`📝 *Detalle:* ${quote.notas}`] : []),
    "",
    `💰 *Valor Neto:* ${formatCLP(res.precioSinIva)}`,
    `🧾 *IVA (${Math.round(config.iva * 100)}%):* ${formatCLP(res.precioConIva - res.precioSinIva)}`,
    `✅ *Total Final (con IVA):* *${formatCLP(res.precioSugerido)}*`,
    "",
    "_Cotización válida por 15 días. Para confirmar el pedido se solicita un 50% de abono._",
  ];

  return lines.join("\n");
}

export function downloadQuotePDF(
  quote: Pick<
    Cotizacion,
    | "descripcion"
    | "cliente_nombre"
    | "costo_materiales"
    | "horas"
    | "pieza_unica"
    | "madera_rescatada"
    | "notas"
  >,
  config: LaluConfig
) {
  const res = calcCotizacion(
    quote.costo_materiales,
    quote.horas,
    quote.pieza_unica,
    quote.madera_rescatada,
    config
  );

  const doc = new jsPDF();
  const fecha = new Date().toLocaleDateString("es-CL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Header band (warm walnut/amber tone)
  doc.setFillColor(41, 37, 36); // stone-800
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(251, 191, 36); // amber-400
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("LALÚ LÁMPARAS", 18, 19);

  doc.setTextColor(231, 229, 228); // stone-200
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Iluminación Artesanal & Madera a Pedido", 18, 27);

  doc.setFontSize(10);
  doc.text(`Fecha: ${fecha}`, 192, 19, { align: "right" });
  doc.text("COTIZACIÓN", 192, 27, { align: "right" });

  // Client & Project info
  doc.setTextColor(28, 25, 23);
  let y = 54;

  if (quote.cliente_nombre) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(120, 113, 108);
    doc.text("CLIENTE", 18, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.setTextColor(28, 25, 23);
    doc.text(quote.cliente_nombre, 18, y);
    y += 12;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(120, 113, 108);
  doc.text("DESCRIPCIÓN DEL PROYECTO", 18, y);
  y += 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(28, 25, 23);
  const descLines = doc.splitTextToSize(quote.descripcion || "Lámpara artesanal", 174);
  doc.text(descLines, 18, y);
  y += descLines.length * 7 + 4;

  const extras: string[] = [];
  if (quote.pieza_unica) extras.push("Pieza única / diseño a pedido");
  if (quote.madera_rescatada) extras.push("Madera rescatada de la Patagonia");

  if (extras.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9); // amber-700
    doc.text(`• ${extras.join("   • ")}`, 18, y);
    y += 8;
  }

  if (quote.notas) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(87, 83, 78);
    const notesLines = doc.splitTextToSize(`Notas: ${quote.notas}`, 174);
    doc.text(notesLines, 18, y);
    y += notesLines.length * 5 + 8;
  } else {
    y += 6;
  }

  // Summary box
  doc.setDrawColor(214, 211, 209);
  doc.setFillColor(250, 250, 249);
  doc.roundedRect(18, y, 174, 52, 3, 3, "FD");

  let boxY = y + 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(68, 64, 60);
  doc.text("Valor Neto", 26, boxY);
  doc.text(formatCLP(res.precioSinIva), 184, boxY, { align: "right" });

  boxY += 10;
  doc.text(`IVA (${Math.round(config.iva * 100)}%)`, 26, boxY);
  doc.text(formatCLP(res.precioConIva - res.precioSinIva), 184, boxY, { align: "right" });

  boxY += 6;
  doc.setDrawColor(214, 211, 209);
  doc.line(26, boxY, 184, boxY);

  boxY += 11;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(28, 25, 23);
  doc.text("TOTAL A PAGAR (IVA incluido)", 26, boxY);
  doc.setTextColor(180, 83, 9);
  doc.text(formatCLP(res.precioSugerido), 184, boxY, { align: "right" });

  // Footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120, 113, 108);
  doc.text(
    "Cotización válida por 15 días. Para iniciar fabricación se solicita 50% de abono.",
    18,
    275
  );
  doc.text("Lalú Lámparas", 192, 275, { align: "right" });

  const safeName = (quote.descripcion || "cotizacion")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .slice(0, 40);
  doc.save(`cotizacion-lalu-${safeName}.pdf`);
}

export function buildWhatsAppWoodClientMessage(cliente: ClienteMadera): string {
  const saldo = Math.max(0, cliente.precio_cotizado - cliente.abono);
  return [
    `Hola ${cliente.nombre}! Te comparto el resumen de tu pedido de madera a medida en *Lalú Lámparas*:`,
    "",
    `🪵 *Madera:* ${cliente.tipo_madera || "Por definir"}`,
    `📐 *Medidas:* ${cliente.medidas || "Por definir"}`,
    `📌 *Estado:* ${cliente.estado}`,
    "",
    `💵 *Precio Cotizado:* ${formatCLP(cliente.precio_cotizado)}`,
    `✅ *Abono registrado:* ${formatCLP(cliente.abono)}`,
    `⏳ *Saldo pendiente:* ${formatCLP(saldo)}`,
    ...(cliente.notas ? ["", `📝 *Notas:* ${cliente.notas}`] : []),
  ].join("\n");
}
