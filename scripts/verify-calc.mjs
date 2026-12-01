import assert from "node:assert/strict";
import { calcCotizacion, calcPiezaMadera, calcTablaStats } from "../src/lib/calculations.ts";

const config = {
  id: 1,
  valor_hora: 7013.451934,
  margen_base: 0.65,
  recargo_pieza_unica: 0.15,
  recargo_madera_rescatada: 0.1,
  iva: 0.19,
  tasa_usd: 950,
};

const quote = calcCotizacion(16000, 6, false, true, config);
assert.equal(Math.round(quote.costoTotalBase), 58081);
assert.equal(quote.precioSugerido, 121000);
assert.equal(Math.round(quote.gananciaNeta), 43561);

const tabla = calcTablaStats({
  espesor: 1,
  espesor_unidad: "pulgada",
  ancho: 6,
  ancho_unidad: "pulgada",
  largo: 6,
  largo_unidad: "pie",
  precio_neto: 12948,
});
const pieza = calcPiezaMadera(1, 10, 6, 180, tabla.costoPorCm3, 0.19);
assert.equal(pieza.volumen_cm3, 10800);
assert.equal(Math.round(pieza.costo_neto), 19753);

console.log("OK: calculations match Excel reference values");
