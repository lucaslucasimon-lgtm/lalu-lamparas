"use client";

import React, { useEffect, useRef, useState } from "react";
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
  RefreshCw,
} from "lucide-react";
import { useStore } from "@/lib/store";
import type { LamparaItem, PiezaMadera } from "@/lib/types";
import { AuthGate } from "./AuthGate";
import { ConfigModal } from "./ConfigModal";
import { CotizadorView } from "./CotizadorView";
import { LamparaBuilderView } from "./LamparaBuilderView";
import { MaderaView } from "./MaderaView";
import { ComponentesView } from "./ComponentesView";
import { ClientesMaderaView } from "./ClientesMaderaView";

type TabKey = "madera" | "lamparas" | "cotizador" | "componentes" | "clientes";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "madera", label: "1. Madera", icon: Trees },
  { key: "lamparas", label: "2. Armador", icon: LampCeiling },
  { key: "cotizador", label: "3. Cotizador", icon: Calculator },
  { key: "clientes", label: "4. Lista de Espera", icon: Users },
  { key: "componentes", label: "Componentes", icon: Package },
];

function AppShell() {
  const {
    loading,
    isCloud,
    syncing,
    refreshCloud,
    user,
    signOut,
    error,
    clearError,
    cotizaciones,
    componentes,
    lamparas,
    clientesMadera,
  } = useStore();

  const [activeTab, setActiveTab] = useState<TabKey>("madera");
  const [showConfig, setShowConfig] = useState(false);
  const autoSwitchedRef = useRef(false);

  // Estado compartido del Armador para no duplicar piezas ni perder el borrador al cambiar de pestaña
  const [draftItems, setDraftItems] = useState<LamparaItem[]>([]);
  const [draftPiezasMadera, setDraftPiezasMadera] = useState<PiezaMadera[]>([]);

  const [incomingQuote, setIncomingQuote] = useState<{
    descripcion: string;
    costo_materiales: number;
    lampara_id?: string;
    notas: string;
  } | null>(null);

  const pendingPaymentsCount = clientesMadera.filter(
    (c) => c.estado !== "Entregado" && c.precio_cotizado > 0 && c.abono < c.precio_cotizado
  ).length;

  const pendingWebCount = cotizaciones.filter(
    (c) => c.estado_revision === "por_revisar"
  ).length;

  const lowStockCount = componentes.filter((c) => Number(c.stock) <= 2).length;

  // Abrir directo en Cotizador la primera vez si hay cotizaciones web pendientes de revisar
  useEffect(() => {
    if (loading || autoSwitchedRef.current) return;
    autoSwitchedRef.current = true;
    if (pendingWebCount > 0) {
      const id = window.setTimeout(() => setActiveTab("cotizador"), 0);
      return () => window.clearTimeout(id);
    }
  }, [loading, pendingWebCount]);

  const tabCounts: Partial<Record<TabKey, number>> = {
    lamparas: lamparas.length,
    cotizador: pendingWebCount > 0 ? pendingWebCount : cotizaciones.length,
    componentes: lowStockCount > 0 ? lowStockCount : componentes.length,
    clientes: pendingPaymentsCount > 0 ? pendingPaymentsCount : clientesMadera.length,
  };

  const handleAddWoodToLampara = (piezas: PiezaMadera[]) => {
    const withFreshIds = piezas.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
    }));
    setDraftPiezasMadera((prev) => [...prev, ...withFreshIds]);
    setActiveTab("lamparas");
  };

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
                Taller de Iluminación & Cotizador
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCloud && (
              <button
                type="button"
                onClick={() => void refreshCloud()}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 hover:bg-stone-200/80 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition cursor-pointer disabled:opacity-60"
                title="Sincronizar ahora con Supabase"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin text-amber-600" : ""}`} />
                <span className="hidden sm:inline">{syncing ? "Sincronizando..." : "Sincronizar"}</span>
              </button>
            )}

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border ${
                isCloud
                  ? "bg-stone-50 text-emerald-700 border-stone-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
              title={
                isCloud
                  ? "Conectado a Supabase en la nube"
                  : "Modo local (no sincroniza con celular; usa lalu-lamparas.vercel.app)"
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
                      tab.key === "cotizador" && pendingWebCount > 0
                        ? "bg-amber-500 text-stone-950 font-bold"
                        : tab.key === "componentes" && lowStockCount > 0
                          ? "bg-red-100 text-red-800 font-semibold"
                          : active
                            ? "bg-amber-400/20 text-amber-200"
                            : "bg-stone-200/70 text-stone-600"
                    }`}
                    title={
                      tab.key === "componentes" && lowStockCount > 0
                        ? `${lowStockCount} componente(s) con stock bajo (≤ 2)`
                        : undefined
                    }
                  >
                    {tab.key === "cotizador" && pendingWebCount > 0
                      ? `${count} web`
                      : tab.key === "componentes" && lowStockCount > 0
                        ? `${count} bajo`
                        : count}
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

        {pendingWebCount > 0 && activeTab !== "cotizador" && (
          <div className="mb-5 rounded-xl bg-amber-50 border border-amber-300/80 px-4 py-3 text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span>
              Tienes <strong>{pendingWebCount}</strong>{" "}
              {pendingWebCount === 1
                ? "cotización nueva"
                : "cotizaciones nuevas"}{" "}
              desde <strong>lalulamparas.com</strong> por revisar.
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("cotizador")}
              className="self-start sm:self-auto px-3 py-1.5 rounded-full bg-stone-950 text-amber-300 text-xs font-semibold hover:bg-stone-800 transition cursor-pointer"
            >
              Ir al Cotizador
            </button>
          </div>
        )}

        {activeTab === "madera" && (
          <MaderaView onSendToLampara={handleAddWoodToLampara} />
        )}

        {activeTab === "lamparas" && (
          <LamparaBuilderView
            items={draftItems}
            setItems={setDraftItems}
            piezasMadera={draftPiezasMadera}
            setPiezasMadera={setDraftPiezasMadera}
            onSendToCotizador={(prefill) => {
              setIncomingQuote(prefill);
              setActiveTab("cotizador");
            }}
          />
        )}

        {activeTab === "cotizador" && (
          <CotizadorView
            key={
              incomingQuote
                ? `${incomingQuote.lampara_id ?? "tmp"}-${incomingQuote.descripcion}-${incomingQuote.costo_materiales}`
                : "cotizador-base"
            }
            incomingQuote={incomingQuote}
            onClearIncomingQuote={() => setIncomingQuote(null)}
            onOrderConfirmed={() => setActiveTab("clientes")}
          />
        )}

        {activeTab === "componentes" && <ComponentesView />}

        {activeTab === "clientes" && <ClientesMaderaView />}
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
