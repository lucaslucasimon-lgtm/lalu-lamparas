import { REFERENCIA_ASERRADERO, calcPiezaMadera } from "./calculations";
import type {
  Componente,
  CotizacionOrigen,
  DesgloseCalculoItem,
  DesgloseCalculoWeb,
  LaluConfig,
  WebQuoteRecipeConfig,
  WebRecipeComponentRule,
} from "./types";

export const DEFAULT_WEB_RECIPE: WebQuoteRecipeConfig = {
  viga_espesor_cm: 5,
  viga_ancho_cm: 10,
  margen_punta_cm: 5,
  largo_viga_default_cm: 150,
  largo_cable_default_cm: 100,
  horas_hasta_150: 10,
  horas_151_a_199: 12,
  horas_desde_200: 16,
  activar_pieza_unica: false,
  activar_madera_rescatada: true,
  componentes: [
    {
      id: "tira-led",
      nombre: "TIra led 2835 alta potencia 19W 3000K",
      modo: "por_metro_luz",
      cantidad: 1,
      fallback_precio: 8200,
      unidad: "m",
    },
    {
      id: "perfil-aluminio",
      nombre: "Perfi aluminio LED",
      modo: "perfiles_por_viga",
      cantidad: 1,
      fallback_precio: 8500,
      unidad: "un",
    },
    {
      id: "cable-electrico",
      nombre: "Cable electrico negro lamparas colgantes",
      modo: "por_metro_cable",
      cantidad: 1,
      fallback_precio: 5500,
      unidad: "m",
    },
    {
      id: "cable-tensor",
      nombre: "cable de cuerda negro 1.5mm",
      modo: "por_metro_cable",
      cantidad: 1,
      fallback_precio: 1000,
      unidad: "m",
    },
    {
      id: "fuente-60w",
      nombre: "Fuente de poder 60W",
      modo: "fijo",
      cantidad: 1,
      fallback_precio: 9500,
      unidad: "un",
    },
    {
      id: "tapa-bambu",
      nombre: "Tapa techo bambú",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 4000,
      unidad: "un",
    },
    {
      id: "bloqueo-cable",
      nombre: "Bloqueo cable negro aluminio",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 700,
      unidad: "un",
    },
    {
      id: "perno-m5",
      nombre: "Perno para tapas M5 negro",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 350,
      unidad: "un",
    },
    {
      id: "tuerca-m5",
      nombre: "Tuerca inserción M5",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 400,
      unidad: "un",
    },
    {
      id: "terminal-wago",
      nombre: "Terminal cable rapido tipo wago",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 200,
      unidad: "un",
    },
    {
      id: "juego-aceros-tensores",
      nombre: "Juego aceros negros para tensores",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 2000,
      unidad: "un",
    },
    {
      id: "soporte-placa-techo-85mm",
      nombre: "Soporte de placa techo 85mm",
      modo: "fijo",
      cantidad: 2,
      fallback_precio: 3000,
      unidad: "un",
    },
  ],
};

function toPositiveNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function toNonNegativeNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function normalizeWebRecipe(
  raw?: Partial<WebQuoteRecipeConfig> | null
): WebQuoteRecipeConfig {
  const validModes = new Set<WebRecipeComponentRule["modo"]>([
    "fijo",
    "por_metro_viga",
    "por_metro_luz",
    "por_metro_cable",
    "perfiles_por_viga",
  ]);

  const rawComponents = Array.isArray(raw?.componentes)
    ? raw.componentes
        .filter((c): c is WebRecipeComponentRule => Boolean(c && typeof c.nombre === "string" && c.nombre.trim()))
        .map((c, idx) => ({
          id: typeof c.id === "string" && c.id.trim() ? c.id.trim() : `rule-${idx + 1}`,
          nombre: c.nombre.trim(),
          modo: validModes.has(c.modo) ? c.modo : "fijo",
          cantidad: toNonNegativeNumber(c.cantidad, 1),
          fallback_precio: toNonNegativeNumber(c.fallback_precio, 0),
          unidad: typeof c.unidad === "string" && c.unidad.trim() ? c.unidad.trim() : "un",
        }))
    : DEFAULT_WEB_RECIPE.componentes.map((c) => ({ ...c }));

  return {
    viga_espesor_cm: toPositiveNumber(raw?.viga_espesor_cm, DEFAULT_WEB_RECIPE.viga_espesor_cm),
    viga_ancho_cm: toPositiveNumber(raw?.viga_ancho_cm, DEFAULT_WEB_RECIPE.viga_ancho_cm),
    margen_punta_cm: toNonNegativeNumber(raw?.margen_punta_cm, DEFAULT_WEB_RECIPE.margen_punta_cm),
    largo_viga_default_cm: toPositiveNumber(
      raw?.largo_viga_default_cm,
      DEFAULT_WEB_RECIPE.largo_viga_default_cm
    ),
    largo_cable_default_cm: toPositiveNumber(
      raw?.largo_cable_default_cm,
      DEFAULT_WEB_RECIPE.largo_cable_default_cm
    ),
    horas_hasta_150: toNonNegativeNumber(raw?.horas_hasta_150, DEFAULT_WEB_RECIPE.horas_hasta_150),
    horas_151_a_199: toNonNegativeNumber(raw?.horas_151_a_199, DEFAULT_WEB_RECIPE.horas_151_a_199),
    horas_desde_200: toNonNegativeNumber(raw?.horas_desde_200, DEFAULT_WEB_RECIPE.horas_desde_200),
    activar_pieza_unica:
      typeof raw?.activar_pieza_unica === "boolean"
        ? raw.activar_pieza_unica
        : DEFAULT_WEB_RECIPE.activar_pieza_unica,
    activar_madera_rescatada:
      typeof raw?.activar_madera_rescatada === "boolean"
        ? raw.activar_madera_rescatada
        : DEFAULT_WEB_RECIPE.activar_madera_rescatada,
    componentes: rawComponents,
  };
}

