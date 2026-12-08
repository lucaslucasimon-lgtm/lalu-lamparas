import { jsPDF } from "jspdf";
import { calcCotizacion, formatCLP } from "./calculations";
import type { ClienteMadera, Cotizacion, LaluConfig } from "./types";

export const LALU_CONTACT = {
  brand: "Lalú Lámparas",
  razonSocial: "Ohlalu SpA",
  rut: "77.614.558-0",
  banco: "Banco de Chile",
  tipoCuenta: "Cuenta Vista",
  numeroCuenta: "00-038-56263-27",
  email: "lalulamparas@gmail.com",
  whatsappNumber: "56922278249",
  whatsappDisplay: "+56 9 2227 8249",
} as const;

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
    ? `Hola ${quote.cliente_nombre}! Te comparto la cotización de *${LALU_CONTACT.brand}*:`
    : `Hola! Te comparto la cotización de *${LALU_CONTACT.brand}*:`;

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
    "🏦 *Datos para transferencia (50% abono):*",
    `${LALU_CONTACT.razonSocial} · RUT ${LALU_CONTACT.rut}`,
    `${LALU_CONTACT.banco} · ${LALU_CONTACT.tipoCuenta}`,
    `N° ${LALU_CONTACT.numeroCuenta}`,
    `Correo: ${LALU_CONTACT.email}`,
    "",
    `_Cotización válida por 15 días. WhatsApp: ${LALU_CONTACT.whatsappDisplay}_`,
  ];

  return lines.join("\n");
}

export async function downloadQuotePDF(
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
  const logoDataUrl = await getLogoDataUrl();
  const fecha = new Date().toLocaleDateString("es-CL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Warm ivory editorial header so the black+gold Lalú logo shines
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, 210, 44, "F");

  // Thin gold bottom accent bar
  doc.setFillColor(234, 179, 8); // amber/gold #EAB308
  doc.rect(0, 44, 210, 1.5, "F");

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 16, 7, 30, 30);
  }

  const titleX = logoDataUrl ? 52 : 18;
  doc.setTextColor(20, 18, 16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("LALÚ LÁMPARAS", titleX, 20);

  doc.setTextColor(120, 113, 108);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Iluminación Artesanal & Madera a Pedido", titleX, 27);
  doc.text(`${LALU_CONTACT.email}  ·  ${LALU_CONTACT.whatsappDisplay}`, titleX, 33);

  doc.setTextColor(20, 18, 16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("COTIZACIÓN", 192, 20, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(120, 113, 108);
  doc.text(fecha, 192, 27, { align: "right" });

  // Client & Project info
  let y = 60;

  if (quote.cliente_nombre) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(120, 113, 108);
    doc.text("CLIENTE", 18, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.setTextColor(20, 18, 16);
    doc.text(quote.cliente_nombre, 18, y);
    y += 12;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(120, 113, 108);
  doc.text("DESCRIPCIÓN DEL PROYECTO", 18, y);
  y += 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20, 18, 16);
  const descLines = doc.splitTextToSize(quote.descripcion || "Lámpara artesanal", 174);
  doc.text(descLines, 18, y);
  y += descLines.length * 7 + 4;

  const extras: string[] = [];
  if (quote.pieza_unica) extras.push("Pieza única / diseño a pedido");
  if (quote.madera_rescatada) extras.push("Madera rescatada de la Patagonia");

  if (extras.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9);
    doc.text(`• ${extras.join("   • ")}`, 18, y);
    y += 8;
  }

  if (quote.notas) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(87, 83, 78);
    const notesLines = doc.splitTextToSize(`Detalle: ${quote.notas}`, 174);
    doc.text(notesLines, 18, y);
    y += notesLines.length * 5.5 + 8;
  } else {
    y += 6;
  }

  // Price summary box
  doc.setDrawColor(231, 226, 216);
  doc.setFillColor(250, 248, 245);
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
  doc.setDrawColor(231, 226, 216);
  doc.line(26, boxY, 184, boxY);

  boxY += 11;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20, 18, 16);
  doc.text("TOTAL A PAGAR (IVA incluido)", 26, boxY);
  doc.setTextColor(180, 83, 9);
  doc.text(formatCLP(res.precioSugerido), 184, boxY, { align: "right" });

  // Bank details card
  y += 64;
  doc.setDrawColor(231, 226, 216);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(18, y, 174, 54, 3, 3, "FD");

  let bankY = y + 11;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(180, 83, 9);
  doc.text("DATOS BANCARIOS PARA TRANSFERENCIA", 26, bankY);

  bankY += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(20, 18, 16);
  doc.text(`${LALU_CONTACT.razonSocial}   ·   RUT ${LALU_CONTACT.rut}`, 26, bankY);

  bankY += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(68, 64, 60);
  doc.text(`${LALU_CONTACT.banco}  —  ${LALU_CONTACT.tipoCuenta}`, 26, bankY);

  bankY += 7;
  doc.text(`Cuenta N°: ${LALU_CONTACT.numeroCuenta}`, 26, bankY);

  bankY += 7;
  doc.text(`Comprobante a: ${LALU_CONTACT.email}`, 26, bankY);

  // WhatsApp direct button inside PDF
  y += 64;
  doc.setFillColor(22, 163, 74); // emerald-600
  doc.roundedRect(18, y, 86, 11, 2.5, 2.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`Escribir por WhatsApp (${LALU_CONTACT.whatsappDisplay})`, 61, y + 7, {
    align: "center",
  });
  doc.link(18, y, 86, 11, {
    url: getWhatsAppChatUrl(`tengo una consulta sobre la cotización: ${quote.descripcion}`),
  });

  // Footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(120, 113, 108);
  doc.text(
    "Cotización válida por 15 días. Para iniciar fabricación se solicita 50% de abono.",
    18,
    280
  );
  doc.text(LALU_CONTACT.brand, 192, 280, { align: "right" });

  const safeName = (quote.descripcion || "cotizacion")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .slice(0, 40);
  doc.save(`cotizacion-lalu-${safeName}.pdf`);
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
    `${LALU_CONTACT.razonSocial} · RUT ${LALU_CONTACT.rut}`,
    `${LALU_CONTACT.banco} · ${LALU_CONTACT.tipoCuenta} N° ${LALU_CONTACT.numeroCuenta}`,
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
    `${LALU_CONTACT.razonSocial} · RUT ${LALU_CONTACT.rut}`,
    `${LALU_CONTACT.banco} · ${LALU_CONTACT.tipoCuenta}`,
    `N° ${LALU_CONTACT.numeroCuenta}`,
    `Comprobante a: ${LALU_CONTACT.email}`,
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
    `${LALU_CONTACT.razonSocial} · RUT ${LALU_CONTACT.rut}`,
    `${LALU_CONTACT.banco} · ${LALU_CONTACT.tipoCuenta}`,
    `N° ${LALU_CONTACT.numeroCuenta}`,
    `Comprobante a: ${LALU_CONTACT.email}`,
    "",
    "¡Quedo atento para coordinar la entrega! 🙌",
  ].join("\n");
}
