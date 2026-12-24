import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";

// Resolver imports relativos sin extensión (./calculations -> ./calculations.ts) en Node
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.[a-z0-9]+$/i.test(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const candidate = resolve(dirname(fileURLToPath(context.parentURL)), `${specifier}.ts`);
      if (existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { buildQuotePDFDoc } = await import("../src/lib/export.ts");

const logoPath = resolve("public/logo-lalu.png");
const logoDataUrl = existsSync(logoPath)
  ? `data:image/png;base64,${readFileSync(logoPath).toString("base64")}`
  : null;

const config = {
  id: 1,
  valor_hora: 7013.45,
  margen_base: 0.65,
  recargo_pieza_unica: 0.15,
  recargo_madera_rescatada: 0.1,
  iva: 0.19,
  tasa_usd: 950,
};

const sampleQuote = {
  numero_cotizacion: 12,
  descripcion: "Lámpara Colgante 1,50 m en Lenga Recuperada",
  cliente_nombre: "Camila Rojas",
  cliente_correo: "camila@ejemplo.cl",
  cliente_telefono: "+56 9 8765 4321",
  cliente_ciudad: "Santiago",
  costo_materiales: 76000,
  horas: 9,
  pieza_unica: true,
  madera_rescatada: true,
  notas:
    "Incluye perfil LED cálido 3000K (1,40 m efectivos, 5 cm de madera por lado), tensores negros de acero y tapa de techo elaborada en lenga.",
};

const doc = buildQuotePDFDoc(sampleQuote, config, logoDataUrl);
const outPath =
  "C:\\Users\\lucas\\.gemini\\antigravity\\brain\\b66bcbab-4443-419d-b047-6a14dfe1d30d\\preview-cotizacion.pdf";
writeFileSync(outPath, Buffer.from(doc.output("arraybuffer")));
console.log(`pages: ${doc.getNumberOfPages()}`);
console.log(`saved: ${outPath}`);
