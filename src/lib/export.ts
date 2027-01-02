import { jsPDF } from "jspdf";
import {
  calcCotizacion,
  formatCLP,
  getExtrasCostFromCatalog,
} from "./calculations";
import type { ClienteMadera, Componente, Cotizacion, LaluConfig } from "./types";

export const LALU_CONTACT = {
  brand: "Lalú Lámparas",
  razonSocial: "Ohlalu SpA",
  rut: "77.614.558-0",
  banco: "Banco de Chile",
  tipoCuenta: "Cuenta Vista",
  numeroCuenta: "00-038-56263-27",
  email: "hola@lalulamparas.com",
  whatsappNumber: "56922278249",
  whatsappDisplay: "+56 9 2227 8249",
} as const;

export const BANK_TRANSFER_TEXT = [
  LALU_CONTACT.razonSocial,
  LALU_CONTACT.rut,
  LALU_CONTACT.banco,
  LALU_CONTACT.tipoCuenta,
  LALU_CONTACT.numeroCuenta,
  LALU_CONTACT.email,
].join("\n");

export const LALU_BANK_COPY_URL =
  "https://lalu-lamparas.vercel.app/datos-transferencia";

export function formatQuoteNumber(num?: number | null): string {
  if (typeof num === "number" && Number.isFinite(num) && num > 0) {
    return `N° ${String(Math.floor(num)).padStart(4, "0")}`;
  }
  return "N° —";
}

export function getWhatsAppChatUrl(extraMessage?: string): string {
  const base = extraMessage ? `Hola Lalú, ${extraMessage}` : "Hola Lalú";
  return `https://wa.me/${LALU_CONTACT.whatsappNumber}?text=${encodeURIComponent(base)}`;
}

export function normalizeChilePhone(phone: string): string | null {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.startsWith("56")) return digits;
  if (digits.length === 9 && digits.startsWith("9")) return `56${digits}`;
  return digits;
}

