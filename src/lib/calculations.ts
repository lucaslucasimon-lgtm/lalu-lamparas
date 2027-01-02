import type { LaluConfig, MaderaTabla, UnidadMedida } from "./types";

export function toCm(value: number, unit: UnidadMedida): number {
  const v = Number.isFinite(value) ? value : 0;
  switch (unit) {
    case "pulgada":
      return v * 2.54;
    case "pie":
      return v * 30.48;
    case "m":
      return v * 100;
    case "cm":
    default:
      return v;
  }
}

export function calcTablaStats(tabla: Pick<MaderaTabla, "espesor" | "espesor_unidad" | "ancho" | "ancho_unidad" | "largo" | "largo_unidad" | "precio_neto">) {
  const espesorCm = toCm(tabla.espesor, tabla.espesor_unidad);
  const anchoCm = toCm(tabla.ancho, tabla.ancho_unidad);
  const largoCm = toCm(tabla.largo, tabla.largo_unidad);
  const volumenTotalCm3 = espesorCm * anchoCm * largoCm;
  const costoPorCm3 = volumenTotalCm3 > 0 ? tabla.precio_neto / volumenTotalCm3 : 0;
  return {
    espesorCm,
    anchoCm,
    largoCm,
    volumenTotalCm3,
    costoPorCm3,
  };
}

// Referencia fija de aserradero tomada del Excel (1" x 6" x 6' a $12.948 neto)
export const REFERENCIA_ASERRADERO = calcTablaStats({
  espesor: 1,
  espesor_unidad: "pulgada",
  ancho: 6,
  ancho_unidad: "pulgada",
  largo: 6,
  largo_unidad: "pie",
  precio_neto: 12948,
});

export function calcPiezaMadera(
  cantidad: number,
  espesorCm: number,
  anchoCm: number,
  largoCm: number,
  costoPorCm3: number,
  ivaRate = 0.19
) {
  const volumen_cm3 = Math.max(0, cantidad) * Math.max(0, espesorCm) * Math.max(0, anchoCm) * Math.max(0, largoCm);
  const costo_neto = volumen_cm3 * costoPorCm3;
  const costo_con_iva = costo_neto * (1 + ivaRate);
  return { volumen_cm3, costo_neto, costo_con_iva };
}

export interface CotizacionCalculo {
  costoManoObra: number;
  costoTotalBase: number;
  factorMargen: number;
  precioSinIva: number;
  gananciaNeta: number;
  precioConIva: number;
  precioSugerido: number;
  precioUsd: number;
}

export function calcCotizacion(
  costoMateriales: number,
  horas: number,
  piezaUnica: boolean,
  maderaRescatada: boolean,
  config: LaluConfig
): CotizacionCalculo {
  const mat = Math.max(0, costoMateriales || 0);
  const hrs = Math.max(0, horas || 0);
  const costoManoObra = hrs * config.valor_hora;
  const costoTotalBase = mat + costoManoObra;
  const factorMargen =
    1 +
    config.margen_base +
    (piezaUnica ? config.recargo_pieza_unica : 0) +
    (maderaRescatada ? config.recargo_madera_rescatada : 0);

  const precioSinIva = costoTotalBase * factorMargen;
  const gananciaNeta = precioSinIva - costoTotalBase;
  const precioConIva = precioSinIva * (1 + config.iva);
  const precioSugerido = Math.round(precioConIva / 1000) * 1000;
  const precioUsd = config.tasa_usd > 0 ? precioSugerido / config.tasa_usd : 0;

  return {
    costoManoObra,
    costoTotalBase,
    factorMargen,
    precioSinIva,
    gananciaNeta,
    precioConIva,
    precioSugerido,
    precioUsd,
  };
}

export function formatCLP(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}
