"use client";

import React, { useState } from "react";
import {
  Calculator,
  LampCeiling,
  Trees,
  Package,
  Users,
  Settings,
  LogOut,
  Cloud,
  HardDrive,
  MessageCircle,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { getWhatsAppChatUrl } from "@/lib/export";
import type { PiezaMadera } from "@/lib/types";
import { AuthGate } from "./AuthGate";
import { ConfigModal } from "./ConfigModal";
import { CotizadorView } from "./CotizadorView";
import { LamparaBuilderView } from "./LamparaBuilderView";
import { MaderaView } from "./MaderaView";
import { ComponentesView } from "./ComponentesView";
import { ClientesMaderaView } from "./ClientesMaderaView";

type TabKey = "cotizador" | "lamparas" | "madera" | "componentes" | "clientes";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "cotizador", label: "Cotizador", icon: Calculator },
  { key: "lamparas", label: "Armador Lámparas", icon: LampCeiling },
  { key: "madera", label: "Madera", icon: Trees },
  { key: "componentes", label: "Componentes", icon: Package },
  { key: "clientes", label: "Clientes Madera", icon: Users },
];

function AppShell() {
  const {
    isCloud,
    user,
    signOut,
    error,
    clearError,
    cotizaciones,
    componentes,
    lamparas,
    clientesMadera,
  } = useStore();
  const [activeTab, setActiveTab] = useState<TabKey>("cotizador");
  const [showConfig, setShowConfig] = useState(false);

  const tabCounts: Partial<Record<TabKey, number>> = {
    cotizador: cotizaciones.length,
    lamparas: lamparas.length,
    componentes: componentes.length,
    clientes: clientesMadera.length,
  };

  const [incomingPiezas, setIncomingPiezas] = useState<PiezaMadera[]>([]);
  const [incomingQuote, setIncomingQuote] = useState<{
    descripcion: string;
    cliente_nombre: string;
    costo_materiales: number;
    horas?: number;
    pieza_unica?: boolean;
    madera_rescatada?: boolean;
    lampara_id?: string;
    notas: string;
  } | null>(null);
  const [incomingClienteMadera, setIncomingClienteMadera] = useState<{
    tipo_madera: string;
    medidas: string;
    costo_calculado: number;
  } | null>(null);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex flex-col">
      {/* Header Editorial Light Luxury */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-stone-200/80 shadow-[0_1px_3px_rgba(20,18,16,0.04)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-lalu.png"
              alt="Logo Lalú Lámparas"
              className="w-11 h-11 object-contain"
            />
            <div>
              <div className="font-bold text-base leading-tight tracking-tight text-stone-950">
                Lalú Lámparas
              </div>
              <div className="text-[11px] text-stone-500">
                Taller de Iluminación & Madera a Pedido
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={getWhatsAppChatUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
              title="Iniciar conversación en WhatsApp (+56 9 2227 8249)"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden md:inline">WhatsApp</span>
            </a>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border ${
                isCloud
                  ? "bg-stone-50 text-emerald-700 border-stone-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
              title={
                isCloud
                  ? "Conectado a Supabase en la nube"
                  : "Modo local (configura .env.local para conectar Supabase)"
              }
            >
              {isCloud ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
              {isCloud ? "Nube" : "Local"}
            </span>

            <button
              type="button"
              onClick={() => setShowConfig(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 hover:bg-stone-200/80 px-3 py-1.5 text-xs font-medium text-stone-700 transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Configuración</span>
            </button>

            {isCloud && user && (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center justify-center rounded-full bg-stone-100 hover:bg-stone-200/80 p-2 text-stone-600 transition cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1.5 overflow-x-auto pb-2.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            const count = tabCounts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-stone-950 text-amber-300 font-semibold shadow-sm"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-950"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {typeof count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active
                        ? "bg-amber-400/20 text-amber-200"
                        : "bg-stone-200/70 text-stone-600"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        {error && (
          <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
            <span>Error de sincronización: {error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {activeTab === "cotizador" && (
          <CotizadorView
            incomingQuote={incomingQuote}
            onClearIncomingQuote={() => setIncomingQuote(null)}
          />
        )}

        {activeTab === "lamparas" && (
          <LamparaBuilderView
            incomingPiezas={incomingPiezas}
            onClearIncomingPiezas={() => setIncomingPiezas([])}
            onSendToCotizador={(prefill) => {
              setIncomingQuote(prefill);
              setActiveTab("cotizador");
            }}
          />
        )}

        {activeTab === "madera" && (
          <MaderaView
            onSendToLampara={(piezas) => {
              setIncomingPiezas(piezas);
              setActiveTab("lamparas");
            }}
            onCreateClienteMadera={(prefill) => {
              setIncomingClienteMadera(prefill);
              setActiveTab("clientes");
            }}
          />
        )}

        {activeTab === "componentes" && <ComponentesView />}

        {activeTab === "clientes" && (
          <ClientesMaderaView
            incomingPrefill={incomingClienteMadera}
            onClearIncomingPrefill={() => setIncomingClienteMadera(null)}
          />
        )}
      </main>

      {showConfig && <ConfigModal onClose={() => setShowConfig(false)} />}
    </div>
  );
}

export function LaluApp() {
  return (
    <AuthGate>
      <AppShell />
    </AuthGate>
  );
}