function normalizeText(value: string): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toCmFromMatch(rawValue: string, rawUnit?: string): number | null {
  const num = parseNumericToken(rawValue);
  if (num === null) return null;
  const unit = (rawUnit || "").toLowerCase();
  if (unit === "m" || unit === "mt" || unit === "mts" || unit === "metro" || unit === "metros") {
    return Math.round(num * 100);
  }
  if (unit === "cm" || unit === "cms") {
    return Math.round(num);
  }
  // Sin unidad: si es <= 6 asumimos metros (ej. "mesa de 2.4"), si es mayor asumimos cm
  return num <= 6 ? Math.round(num * 100) : Math.round(num);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface StructuredWebMetrics {
  espacio?: string | null;
  largoMesa?: number | null;
  largoViga?: number | null;
  largoCables?: number | null;
  alturaTecho?: number | null;
}

export interface ExtractedWebMetrics {
  espacio: string;
  largo_mesa_cm: number | null;
  largo_viga_cm: number | null;
  largo_cables_cm: number | null;
  altura_techo_cm: number | null;
}

export function extractWebMetrics(
  detalle: string,
  structured?: StructuredWebMetrics | null
): ExtractedWebMetrics {
  const text = detalle || "";
  const norm = normalizeText(text);

  let espacio = "";
  if (structured?.espacio && String(structured.espacio).trim()) {
    const e = normalizeText(String(structured.espacio));
    espacio = e.includes("isla") ? "Isla de cocina" : e.includes("comedor") ? "Comedor" : String(structured.espacio).trim();
  } else {
    const espacioMatch = norm.match(/espacio\s*:\s*([^\n,;]+)/);
    if (espacioMatch) {
      const val = espacioMatch[1].trim();
      espacio = val.includes("isla") ? "Isla de cocina" : val.includes("comedor") ? "Comedor" : val;
    } else if (norm.includes("isla")) {
      espacio = "Isla de cocina";
    } else if (norm.includes("comedor") || norm.includes("mesa")) {
      espacio = "Comedor";
    }
  }

  let largoMesa =
    structured?.largoMesa && Number(structured.largoMesa) > 0
      ? Math.round(Number(structured.largoMesa))
      : null;
  if (largoMesa === null) {
    const m =
      norm.match(/largo de (?:mesa|isla)\s*:\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)?/) ||
      norm.match(/(?:mesa|isla)(?:\s+de)?\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)/);
    if (m) largoMesa = toCmFromMatch(m[1], m[2]);
  }

  let largoViga =
    structured?.largoViga && Number(structured.largoViga) > 0
      ? Math.round(Number(structured.largoViga))
      : null;
  if (largoViga === null) {
    const m =
      norm.match(/viga recomendada\s*:\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)?/) ||
      norm.match(/(?:viga|lampara(?:\s+colgante)?|colgante|largo)(?:\s+de)?\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)/);
    if (m) largoViga = toCmFromMatch(m[1], m[2]);
  }

  if (largoViga === null && largoMesa !== null) {
    largoViga = clamp(Math.round((largoMesa * 0.7) / 10) * 10, 100, 300);
  }

  let largoCables =
    structured?.largoCables && Number(structured.largoCables) > 0
      ? Math.round(Number(structured.largoCables))
      : null;
  if (largoCables === null) {
    const m = norm.match(/largo de cables?\s*:\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)?/);
    if (m) largoCables = toCmFromMatch(m[1], m[2]);
  }

  let alturaTecho =
    structured?.alturaTecho && Number(structured.alturaTecho) > 0
      ? Math.round(Number(structured.alturaTecho))
      : null;
  if (alturaTecho === null) {
    const m =
      norm.match(/altura de techo\s*:\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)?/) ||
      norm.match(/techo(?:\s+de|\s+a)?\s*(\d+(?:[.,]\d+)?)\s*(cm|cms|m|mt|mts|metros?)/);
    if (m) alturaTecho = toCmFromMatch(m[1], m[2]);
  }

  // Si conocemos altura de techo pero no largo de cables, aplicamos la fórmula del sitio web
  if (largoCables === null && alturaTecho !== null) {
    const surfaceH = normalizeText(espacio).includes("isla") ? 90 : 75;
    largoCables = Math.max(40, alturaTecho - surfaceH - 80);
  }

  return {
    espacio,
    largo_mesa_cm: largoMesa,
    largo_viga_cm: largoViga,
    largo_cables_cm: largoCables,
    altura_techo_cm: alturaTecho,
  };
}

function findComponentPrice(
  rule: WebRecipeComponentRule,
  componentes: Componente[]
): { precio: number; nombre: string; unidad: string; fuente: "catalogo" | "referencia" } {
  const normalizeMatch = (v: string) =>
    normalizeText(v).replace(/(\d)\s+([a-z])/g, "$1$2");
  const target = normalizeMatch(rule.nombre);
  let matched = componentes.find((c) => normalizeMatch(c.nombre) === target);
  if (!matched && target.length >= 6) {
    matched = componentes.find((c) => {
      const cn = normalizeMatch(c.nombre);
      return cn.includes(target) || target.includes(cn);
    });
  }

  if (matched && Number.isFinite(matched.precio_unitario) && matched.precio_unitario > 0) {
    const fallbackUnit =
      rule.unidad ||
      (matched.unidad && !matched.unidad.startsWith("=") ? matched.unidad : "un");
    return {
      precio: matched.precio_unitario,
      nombre: matched.nombre,
      unidad: fallbackUnit,
      fuente: "catalogo",
    };
  }

  return {
    precio: rule.fallback_precio,
    nombre: rule.nombre,
    unidad: rule.unidad || "un",
    fuente: "referencia",
  };
}

