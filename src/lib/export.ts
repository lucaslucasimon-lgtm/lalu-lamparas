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
  email: "hola@lalulamparas.com",
  whatsappNumber: "56922278249",
  whatsappDisplay: "+56 9 2227 8249",
} as const;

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

  const numLabel =
    typeof quote.numero_cotizacion === "number" && quote.numero_cotizacion > 0
      ? ` ${formatQuoteNumber(quote.numero_cotizacion)}`
      : "";

  const saludo = quote.cliente_nombre
    ? `Hola ${quote.cliente_nombre}! Te comparto la cotización${numLabel} de *${LALU_CONTACT.brand}*:`
    : `Hola! Te comparto la cotización${numLabel} de *${LALU_CONTACT.brand}*:`;

  const tags: string[] = [];
  if (quote.pieza_unica) tags.push("Pieza única a pedido");
  if (quote.madera_rescatada) tags.push("Madera rescatada Patagonia");

  const lines = [
    saludo,
    "",
    `💡 *Proyecto:* ${quote.descripcion}`,
    ...(quote.cliente_ciudad ? [`📍 *Ciudad:* ${quote.cliente_ciudad}`] : []),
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
  doc.text("Iluminación artesanal  ·  Punta Arenas", brandX, 26.5);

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
    quote.descripcion || "Lámpara artesanal",
    contentW
  );
  const descLines =
    rawDescLines.length > 2
      ? [rawDescLines[0], `${rawDescLines[1].slice(0, -1).trimEnd()}…`]
      : rawDescLines;
  doc.text(descLines, marginX, y);
  y += descLines.length * 5.5 + 2.5;

  const extras: string[] = [];
  if (quote.pieza_unica) extras.push("Pieza única a pedido");
  if (quote.madera_rescatada) extras.push("Madera rescatada Patagonia");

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
      rawNotes.length > 5
        ? [...rawNotes.slice(0, 4), `${rawNotes[4].slice(0, -1).trimEnd()}…`]
        : rawNotes;
    doc.text(notesLines, marginX, y);
    y += notesLines.length * 4.5 + 4;
  }

  // Resumen de inversión — Ledger minimalista (~37 mm)
  y = Math.min(y + 6, 152);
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
  doc.text(formatCLP(res.precioSinIva), rightX, y, { align: "right" });
  y += 7;

  doc.text(`IVA (${Math.round(config.iva * 100)}%)`, marginX, y);
  doc.text(formatCLP(res.precioConIva - res.precioSinIva), rightX, y, {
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

  // Datos bancarios en 2 columnas (26 mm de alto)
  const bankTop = Math.min(Math.max(y + 10, 198), 202);
  const bankH = 26;
  doc.setFillColor(246, 242, 235); // #F6F2EB
  doc.setDrawColor(230, 224, 214); // #E6E0D6
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, bankTop, contentW, bankH, 2, 2, "FD");

  // Columna izquierda
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("DATOS PARA TRANSFERENCIA", 25, bankTop + 7.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(28, 25, 23);
  doc.text(`${LALU_CONTACT.razonSocial}  ·  RUT ${LALU_CONTACT.rut}`, 25, bankTop + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(68, 64, 60);
  doc.text(`${LALU_CONTACT.banco} — ${LALU_CONTACT.tipoCuenta}`, 25, bankTop + 20);

  // Columna derecha
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(120, 113, 108);
  doc.text("N° DE CUENTA", 114, bankTop + 7.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(28, 25, 23);
  doc.text(LALU_CONTACT.numeroCuenta, 114, bankTop + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(120, 113, 108);
  doc.text(`Comprobante: ${LALU_CONTACT.email}`, 114, bankTop + 20);

  // Cierre conversacional + 2 botones clicables
  const closeY = bankTop + bankH + 10;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(87, 83, 78); // #57534E
  const closeLines = doc.splitTextToSize(
    "Si tienes alguna duda, quieres ajustar medidas o prefieres conversar otras opciones, puedes escribirme por WhatsApp o responder por correo — todo se puede conversar.",
    contentW
  );
  doc.text(closeLines, marginX, closeY);

  const btnY = closeY + closeLines.length * 4.5 + 3.5;
  const btnH = 10;

  // Botón izquierdo: WhatsApp
  const waBtnW = 84;
  doc.setFillColor(28, 25, 23); // #1C1917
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

  // Botón derecho: Responder por correo
  const mailBtnX = 106;
  const mailBtnW = 86;
  doc.setFillColor(253, 251, 247); // #FDFBF7
  doc.setDrawColor(214, 207, 196); // #D6CFC4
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
  doc.text(`${LALU_CONTACT.email}  ·  lalulamparas.cl`, rightX, 280, {
    align: "right",
  });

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
