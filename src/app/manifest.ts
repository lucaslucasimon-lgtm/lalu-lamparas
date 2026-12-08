import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lalú Lámparas — Cotizador & Lista de Espera",
    short_name: "Lalú Lámparas",
    description:
      "Sistema interno de cálculo de madera, armado de lámparas, cotizador con IVA y lista de espera con cobros 50/50.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#141210",
    icons: [
      {
        src: "/logo-lalu.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
