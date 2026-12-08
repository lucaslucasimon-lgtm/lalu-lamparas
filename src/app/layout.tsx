import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Lalú Lámparas — Cotizador & Lista de Espera",
  description:
    "Sistema de cálculo de madera, armado de lámparas, cotizador con IVA y lista de espera con cobros 50/50.",
  icons: {
    icon: "/logo-lalu.png",
    apple: "/logo-lalu.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#f6f4f0] text-stone-900 font-sans">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