export function buildClientWhatsAppUrl(phone: string, text: string): string | null {
  const normalized = normalizeChilePhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

let cachedLogoDataUrl: string | null = null;

async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch("/logo-lalu.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("logo read error"));
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
}

export function isValidHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getQuoteCalc(
  quote: Pick<
    Cotizacion,
    | "costo_materiales"
    | "horas"
    | "pieza_unica"
    | "madera_rescatada"
    | "cantidad"
    | "descuento_pct"
    | "extra_wifi"
    | "extra_cct"
    | "costo_envio_embalaje"
  >,
  config: LaluConfig,
  componentes: Componente[] = []
) {
  const extras = getExtrasCostFromCatalog(
    componentes,
    quote.extra_wifi,
    quote.extra_cct
  );
  return calcCotizacion(
    quote.costo_materiales,
    quote.horas,
    quote.pieza_unica,
    quote.madera_rescatada,
    config,
    {
      cantidad: quote.cantidad ?? 1,
      descuentoPct: quote.descuento_pct ?? 0,
      extraMateriales: extras.totalExtras,
      costoEnvio: quote.costo_envio_embalaje ?? 0,
    }
  );
}

export function buildWhatsAppQuoteMessage(
  quote: Pick<
    Cotizacion,
    | "numero_cotizacion"
    | "descripcion"
    | "cliente_nombre"
    | "cliente_ciudad"
    | "costo_materiales"
    | "horas"
    | "pieza_unica"
    | "madera_rescatada"
    | "cantidad"
    | "descuento_pct"
    | "extra_wifi"
    | "extra_cct"
    | "costo_envio_embalaje"
    | "notas"
  >,
  config: LaluConfig,
  componentes: Componente[] = []
): string {
  const res = getQuoteCalc(quote, config, componentes);

  const numLabel =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? ` ${formatQuoteNumber(quote.numero_cotizacion)}`
      : "";

  const saludo = quote.cliente_nombre
    ? `Hola ${quote.cliente_nombre}! Te comparto la cotización${numLabel} de *${LALU_CONTACT.brand}*:`
    : `Hola! Te comparto la cotización${numLabel} de *${LALU_CONTACT.brand}*:`;

  const tags: string[] = [];
  if (quote.pieza_unica) tags.push("Pieza a pedido");
  if (quote.madera_rescatada) tags.push("Madera rescatada de casas derrumbadas");
  if (quote.extra_wifi) tags.push("Dimmer WiFi");
  if (quote.extra_cct) tags.push("Luz CCT + Control remoto");

  const qtyText = res.cantidad > 1 ? ` (×${res.cantidad} unidades)` : "";

  const lines = [
    saludo,
    "",
    `💡 *Proyecto:* ${quote.descripcion}${qtyText}`,
    ...(quote.cliente_ciudad ? [`📍 *Ciudad:* ${quote.cliente_ciudad}`] : []),
    ...(tags.length ? [`✨ *Características:* ${tags.join(" · ")}`] : []),
    ...(quote.notas ? [`📝 *Detalle:* ${quote.notas}`] : []),
    ...(res.descuentoPct > 0
      ? [`🏷️ *Descuento aplicado:* ${res.descuentoPct}%`]
      : []),
    ...(res.costoEnvio > 0
      ? [`📦 *Embalaje / Envío incluido:* ${formatCLP(res.costoEnvio)}`]
      : []),
    "",
    `💰 *Valor Neto:* ${formatCLP(res.netoCuadrado)}`,
    `🧾 *IVA (${Math.round(config.iva * 100)}%):* ${formatCLP(res.ivaCuadrado)}`,
    `✅ *Total Final (con IVA):* *${formatCLP(res.precioSugerido)}*`,
    "",
    "🏦 *Datos para transferencia (50% abono):*",
    LALU_CONTACT.razonSocial,
    LALU_CONTACT.rut,
    LALU_CONTACT.banco,
    LALU_CONTACT.tipoCuenta,
    LALU_CONTACT.numeroCuenta,
    LALU_CONTACT.email,
    "",
    `_Cotización válida por 15 días. WhatsApp: ${LALU_CONTACT.whatsappDisplay}_`,
  ];

  return lines.join("\n");
}

export function buildClientEmailMailtoUrl(
  quote: Pick<
    Cotizacion,
    | "numero_cotizacion"
    | "descripcion"
    | "cliente_nombre"
    | "cliente_correo"
    | "cliente_ciudad"
    | "costo_materiales"
    | "horas"
    | "pieza_unica"
    | "madera_rescatada"
    | "cantidad"
    | "descuento_pct"
    | "extra_wifi"
    | "extra_cct"
    | "costo_envio_embalaje"
    | "notas"
  >,
  config: LaluConfig,
  componentes: Componente[] = []
): string | null {
  const to = (quote.cliente_correo || "").trim();
  if (!to || !to.includes("@")) return null;

  const res = getQuoteCalc(quote, config, componentes);

  const numLabel =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? ` ${formatQuoteNumber(quote.numero_cotizacion)}`
      : "";
  const abono50 = Math.round(res.precioSugerido / 2);

  const subject = `Cotización${numLabel} — ${quote.descripcion} | ${LALU_CONTACT.brand}`;
  const greeting = quote.cliente_nombre
    ? `Hola ${quote.cliente_nombre},`
    : "Hola,";

  const tags: string[] = [];
  if (quote.pieza_unica) tags.push("Pieza a pedido");
  if (quote.madera_rescatada) tags.push("Madera rescatada de casas derrumbadas");
  if (quote.extra_wifi) tags.push("Dimmer WiFi");
  if (quote.extra_cct) tags.push("Luz CCT + Control remoto");

  const qtyText = res.cantidad > 1 ? ` (×${res.cantidad} unidades)` : "";

  const bodyLines = [
    greeting,
    "",
    `Gracias por escribirnos desde www.lalulamparas.com. Te comparto la cotización${numLabel} para tu proyecto:`,
    "",
    `Proyecto: ${quote.descripcion}${qtyText}`,
    ...(quote.cliente_ciudad ? [`Ciudad: ${quote.cliente_ciudad}`] : []),
    ...(tags.length ? [`Características: ${tags.join(" · ")}`] : []),
    ...(quote.notas ? [`Detalle: ${quote.notas}`] : []),
    ...(res.descuentoPct > 0
      ? [`Descuento aplicado: ${res.descuentoPct}%`]
      : []),
    ...(res.costoEnvio > 0
      ? [`Embalaje / Envío incluido: ${formatCLP(res.costoEnvio)}`]
      : []),
    "",
    `Valor neto: ${formatCLP(res.netoCuadrado)}`,
    `IVA (${Math.round(config.iva * 100)}%): ${formatCLP(res.ivaCuadrado)}`,
    `Total final (IVA incluido): ${formatCLP(res.precioSugerido)}`,
    `Abono inicial 50% para agendar taller: ${formatCLP(abono50)}`,
    "",
    "Datos para transferencia:",
    LALU_CONTACT.razonSocial,
    LALU_CONTACT.rut,
    LALU_CONTACT.banco,
    LALU_CONTACT.tipoCuenta,
    LALU_CONTACT.numeroCuenta,
    LALU_CONTACT.email,
    "",
    "Si quieres ajustar medidas o resolver cualquier duda, respóndeme este correo o escríbeme por WhatsApp:",
    `${LALU_CONTACT.whatsappDisplay}`,
    "",
    "Saludos,",
    LALU_CONTACT.brand,
    "Punta Arenas · Envíos a todo Chile",
  ];

  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join("\n"))}`;
}

export function buildWhatsAppFollowUpMessage(
  quote: Pick<Cotizacion, "numero_cotizacion" | "descripcion" | "cliente_nombre">,
  _config?: LaluConfig
): string {
  void _config;
  const numLabel =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? ` ${formatQuoteNumber(quote.numero_cotizacion)}`
      : "";
  const saludo = quote.cliente_nombre ? `Hola ${quote.cliente_nombre}!` : "Hola!";
  return [
    `${saludo} Te escribo de *${LALU_CONTACT.brand}* para saber si pudiste revisar la cotización${numLabel} de *${quote.descripcion}*.`,
    "",
    "Si quieres ajustar el largo, el tono de luz, ver opciones de madera o resolver alguna duda de instalación/envío, feliz lo conversamos 🙌",
  ].join("\n");
}

export function buildEmailFollowUpMailtoUrl(
  quote: Pick<Cotizacion, "numero_cotizacion" | "descripcion" | "cliente_nombre" | "cliente_correo">
): string | null {
  const to = (quote.cliente_correo || "").trim();
  if (!to || !to.includes("@")) return null;
  const numLabel =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? ` ${formatQuoteNumber(quote.numero_cotizacion)}`
      : "";
  const subject = `Seguimiento Cotización${numLabel} — ${quote.descripcion} | ${LALU_CONTACT.brand}`;
  const greeting = quote.cliente_nombre ? `Hola ${quote.cliente_nombre},` : "Hola,";
  const body = [
    greeting,
    "",
    `Te escribo brevemente para saber si pudiste revisar la cotización${numLabel} de "${quote.descripcion}".`,
    "",
    "Si necesitas ajustar medidas, tipo de luz o tienes cualquier duda sobre plazos o envío, feliz lo conversamos por acá o por WhatsApp:",
    LALU_CONTACT.whatsappDisplay,
    "",
    "Un saludo,",
    LALU_CONTACT.brand,
  ].join("\n");
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type QuotePDFInput = Pick<
  Cotizacion,
  | "numero_cotizacion"
  | "descripcion"
  | "cliente_nombre"
  | "cliente_correo"
  | "cliente_telefono"
  | "cliente_ciudad"
  | "costo_materiales"
  | "horas"
  | "pieza_unica"
  | "madera_rescatada"
  | "cantidad"
  | "descuento_pct"
  | "extra_wifi"
  | "extra_cct"
  | "costo_envio_embalaje"
  | "notas"
>;

export function buildQuotePDFDoc(
  quote: QuotePDFInput,
  config: LaluConfig,
  logoDataUrl: string | null,
  componentes: Componente[] = []
): jsPDF {
  const res = getQuoteCalc(quote, config, componentes);

  const doc = new jsPDF();
  const fecha = new Date().toLocaleDateString("es-CL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const marginX = 18;
  const contentW = 174;
  const rightX = marginX + contentW;
  const quoteNumLabel = formatQuoteNumber(quote.numero_cotizacion);
  const abono50 = Math.round(res.precioSugerido / 2);
  const saldo50 = res.precioSugerido - abono50;

  // Fondo completo alabastro cálido (1 sola página A4 garantizada)
  doc.setFillColor(253, 251, 247); // #FDFBF7
  doc.rect(0, 0, 210, 297, "F");

  // Encabezado editorial limpio (y = 13..35)
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", marginX, 13, 18, 18);
  }
  const brandX = logoDataUrl ? marginX + 23 : marginX;
  doc.setTextColor(28, 25, 23); // #1C1917
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text("LALÚ LÁMPARAS", brandX, 21);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108); // #78716C
  doc.text("Iluminación hecha a mano  ·  Punta Arenas", brandX, 26.5);

  doc.setTextColor(28, 25, 23);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`COTIZACIÓN ${quoteNumLabel}`, rightX, 20, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108);
  doc.text(fecha, rightX, 25, { align: "right" });
  doc.text(LALU_CONTACT.email, rightX, 29.5, { align: "right" });

  // Separador hairline inferior
  doc.setDrawColor(229, 223, 213); // #E5DFD5
  doc.setLineWidth(0.25);
  doc.line(marginX, 35, rightX, 35);

  // Saludo personal (y = 45..61)
  let y = 45;
  const cleanName = (quote.cliente_nombre || "").trim();
  const greeting = cleanName ? `Hola, ${cleanName}.` : "Hola.";
  doc.setFont("helvetica", "normal");
  doc.setFontSize(14.5);
  doc.setTextColor(28, 25, 23);
  doc.text(greeting, marginX, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(107, 101, 94); // #6B655E
  const introLines = doc.splitTextToSize(
    "Gracias por escribirnos. Te comparto el detalle de tu pieza hecha a mano en lenga recuperada de la Patagonia.",
    contentW
  );
  doc.text(introLines, marginX, y);
  y += introLines.length * 4.5 + 7;

  // Bloque discreto de datos del cliente (solo si existe al menos un campo)
  const clientFields = [
    { label: "CLIENTE", value: cleanName },
    { label: "CIUDAD", value: (quote.cliente_ciudad || "").trim() },
    { label: "CORREO", value: (quote.cliente_correo || "").trim() },
    { label: "WHATSAPP", value: (quote.cliente_telefono || "").trim() },
  ].filter((f) => f.value.length > 0);

  if (clientFields.length > 0) {
    const rows = Math.ceil(clientFields.length / 2);
    const cardH = rows === 1 ? 15 : 25;
    doc.setFillColor(246, 242, 235); // #F6F2EB
    doc.setDrawColor(230, 224, 214); // #E6E0D6
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentW, cardH, 2, 2, "FD");

    clientFields.forEach((field, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const fx = marginX + 6 + col * (contentW / 2 - 2);
      const fy = y + 5.5 + row * 10;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(120, 113, 108);
      doc.text(field.label, fx, fy);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(28, 25, 23);
      const valText = doc.splitTextToSize(field.value, contentW / 2 - 12)[0] || field.value;
      doc.text(valText, fx, fy + 4.3);
    });

    y += cardH + 9;
  } else {
    y += 4;
  }

  // Sección Proyecto y detalle
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("PROYECTO", marginX, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(28, 25, 23);
  const rawDescLines = doc.splitTextToSize(
    `${quote.descripcion || "Lámpara artesanal"}${res.cantidad > 1 ? ` (×${res.cantidad} unidades)` : ""}`,
    contentW
  );
  const descLines =
    rawDescLines.length > 2
      ? [rawDescLines[0], `${rawDescLines[1].slice(0, -1).trimEnd()}…`]
      : rawDescLines;
  doc.text(descLines, marginX, y);
  y += descLines.length * 5.5 + 2.5;

  const extras: string[] = [];
  if (quote.pieza_unica) extras.push("Pieza a pedido");
  if (quote.madera_rescatada) extras.push("Madera rescatada de casas derrumbadas");
  if (quote.extra_wifi) extras.push("Dimmer WiFi");
  if (quote.extra_cct) extras.push("Luz CCT + Control remoto");
  if (res.descuentoPct > 0) extras.push(`Descuento ${res.descuentoPct}%`);
  if (res.costoEnvio > 0) extras.push(`Embalaje/Envío incluido (${formatCLP(res.costoEnvio)})`);

  if (extras.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(154, 107, 47); // #9A6B2F ocre suave
    doc.text(extras.join("  ·  "), marginX, y);
    y += 5.5;
  }

  if (quote.notas && quote.notas.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(107, 101, 94);
    const rawNotes = doc.splitTextToSize(quote.notas.trim(), contentW);
    const notesLines =
      rawNotes.length > 4
        ? [...rawNotes.slice(0, 3), `${rawNotes[3].slice(0, -1).trimEnd()}…`]
        : rawNotes;
    doc.text(notesLines, marginX, y);
    y += notesLines.length * 4.5 + 4;
  }

  // Resumen de inversión — Ledger minimalista (~37 mm)
  y = Math.min(y + 5, 142);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("RESUMEN DE INVERSIÓN", marginX, y);
  y += 4;

  doc.setDrawColor(229, 223, 213);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, rightX, y);
  y += 7.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(68, 64, 60);
  doc.text("Valor neto", marginX, y);
  doc.text(formatCLP(res.netoCuadrado), rightX, y, { align: "right" });
  y += 7;

  doc.text(`IVA (${Math.round(config.iva * 100)}%)`, marginX, y);
  doc.text(formatCLP(res.ivaCuadrado), rightX, y, {
    align: "right",
  });
  y += 5;

  doc.setDrawColor(229, 223, 213);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, rightX, y);
  y += 8.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(28, 25, 23);
  doc.text("Total (IVA incluido)", marginX, y);
  doc.setTextColor(154, 107, 47); // #9A6B2F
  doc.text(formatCLP(res.precioSugerido), rightX, y, { align: "right" });
  y += 6.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(120, 113, 108);
  doc.text(
    `Abono inicial 50% para agendar taller: ${formatCLP(abono50)}   ·   Saldo 50% contra entrega: ${formatCLP(saldo50)}`,
    marginX,
    y
  );

  // Bloque editorial de 2 columnas: Plazo/Despacho y Madera Recuperada
  const infoTop = y + 7;
  doc.setDrawColor(229, 223, 213); // #E5DFD5 hairline
  doc.setLineWidth(0.25);
  doc.line(marginX, infoTop, rightX, infoTop);

  const colW = 83;
  const colRightX = marginX + colW + 8;
  const infoLabelY = infoTop + 5.5;
  const infoTextY = infoLabelY + 4.3;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("PLAZO Y DESPACHO", marginX, infoLabelY);
  doc.text("MADERA RECUPERADA", colRightX, infoLabelY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.setTextColor(107, 101, 94);
  const leftLines = doc.splitTextToSize(
    "Plazo de taller entre 10 y 30 días según diseño y disponibilidad. Envíos al resto de Chile vía Starken.",
    colW
  );
  const rightLines = doc.splitTextToSize(
    "Cada veta es única y puede presentar marcas de clavos y grietas propias de su pasado.",
    colW
  );
  doc.text(leftLines, marginX, infoTextY, { lineHeightFactor: 1.33 });
  doc.text(rightLines, colRightX, infoTextY, { lineHeightFactor: 1.33 });

  const infoEnd = infoTextY + Math.max(leftLines.length, rightLines.length) * 3.9;

  // Datos bancarios en formato vertical limpio (copiar-pegar para apps de banco en Chile)
  const bankTop = Math.min(Math.max(infoEnd + 5, 195), 199);
  const bankH = 35;
  doc.setFillColor(246, 242, 235); // #F6F2EB
  doc.setDrawColor(230, 224, 214); // #E6E0D6
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, bankTop, contentW, bankH, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("DATOS PARA TRANSFERENCIA", 25, bankTop + 6);

  const bankLines: Array<{ text: string; size: number; bold: boolean; color: [number, number, number] }> = [
    { text: LALU_CONTACT.razonSocial, size: 9, bold: true, color: [28, 25, 23] },
    { text: LALU_CONTACT.rut, size: 8.5, bold: false, color: [68, 64, 60] },
    { text: LALU_CONTACT.banco, size: 8.5, bold: false, color: [68, 64, 60] },
    { text: LALU_CONTACT.tipoCuenta, size: 8.5, bold: false, color: [68, 64, 60] },
    { text: LALU_CONTACT.numeroCuenta, size: 8.5, bold: true, color: [28, 25, 23] },
    { text: LALU_CONTACT.email, size: 8.5, bold: false, color: [68, 64, 60] },
  ];

  bankLines.forEach((line, idx) => {
    doc.setFont("helvetica", line.bold ? "bold" : "normal");
    doc.setFontSize(line.size);
    doc.setTextColor(...line.color);
    doc.text(line.text, 25, bankTop + 11.5 + idx * 4.1);
  });

  // Botón clicable "Copiar datos" -> abre página pública minimalista /datos-transferencia
  const copyBtnX = 147;
  const copyBtnY = bankTop + 12.5;
  const copyBtnW = 38;
  const copyBtnH = 9.5;
  doc.setFillColor(234, 227, 214); // #EAE3D6 arena cálido
  doc.setDrawColor(212, 201, 184); // #D4C9B8
  doc.setLineWidth(0.35);
  doc.roundedRect(copyBtnX, copyBtnY, copyBtnW, copyBtnH, 2, 2, "FD");
  doc.setTextColor(28, 25, 23); // #1C1917
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Copiar datos", copyBtnX + copyBtnW / 2, copyBtnY + 6, {
    align: "center",
  });
  doc.link(copyBtnX, copyBtnY, copyBtnW, copyBtnH, {
    url: LALU_BANK_COPY_URL,
  });

  // Cierre conversacional + 2 botones clicables
  const closeY = bankTop + bankH + 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(87, 83, 78); // #57534E
  const closeLines = doc.splitTextToSize(
    "Si tienes alguna duda, quieres ajustar medidas o prefieres conversar otras opciones, puedes escribirme por WhatsApp o responder por correo — todo se puede conversar.",
    contentW
  );
  doc.text(closeLines, marginX, closeY);

  const btnY = closeY + closeLines.length * 4.3 + 2.8;
  const btnH = 10;

  // Botón izquierdo: WhatsApp (verde WhatsApp oscuro/premium)
  const waBtnW = 84;
  doc.setFillColor(21, 122, 66); // #157A42
  doc.roundedRect(marginX, btnY, waBtnW, btnH, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    `Escribir por WhatsApp · ${LALU_CONTACT.whatsappDisplay}`,
    marginX + waBtnW / 2,
    btnY + 6.4,
    { align: "center" }
  );
  doc.link(marginX, btnY, waBtnW, btnH, {
    url: getWhatsAppChatUrl(
      `tengo una consulta sobre la cotización ${quoteNumLabel}: ${quote.descripcion}`
    ),
  });

  // Botón derecho: Responder por correo (arena cálido diferenciable)
  const mailBtnX = 106;
  const mailBtnW = 86;
  doc.setFillColor(234, 227, 214); // #EAE3D6
  doc.setDrawColor(212, 201, 184); // #D4C9B8
  doc.setLineWidth(0.35);
  doc.roundedRect(mailBtnX, btnY, mailBtnW, btnH, 2, 2, "FD");
  doc.setTextColor(28, 25, 23);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    `Responder por correo · ${LALU_CONTACT.email}`,
    mailBtnX + mailBtnW / 2,
    btnY + 6.4,
    { align: "center" }
  );
  const mailSubject = `Consulta Cotización ${quoteNumLabel} — ${quote.descripcion}`;
  doc.link(mailBtnX, btnY, mailBtnW, btnH, {
    url: `mailto:${LALU_CONTACT.email}?subject=${encodeURIComponent(mailSubject)}`,
  });

  // Pie de página editorial (y = 274..280)
  doc.setDrawColor(229, 223, 213); // #E5DFD5 hairline
  doc.setLineWidth(0.3);
  doc.line(marginX, 274, rightX, 274);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(120, 113, 108); // #78716C
  doc.text(
    "Cotización válida por 15 días  ·  Envíos a todo Chile",
    marginX,
    280
  );
  doc.text(`${LALU_CONTACT.email}  ·  lalulamparas.com`, rightX, 280, {
    align: "right",
  });

  return doc;
}

export async function downloadQuotePDF(
  quote: QuotePDFInput,
  config: LaluConfig,
  componentes: Componente[] = []
) {
  const logoDataUrl = await getLogoDataUrl();
  const doc = buildQuotePDFDoc(quote, config, logoDataUrl, componentes);

  const safeSlug = (quote.descripcion || "cotizacion")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const numPrefix =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? `${String(Math.floor(quote.numero_cotizacion)).padStart(4, "0")}-`
      : "";
  doc.save(`cotizacion-lalu-${numPrefix}${safeSlug || "proyecto"}.pdf`);
}

export function buildWhatsAppWoodClientMessage(cliente: ClienteMadera): string {
  const saldo = Math.max(0, cliente.precio_cotizado - cliente.abono);
  return [
    `Hola ${cliente.nombre}! Te comparto el estado de tu pedido en *${LALU_CONTACT.brand}*:`,
    "",
    `💡 *Pedido / Lámpara:* ${cliente.tipo_madera || "Por definir"}`,
    `📝 *Detalle:* ${cliente.medidas || "—"}`,
    `📌 *Estado:* ${cliente.estado}`,
    "",
    `💵 *Precio Total:* ${formatCLP(cliente.precio_cotizado)}`,
    `✅ *Abono registrado:* ${formatCLP(cliente.abono)}`,
    `⏳ *Saldo pendiente:* ${formatCLP(saldo)}`,
    "",
    "🏦 *Datos bancarios:*",
    LALU_CONTACT.razonSocial,
    LALU_CONTACT.rut,
    LALU_CONTACT.banco,
    LALU_CONTACT.tipoCuenta,
    LALU_CONTACT.numeroCuenta,
    LALU_CONTACT.email,
    ...(cliente.notas ? ["", `📝 *Notas:* ${cliente.notas}`] : []),
  ].join("\n");
}

export function buildWhatsAppDepositReminder(cliente: ClienteMadera): string {
  const abono50 = Math.round(cliente.precio_cotizado / 2);
  return [
    `Hola ${cliente.nombre}! Qué alegría confirmar tu pedido de *${cliente.tipo_madera || "lámpara artesanal"}* en *${LALU_CONTACT.brand}* ✨`,
    "",
    `Para agendar tu cupo en la lista de fabricación del taller, te comparto el detalle del *50% de abono inicial*:`,
    "",
    `💵 *Total pedido:* ${formatCLP(cliente.precio_cotizado)}`,
    `✅ *Abono inicial (50%):* *${formatCLP(abono50)}*`,
    `⏳ *Saldo restante contra entrega (50%):* ${formatCLP(cliente.precio_cotizado - abono50)}`,
    "",
    "🏦 *Datos para transferencia:*",
    LALU_CONTACT.razonSocial,
    LALU_CONTACT.rut,
    LALU_CONTACT.banco,
    LALU_CONTACT.tipoCuenta,
    LALU_CONTACT.numeroCuenta,
    LALU_CONTACT.email,
    "",
    "Apenas me envíes el comprobante queda agendada en taller 🙌",
  ].join("\n");
}

export function buildWhatsAppFinalBalanceReminder(cliente: ClienteMadera): string {
  const saldo = Math.max(0, cliente.precio_cotizado - cliente.abono);
  return [
    `Hola ${cliente.nombre}! Te escribo desde *${LALU_CONTACT.brand}* para contarte que tu *${cliente.tipo_madera || "lámpara"}* ya está en etapa final / lista para coordinar entrega ✨`,
    "",
    `Te comparto el resumen del *saldo restante (50%)* para coordinar el despacho o retiro:`,
    "",
    `💵 *Total pedido:* ${formatCLP(cliente.precio_cotizado)}`,
    `✅ *Abono ya recibido:* ${formatCLP(cliente.abono)}`,
    `⏳ *Saldo pendiente:* *${formatCLP(saldo)}*`,
    "",
    "🏦 *Datos para transferencia:*",
    LALU_CONTACT.razonSocial,
    LALU_CONTACT.rut,
    LALU_CONTACT.banco,
    LALU_CONTACT.tipoCuenta,
    LALU_CONTACT.numeroCuenta,
    LALU_CONTACT.email,
    "",
    "¡Quedo atento para coordinar la entrega! 🙌",
  ].join("\n");
}

export function buildWhatsAppStarkenDispatchMessage(cliente: ClienteMadera): string {
  const codigo = (cliente.starken_codigo || "").trim();
  return [
    `Hola ${cliente.nombre}! Te escribo desde *${LALU_CONTACT.brand}* para contarte que tu *${cliente.tipo_madera || "lámpara"}* ya fue despachada vía Starken ✨`,
    "",
    ...(codigo ? [`📦 *N° de orden Starken:* ${codigo}`] : []),
    "🔎 *Seguimiento:* https://www.starken.cl/seguimiento",
    "",
    "Cualquier duda cuando llegue me avisas 🙌",
  ].join("\n");
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(";"),
    ...rows.map((r) => r.map(escapeCsvCell).join(";")),
  ];
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildQuotesCsvContent(
  cotizaciones: Cotizacion[],
  config: LaluConfig,
  componentes: Componente[] = []
): { headers: string[]; rows: unknown[][] } {
  const headers = [
    "N° Cotización",
    "Fecha",
    "Origen",
    "Estado Revisión",
    "Estado Comercial",
    "Cliente",
    "Perfil",
    "Correo",
    "Teléfono",
    "Ciudad",
    "Proyecto",
    "Cantidad",
    "Materiales Unit.",
    "Horas Unit.",
    "Descuento %",
    "Envío/Embalaje",
    "Neto Cuadrado",
    "IVA",
    "Total c/IVA",
    "Ganancia Neta Est.",
  ];
  const rows = cotizaciones.map((q) => {
    const calc = getQuoteCalc(q, config, componentes);
    return [
      formatQuoteNumber(q.numero_cotizacion),
      q.created_at ? q.created_at.slice(0, 10) : "",
      q.origen || "manual",
      q.estado_revision || "lista",
      q.estado_comercial || "pendiente",
      q.cliente_nombre,
      q.cliente_perfil || "",
      q.cliente_correo || "",
      q.cliente_telefono || "",
      q.cliente_ciudad || "",
      q.descripcion,
      calc.cantidad,
      Math.round(calc.materialesUnitario),
      q.horas,
      calc.descuentoPct,
      calc.costoEnvio,
      calc.netoCuadrado,
      calc.ivaCuadrado,
      calc.precioSugerido,
      Math.round(calc.gananciaNeta),
    ];
  });
  return { headers, rows };
}

export function downloadQuotesCSV(
  cotizaciones: Cotizacion[],
  config: LaluConfig,
  componentes: Componente[] = []
) {
  const { headers, rows } = buildQuotesCsvContent(cotizaciones, config, componentes);
  const stamp = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`lalu-cotizaciones-${stamp}.csv`, headers, rows);
}

export function downloadOrdersCSV(clientes: ClienteMadera[]) {
  const headers = [
    "Fecha Ingreso",
    "Cliente",
    "Teléfono",
    "Correo",
    "Ciudad",
    "Instagram",
    "Producto",
    "Estado",
    "Fecha Entrega Est.",
    "N° Starken",
    "Precio Total",
    "Abonado",
    "Saldo Pendiente",
    "Notas",
  ];
  const rows = clientes.map((c) => [
    c.created_at ? c.created_at.slice(0, 10) : "",
    c.nombre,
    c.telefono,
    c.correo || "",
    c.ciudad || "",
    c.instagram,
    c.tipo_madera,
    c.estado,
    c.fecha_entrega_estimada || "",
    c.starken_codigo || "",
    Math.round(c.precio_cotizado),
    Math.round(c.abono),
    Math.max(0, Math.round(c.precio_cotizado - c.abono)),
    c.notas,
  ]);
  const stamp = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`lalu-pedidos-espera-${stamp}.csv`, headers, rows);
}
