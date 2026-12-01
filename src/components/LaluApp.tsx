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
} from "lucide-react";
import { useStore } from "@/lib/store";
import type { PiezaMadera } from "@/lib/types";
import { AuthGate } from "./AuthGate";
import { ConfigModal } from "./ConfigModal";
import { CotizadorView } from "./CotizadorView";
import { LamparaBuilderView } from "./LamparaBuilderView";
import { MaderaView } from "./MaderaView";
import { ComponentesView } from "./ComponentesView";
import { ClientesMaderaView } from "./ClientesMaderaView";

type TabKey = "cotizador" | "lamparas" | "madera" | "componentes" | "clientes";

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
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

  const tabCounts: Partial<Record<TabKey, number>> = {
    cotizador: cotizaciones.length,
    lamparas: lamparas.length,
    componentes: componentes.length,
    clientes: clientesMadera.length,
  };
  const [showConfig, setShowConfig] = useState(false);

  const [incomingPiezas, setIncomingPiezas] = useState<PiezaMadera[]>([]);
  const [incomingQuote, setIncomingQuote] = useState<{
    descripcion: string;
    cliente_nombre: string;
    costo_materiales: number;
    lampara_id?: string;
    notas: string;
  } | null>(null);
  const [incomingClienteMadera, setIncomingClienteMadera] = useState<{
    tipo_madera: string;
    medidas: string;
    costo_calculado: number;
  } | null>(null);

  return (
    <div className="min-h-screen bg-[#f6f4f0] text-stone-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-b from-stone-900 to-stone-950 text-stone-100 border-b border-stone-800/80 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 ring-1 ring-amber-400/30 text-amber-400 flex items-center justify-center shadow-inner">
              <LampCeiling className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base leading-tight tracking-tight">
                Lalú Lámparas
              </div>
              <div className="text-[11px] text-stone-400">
                Cotizador, Madera & Pedidos
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                isCloud
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
              title={
                isCloud
                  ? "Conectado a Supabase en la nube"
                  : "Modo local (configura .env.local para conectar Supabase)"
              }
            >
              {isCloud ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
              {isCloud ? "Nube (Supabase)" : "Modo Local"}
            </span>

            <button
              type="button"
              onClick={() => setShowConfig(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 px-3 py-1.5 text-xs font-medium text-stone-200 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Configuración</span>
            </button>

            {isCloud && user && (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 px-3 py-1.5 text-xs font-medium text-stone-300 cursor-pointer"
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
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-amber-500 text-stone-950 font-semibold shadow-sm"
                    : "text-stone-300 hover:bg-stone-800/80 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {typeof count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active
                        ? "bg-stone-950/15 text-stone-950"
                        : "bg-stone-800 text-stone-400"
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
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
