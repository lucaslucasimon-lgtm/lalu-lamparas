import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcCotizacion, calcPiezaMadera, calcTablaStats, formatCLP } from "../src/lib/calculations.ts";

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
assert.equal(formatCLP(quote.precioSugerido), "$121.000");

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

// Verificar datos bancarios y WhatsApp en export.ts
const exportSrc = readFileSync(new URL("../src/lib/export.ts", import.meta.url), "utf8");
assert.ok(exportSrc.includes("Ohlalu SpA"), "Falta razón social Ohlalu SpA");
assert.ok(exportSrc.includes("77.614.558-0"), "Falta RUT Ohlalu SpA");
assert.ok(exportSrc.includes("00-038-56263-27"), "Falta cuenta Banco de Chile");
assert.ok(exportSrc.includes("56922278249"), "Falta número WhatsApp Lalú");
assert.ok(exportSrc.includes("hola@lalulamparas.com"), "Falta correo hola@lalulamparas.com");
assert.ok(!exportSrc.includes("lalulamparas@gmail.com"), "No debe quedar lalulamparas@gmail.com en export.ts");
assert.ok(!exportSrc.includes("doc.addPage"), "El PDF debe mantenerse en 1 sola página (sin doc.addPage)");
assert.ok(exportSrc.includes("mailto:${LALU_CONTACT.email}"), "Falta enlace mailto: a hola@lalulamparas.com en el PDF");

console.log("OK: calculations and bank/WhatsApp constants verified");
