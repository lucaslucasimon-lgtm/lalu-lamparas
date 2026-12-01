import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Lalú Lámparas — Cotizador & Madera a Pedido",
  description:
    "Sistema de cálculo de madera, armado de lámparas, cotizador con IVA y gestión de clientes de madera a pedido.",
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