function roundQty(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatMetersLabel(cm: number): string {
  return `${(cm / 100).toFixed(2).replace(".", ",")}m`;
}

export interface WebQuoteInput {
  nombre: string;
  perfil?: string;
  correo?: string;
  ciudad?: string;
  tipo?: string;
  detalle: string;
  canal?: "whatsapp" | "correo" | "prueba";
  medidas?: StructuredWebMetrics | null;
}

export interface WebQuoteEstimateResult {
  descripcion: string;
  cliente_nombre: string;
  cliente_correo: string;
  cliente_ciudad: string;
  cliente_perfil: string;
  costo_materiales: number;
  horas: number;
  pieza_unica: boolean;
  madera_rescatada: boolean;
  notas: string;
  origen: CotizacionOrigen;
  estado_revision: "por_revisar";
  desglose_calculo: DesgloseCalculoWeb;
}

export function estimateWebQuote(
  input: WebQuoteInput,
  config: LaluConfig,
  componentes: Componente[]
): WebQuoteEstimateResult {
  const recipe = normalizeWebRecipe(config.receta_web);
  const canal = input.canal === "correo" ? "correo" : input.canal === "prueba" ? "prueba" : "whatsapp";
  const origen: CotizacionOrigen =
    canal === "correo" ? "web_correo" : canal === "prueba" ? "web_prueba" : "web_whatsapp";

  const formatoRaw = (input.tipo || "Lámpara colgante").trim() || "Lámpara colgante";
  const formatoNorm = normalizeText(formatoRaw);
  const esColgante = !formatoNorm || formatoNorm.includes("colgante");

  const metrics = extractWebMetrics(input.detalle, input.medidas);
  const recibidoEn = new Date().toISOString();

  const detalleCompacto = (input.detalle || "").replace(/\s+/g, " ").trim();
  const resumenMedidasParts: string[] = [];
  if (metrics.espacio) resumenMedidasParts.push(metrics.espacio);
  if (metrics.largo_mesa_cm) resumenMedidasParts.push(`mesa/isla ${metrics.largo_mesa_cm} cm`);
  if (metrics.largo_viga_cm) resumenMedidasParts.push(`viga ${metrics.largo_viga_cm} cm`);
  if (metrics.largo_cables_cm) resumenMedidasParts.push(`cables ${metrics.largo_cables_cm} cm`);
  if (metrics.altura_techo_cm) resumenMedidasParts.push(`techo ${metrics.altura_techo_cm} cm`);

  const notas = resumenMedidasParts.length
    ? resumenMedidasParts.join(" · ")
    : detalleCompacto.slice(0, 220);

  if (!esColgante) {
    return {
      descripcion: formatoRaw,
      cliente_nombre: (input.nombre || "").trim(),
      cliente_correo: (input.correo || "").trim(),
      cliente_ciudad: (input.ciudad || "").trim(),
      cliente_perfil: (input.perfil || "").trim(),
      costo_materiales: 0,
      horas: 8,
      pieza_unica: recipe.activar_pieza_unica,
      madera_rescatada: recipe.activar_madera_rescatada,
      notas,
      origen,
      estado_revision: "por_revisar",
      desglose_calculo: {
        es_colgante: false,
        formato: formatoRaw,
        canal,
        espacio: metrics.espacio || undefined,
        largo_mesa_cm: metrics.largo_mesa_cm,
        largo_viga_cm: metrics.largo_viga_cm,
        largo_cables_cm: metrics.largo_cables_cm,
        altura_techo_cm: metrics.altura_techo_cm,
        madera: null,
        componentes: [],
        total_madera: 0,
        total_componentes: 0,
        horas_aplicadas: 8,
        regla_horas: "Valor base para formato no colgante (revisar manualmente)",
        advertencia: `El formato "${formatoRaw}" no usa la receta automática de colgantes. Completa los materiales y horas antes de enviar.`,
        detalle_original: input.detalle,
        recibido_en: recibidoEn,
      },
    };
  }

  const usandoMedidasDefault = metrics.largo_viga_cm === null || metrics.largo_cables_cm === null;
  const largoVigaCm = metrics.largo_viga_cm ?? recipe.largo_viga_default_cm;
  const largoLuzCm = Math.max(10, largoVigaCm - recipe.margen_punta_cm * 2);
  const largoCablesCm = metrics.largo_cables_cm ?? recipe.largo_cable_default_cm;
  const largoVigaM = largoVigaCm / 100;
  const largoLuzM = largoLuzCm / 100;
  const largoCablesM = largoCablesCm / 100;

  // Madera (viga) usando la misma tarifa de aserradero + IVA de la pestaña Madera
  const maderaCalc = calcPiezaMadera(
    1,
    recipe.viga_espesor_cm,
    recipe.viga_ancho_cm,
    largoVigaCm,
    REFERENCIA_ASERRADERO.costoPorCm3,
    config.iva
  );
  const totalMadera = Math.round(maderaCalc.costo_con_iva);

  // Componentes según receta viva
  const items: DesgloseCalculoItem[] = [];
  for (const rule of recipe.componentes) {
    let cantidad = 0;
    if (rule.modo === "fijo") {
      cantidad = rule.cantidad;
    } else if (rule.modo === "por_metro_viga") {
      cantidad = rule.cantidad * largoVigaM;
    } else if (rule.modo === "por_metro_luz") {
      cantidad = rule.cantidad * largoLuzM;
    } else if (rule.modo === "por_metro_cable") {
      cantidad = rule.cantidad * largoCablesM;
    } else if (rule.modo === "perfiles_por_viga") {
      cantidad = Math.max(1, Math.ceil(largoLuzM / 2)) * rule.cantidad;
    }
    const qtyRounded = roundQty(cantidad);
    if (qtyRounded <= 0) continue;

    const resolved = findComponentPrice(rule, componentes);
    const subtotal = Math.round(resolved.precio * qtyRounded);
    items.push({
      nombre: resolved.nombre,
      cantidad: qtyRounded,
      unidad: resolved.unidad,
      precio_unitario: resolved.precio,
      subtotal,
      fuente_precio: resolved.fuente,
    });
  }

  const totalComponentes = items.reduce((acc, item) => acc + item.subtotal, 0);
  const costoMateriales = totalMadera + totalComponentes;

  let horas = recipe.horas_hasta_150;
  let reglaHoras = `Viga ≤ 150 cm → ${recipe.horas_hasta_150} h`;
  if (largoVigaCm >= 200) {
    horas = recipe.horas_desde_200;
    reglaHoras = `Viga ≥ 200 cm → ${recipe.horas_desde_200} h`;
  } else if (largoVigaCm > 150) {
    horas = recipe.horas_151_a_199;
    reglaHoras = `Viga 151–199 cm → ${recipe.horas_151_a_199} h`;
  }

  const faltantes: string[] = [];
  if (metrics.largo_viga_cm === null) faltantes.push(`viga (${recipe.largo_viga_default_cm} cm)`);
  if (metrics.largo_cables_cm === null) faltantes.push(`cables (${recipe.largo_cable_default_cm} cm)`);
  const advertencia = faltantes.length
    ? `El mensaje no especificó ${faltantes.join(" ni ")}. Se usaron medidas por defecto; revísalas antes de enviar.`
    : undefined;

  const descripcion = `Lámpara Colgante ${formatMetersLabel(largoVigaCm)}${
    metrics.espacio ? ` · ${metrics.espacio}` : ""
  }`;

  return {
    descripcion,
    cliente_nombre: (input.nombre || "").trim(),
    cliente_correo: (input.correo || "").trim(),
    cliente_ciudad: (input.ciudad || "").trim(),
    cliente_perfil: (input.perfil || "").trim(),
    costo_materiales: costoMateriales,
    horas,
    pieza_unica: recipe.activar_pieza_unica,
    madera_rescatada: recipe.activar_madera_rescatada,
    notas,
    origen,
    estado_revision: "por_revisar",
    desglose_calculo: {
      es_colgante: true,
      formato: formatoRaw,
      canal,
      espacio: metrics.espacio || undefined,
      largo_mesa_cm: metrics.largo_mesa_cm,
      largo_viga_cm: largoVigaCm,
      largo_luz_cm: largoLuzCm,
      largo_cables_cm: largoCablesCm,
      altura_techo_cm: metrics.altura_techo_cm,
      usando_medidas_default: usandoMedidasDefault,
      madera: {
        espesor_cm: recipe.viga_espesor_cm,
        ancho_cm: recipe.viga_ancho_cm,
        largo_cm: largoVigaCm,
        volumen_cm3: Math.round(maderaCalc.volumen_cm3),
        costo_neto: Math.round(maderaCalc.costo_neto),
        costo_con_iva: totalMadera,
      },
      componentes: items,
      total_madera: totalMadera,
      total_componentes: totalComponentes,
      horas_aplicadas: horas,
      regla_horas: reglaHoras,
      advertencia,
      detalle_original: input.detalle,
      recibido_en: recibidoEn,
    },
  };
}

export function buildWordPressIntegrationSnippet(
  endpointUrl: string,
  tokenPlaceholder = "TU_TOKEN_SECRETO"
): string {
  const safeEndpoint = (endpointUrl || "https://lalu-lamparas.vercel.app/api/cotizaciones/web").replace(/"/g, "");
  const safeToken = (tokenPlaceholder || "TU_TOKEN_SECRETO").replace(/"/g, "");

  return `<script data-no-optimize="1" data-cfasync="false">
(function () {
  var ENDPOINT = "${safeEndpoint}";
  var TOKEN = "${safeToken}";
  var lastCalcMetrics = null;
  var lastSentKey = "";
  var lastSentAt = 0;

  function saveCalcMetrics(ev) {
    if (ev && ev.detail && typeof ev.detail === "object") {
      lastCalcMetrics = ev.detail;
    }
  }
  window.addEventListener("lengaCalculatorSubmit", saveCalcMetrics);
  document.addEventListener("lengaCalculatorSubmit", saveCalcMetrics);

  function readForm(form) {
    var val = function (name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? String(el.value || "").trim() : "";
    };
    return {
      nombre: val("nombre"),
      perfil: val("perfil"),
      correo: val("correo"),
      ciudad: val("ciudad"),
      tipo: val("tipo"),
      detalle: val("detalle"),
      sitio_web: val("sitio_web"),
    };
  }

  function sendQuote(form, canal) {
    if (!form) return;
    var data = readForm(form);
    if (data.sitio_web) return; // Honeypot anti-spam
    if (data.nombre.length < 2 || data.detalle.length < 4) return;

    var key = data.correo + "|" + data.detalle.slice(0, 80);
    var now = Date.now();
    if (key === lastSentKey && now - lastSentAt < 10000) return;
    lastSentKey = key;
    lastSentAt = now;

    var payload = {
      nombre: data.nombre,
      perfil: data.perfil,
      correo: data.correo,
      ciudad: data.ciudad,
      tipo: data.tipo,
      detalle: data.detalle,
      sitio_web: data.sitio_web,
      canal: canal,
      medidas: lastCalcMetrics,
    };

    var headers = { "Content-Type": "application/json" };
    if (TOKEN && TOKEN !== "TU_TOKEN_SECRETO") {
      headers["x-lalu-token"] = TOKEN;
    }

    try {
      fetch(ENDPOINT, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(payload),
        keepalive: true,
        mode: "cors",
      }).catch(function () {});
    } catch (_err) {}
  }

  function attach() {
    var form = document.querySelector("form[data-v2-bespoke-form]");
    if (!form || form.dataset.laluSyncAttached === "1") return;
    form.dataset.laluSyncAttached = "1";

    // No usamos preventDefault(): WhatsApp y el correo original siguen funcionando igual
    form.addEventListener("submit", function () {
      sendQuote(form, "whatsapp");
    });

    var emailBtn = form.querySelector("[data-v2-email-fallback]");
    if (emailBtn) {
      emailBtn.addEventListener("click", function () {
        sendQuote(form, "correo");
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attach);
  } else {
    attach();
  }
})();
</script>`;
}

export function buildWordPressPhpProxySnippet(
  endpointUrl: string,
  tokenPlaceholder = "TU_TOKEN_SECRETO"
): string {
  const safeEndpoint = (endpointUrl || "https://lalu-lamparas.vercel.app/api/cotizaciones/web").replace(/'/g, "");
  const safeToken = (tokenPlaceholder || "TU_TOKEN_SECRETO").replace(/'/g, "");

  return `/**
 * Proxy seguro Lalú Lámparas (WPCode → Fragmento de PHP, ejecutar en todas partes)
 * Nota: WPCode NO requiere etiqueta <?php al inicio.
 * Mantiene LALU_WEB_WEBHOOK_TOKEN oculto en el servidor WordPress.
 */
add_action('rest_api_init', function () {
  register_rest_route('lalu/v1', '/quote', [
    'methods'             => 'POST',
    'permission_callback' => '__return_true',
    'callback'            => function (WP_REST_Request $req) {
      $body = $req->get_json_params();
      if (!is_array($body)) {
        return new WP_REST_Response(['ok' => false, 'error' => 'JSON inválido'], 400);
      }
      if (!empty($body['sitio_web'])) {
        return new WP_REST_Response(['ok' => true, 'ignored' => true], 200);
      }
      $res = wp_remote_post('${safeEndpoint}', [
        'timeout' => 10,
        'headers' => [
          'Content-Type' => 'application/json',
          'x-lalu-token' => '${safeToken}',
        ],
        'body' => wp_json_encode($body),
      ]);
      if (is_wp_error($res)) {
        return new WP_REST_Response(['ok' => false], 502);
      }
      return new WP_REST_Response(
        json_decode(wp_remote_retrieve_body($res), true) ?: ['ok' => true],
        wp_remote_retrieve_response_code($res) ?: 200
      );
    },
  ]);
});`;
}

export function buildWordPressProxyJsSnippet(): string {
  return `<script data-no-optimize="1" data-cfasync="false">
(function () {
  var ENDPOINT = "/wp-json/lalu/v1/quote";
  var lastCalcMetrics = null;
  var lastSentKey = "";
  var lastSentAt = 0;

  function saveCalcMetrics(ev) {
    if (ev && ev.detail && typeof ev.detail === "object") lastCalcMetrics = ev.detail;
  }
  window.addEventListener("lengaCalculatorSubmit", saveCalcMetrics);
  document.addEventListener("lengaCalculatorSubmit", saveCalcMetrics);

  function readForm(form) {
    var val = function (name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? String(el.value || "").trim() : "";
    };
    return {
      nombre: val("nombre"),
      perfil: val("perfil"),
      correo: val("correo"),
      ciudad: val("ciudad"),
      tipo: val("tipo"),
      detalle: val("detalle"),
      sitio_web: val("sitio_web"),
    };
  }

  function sendQuote(form, canal) {
    if (!form) return;
    var data = readForm(form);
    if (data.sitio_web || data.nombre.length < 2 || data.detalle.length < 4) return;
    var key = data.correo + "|" + data.detalle.slice(0, 80);
    var now = Date.now();
    if (key === lastSentKey && now - lastSentAt < 10000) return;
    lastSentKey = key;
    lastSentAt = now;
    try {
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({}, data, { canal: canal, medidas: lastCalcMetrics })),
        keepalive: true,
      }).catch(function () {});
    } catch (_err) {}
  }

  function attach() {
    var form = document.querySelector("form[data-v2-bespoke-form]");
    if (!form || form.dataset.laluSyncAttached === "1") return;
    form.dataset.laluSyncAttached = "1";
    form.addEventListener("submit", function () { sendQuote(form, "whatsapp"); });
    var emailBtn = form.querySelector("[data-v2-email-fallback]");
    if (emailBtn) emailBtn.addEventListener("click", function () { sendQuote(form, "correo"); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attach);
  } else {
    attach();
  }
})();
</script>`;
}
