"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Save,
  Database,
  KeyRound,
  Plus,
  Trash2,
  Copy,
  Check,
  Globe,
  SlidersHorizontal,
  Send,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { calcCotizacion, formatCLP } from "@/lib/calculations";
import { copyTextSafely } from "@/lib/export";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  DEFAULT_WEB_RECIPE,
  buildWordPressIntegrationSnippet,
  buildWordPressPhpProxySnippet,
  buildWordPressProxyJsSnippet,
  estimateWebQuote,
  normalizeWebRecipe,
} from "@/lib/web-quote-estimator";
import type {
  WebQuoteRecipeConfig,
  WebRecipeComponentModo,
  WebRecipeComponentRule,
} from "@/lib/types";
import { UiverseSwitch } from "./ui/UiverseControls";

type ModalTab = "general" | "receta" | "wordpress";

interface WebhookStatus {
  loading: boolean;
  configured: boolean;
  hasSupabaseUrl: boolean;
  hasServiceRole: boolean;
  hasWebhookToken: boolean;
  error?: string;
}

const SUPABASE_MIGRATION_SQL = `alter table public.lalu_config
  add column if not exists receta_web jsonb;

alter table public.cotizaciones
  add column if not exists origen text not null default 'manual',
  add column if not exists estado_revision text not null default 'lista',
  add column if not exists cliente_perfil text not null default '',
  add column if not exists desglose_calculo jsonb,
  add column if not exists estado_comercial text not null default 'pendiente',
  add column if not exists enviada_en timestamptz,
  add column if not exists cantidad integer not null default 1,
  add column if not exists descuento_pct numeric not null default 0,
  add column if not exists extra_wifi boolean not null default false,
  add column if not exists extra_cct boolean not null default false,
  add column if not exists costo_envio_embalaje numeric not null default 0;

alter table public.clientes_madera
  add column if not exists correo text not null default '',
  add column if not exists ciudad text not null default '',
  add column if not exists cotizacion_id uuid references public.cotizaciones(id) on delete set null,
  add column if not exists fecha_entrega_estimada date,
  add column if not exists starken_codigo text not null default '',
  add column if not exists stock_descontado boolean not null default false;

grant usage on schema public to authenticated, service_role;
grant all on table
  public.lalu_config,
  public.componentes,
  public.madera_tablas,
  public.lamparas,
  public.cotizaciones,
  public.clientes_madera
to authenticated, service_role;`;

const MODE_LABELS: Record<WebRecipeComponentModo, string> = {
  fijo: "Fijo (por lámpara)",
  por_metro_viga: "× metros de viga",
  por_metro_luz: "× metros de luz (viga − puntas)",
  por_metro_cable: "× metros de cable",
  perfiles_por_viga: "Perfil LED (1 c/2 m luz)",
};

export function ConfigModal({ onClose }: { onClose: () => void }) {
  const {
    config,
    updateConfig,
    importExcelSeed,
    componentes,
    cotizaciones,
    addCotizacion,
    refreshCloud,
    isCloud,
  } = useStore();

  const [tab, setTab] = useState<ModalTab>("general");

  // Tab General
  const [valorHora, setValorHora] = useState(String(config.valor_hora));
  const [margenBase, setMargenBase] = useState(String(Math.round(config.margen_base * 100)));
  const [recargoPiezaUnica, setRecargoPiezaUnica] = useState(
    String(Math.round(config.recargo_pieza_unica * 100))
  );
  const [recargoMadera, setRecargoMadera] = useState(
    String(Math.round(config.recargo_madera_rescatada * 100))
  );
  const [iva, setIva] = useState(String(Math.round(config.iva * 100)));
  const [tasaUsd, setTasaUsd] = useState(String(config.tasa_usd));
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [updatingPw, setUpdatingPw] = useState(false);

  // Tab Receta Web Colgantes
  const [recipe, setRecipe] = useState<WebQuoteRecipeConfig>(() =>
    normalizeWebRecipe(config.receta_web)
  );
  const [selectedNewCompId, setSelectedNewCompId] = useState("");

  // Tab WordPress
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus>({
    loading: true,
    configured: false,
    hasSupabaseUrl: false,
    hasServiceRole: false,
    hasWebhookToken: false,
  });
  const [tokenInput, setTokenInput] = useState("");
  const [snippetMode, setSnippetMode] = useState<"js" | "php_proxy">("js");
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedPhpSnippet, setCopiedPhpSnippet] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [testingQuote, setTestingQuote] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const endpointUrl = useMemo(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      return `${window.location.origin}/api/cotizaciones/web`;
    }
    return "https://lalu-lamparas.vercel.app/api/cotizaciones/web";
  }, []);

  const wpSnippet = useMemo(
    () =>
      buildWordPressIntegrationSnippet(
        endpointUrl,
        tokenInput.trim() || "TU_TOKEN_SECRETO"
      ),
    [endpointUrl, tokenInput]
  );

  const wpPhpProxySnippet = useMemo(
    () =>
      buildWordPressPhpProxySnippet(
        endpointUrl,
        tokenInput.trim() || "TU_TOKEN_SECRETO"
      ),
    [endpointUrl, tokenInput]
  );

  const wpProxyJsSnippet = useMemo(() => buildWordPressProxyJsSnippet(), []);

  useEffect(() => {
    if (tab !== "wordpress") return;
    let active = true;
    fetch("/api/cotizaciones/web")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setWebhookStatus({
          loading: false,
          configured: Boolean(data.configured),
          hasSupabaseUrl: Boolean(data.hasSupabaseUrl),
          hasServiceRole: Boolean(data.hasServiceRole),
          hasWebhookToken: Boolean(data.hasWebhookToken),
        });
      })
      .catch(() => {
        if (!active) return;
        setWebhookStatus({
          loading: false,
          configured: false,
          hasSupabaseUrl: false,
          hasServiceRole: false,
          hasWebhookToken: false,
          error: "No se pudo consultar el estado del endpoint en este entorno.",
        });
      });
    return () => {
      active = false;
    };
  }, [tab]);

  const draftConfig = useMemo(
    () => ({
      ...config,
      valor_hora: Number(valorHora) || 0,
      margen_base: (Number(margenBase) || 0) / 100,
      recargo_pieza_unica: (Number(recargoPiezaUnica) || 0) / 100,
      recargo_madera_rescatada: (Number(recargoMadera) || 0) / 100,
      iva: (Number(iva) || 0) / 100,
      tasa_usd: Number(tasaUsd) || 950,
      receta_web: recipe,
    }),
    [config, valorHora, margenBase, recargoPiezaUnica, recargoMadera, iva, tasaUsd, recipe]
  );

  const preview150 = useMemo(() => {
    const est = estimateWebQuote(
      {
        nombre: "Vista previa",
        tipo: "Lámpara colgante",
        detalle:
          "Espacio: Comedor\nLargo de mesa: 220 cm\nViga recomendada: 150 cm\nLargo de cables: 105 cm\nAltura de techo: 260 cm",
        canal: "prueba",
      },
      draftConfig,
      componentes
    );
    const calc = calcCotizacion(
      est.costo_materiales,
      est.horas,
      est.pieza_unica,
      est.madera_rescatada,
      draftConfig
    );
    return { est, calc };
  }, [draftConfig, componentes]);

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      setPwMsg("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setUpdatingPw(true);
    setPwMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) setPwMsg(error.message);
      else {
        setNewPassword("");
        setPwMsg("Contraseña actualizada correctamente.");
      }
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      await updateConfig({
        valor_hora: Number(valorHora) || 0,
        margen_base: (Number(margenBase) || 0) / 100,
        recargo_pieza_unica: (Number(recargoPiezaUnica) || 0) / 100,
        recargo_madera_rescatada: (Number(recargoMadera) || 0) / 100,
        iva: (Number(iva) || 0) / 100,
        tasa_usd: Number(tasaUsd) || 950,
        receta_web: recipe,
      });
      if (tab === "general") {
        onClose();
      } else {
        setSaveMsg("Receta y configuración guardadas.");
        setTimeout(() => setSaveMsg(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await importExcelSeed();
      onClose();
    } finally {
      setSeeding(false);
    }
  };

  const updateRecipeRule = (id: string, patch: Partial<WebRecipeComponentRule>) => {
    setRecipe((prev) => ({
      ...prev,
      componentes: prev.componentes.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const removeRecipeRule = (id: string) => {
    setRecipe((prev) => ({
      ...prev,
      componentes: prev.componentes.filter((c) => c.id !== id),
    }));
  };

  const addRecipeRuleFromCatalog = () => {
    const comp = componentes.find((c) => c.id === selectedNewCompId);
    if (!comp) return;
    setRecipe((prev) => ({
      ...prev,
      componentes: [
        ...prev.componentes,
        {
          id: `${comp.id}-${Date.now()}`,
          nombre: comp.nombre,
          modo: "fijo",
          cantidad: 1,
          fallback_precio: comp.precio_unitario || 0,
          unidad:
            comp.unidad && !comp.unidad.startsWith("=") ? comp.unidad : "un",
        },
      ],
    }));
    setSelectedNewCompId("");
  };

  const handleSendTestQuote = async () => {
    setTestingQuote(true);
    setTestResult(null);
    const samplePayload = {
      nombre: "Cliente Prueba Web",
      perfil: "Hogar particular",
      correo: "prueba@lalulamparas.com",
      ciudad: "Punta Arenas",
      tipo: "Lámpara colgante",
      detalle: [
        "Espacio: Comedor",
        "Largo de mesa: 220 cm",
        "Viga recomendada: 150 cm",
        "Largo de cables: 105 cm",
        "Altura de techo: 260 cm",
        "Altura sobre cubierta: 80 cm (rango sugerido 75 a 85 cm)",
      ].join("\n"),
      canal: "prueba" as const,
      medidas: {
        espacio: "Comedor",
        largoMesa: 220,
        largoViga: 150,
        largoCables: 105,
        alturaTecho: 260,
      },
    };

    try {
      if (isCloud && webhookStatus.configured) {
        const supabase = getSupabaseBrowserClient();
        const session = supabase
          ? (await supabase.auth.getSession()).data.session
          : null;
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
        if (tokenInput.trim()) {
          headers["x-lalu-token"] = tokenInput.trim();
        }
        const res = await fetch("/api/cotizaciones/web", {
          method: "POST",
          headers,
          body: JSON.stringify(samplePayload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          numero_cotizacion?: number;
          precio_sugerido?: number;
          migrationPending?: boolean;
        };
        if (!res.ok || !data.ok) {
          setTestResult({
            ok: false,
            message: data.error || `Error HTTP ${res.status} al enviar la prueba.`,
          });
          return;
        }
        await refreshCloud();
        setTestResult({
          ok: true,
          message: `Cotización de prueba N° ${data.numero_cotizacion ?? "—"} creada por ${formatCLP(data.precio_sugerido || 0)}.${
            data.migrationPending
              ? " Nota: ejecuta el SQL de migración abajo para activar la insignia Web · Por revisar y el desglose."
              : " Ya la ves en 3. Cotizador."
          }`,
        });
      } else {
        const est = estimateWebQuote(samplePayload, draftConfig, componentes);
        await addCotizacion(est);
        const calc = calcCotizacion(
          est.costo_materiales,
          est.horas,
          est.pieza_unica,
          est.madera_rescatada,
          draftConfig
        );
        setTestResult({
          ok: true,
          message: `Cotización de prueba guardada localmente en 3. Cotizador (${formatCLP(calc.precioSugerido)}). En Vercel usa el endpoint real al configurar SUPABASE_SERVICE_ROLE_KEY.`,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: "No se pudo completar la prueba. Revisa tu conexión.",
      });
    } finally {
      setTestingQuote(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50 shrink-0">
          <div>
            <h2 className="text-base font-bold text-stone-900">Configuración</h2>
            <p className="text-xs text-stone-500">
              Parámetros de taller, receta web y conexión con lalulamparas.com
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="px-6 pt-3 pb-0 border-b border-stone-200 bg-white flex gap-1.5 overflow-x-auto shrink-0">
          {[
            { id: "general" as const, label: "General", icon: SlidersHorizontal },
            { id: "receta" as const, label: "Receta Web Colgantes", icon: Sparkles },
            {
              id: "wordpress" as const,
              label: "Conexión WordPress",
              icon: Globe,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "wordpress") {
                    setWebhookStatus((prev) => ({
                      ...prev,
                      loading: true,
                      error: undefined,
                    }));
                  }
                  setTab(item.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "border-stone-900 text-stone-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {tab === "general" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Valor Hora Mano de Obra (CLP)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={valorHora}
                      onChange={(e) => setValorHora(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Margen de Ganancia Base (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={margenBase}
                      onChange={(e) => setMargenBase(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Recargo Pieza Única (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={recargoPiezaUnica}
                      onChange={(e) => setRecargoPiezaUnica(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Recargo Madera Rescatada (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={recargoMadera}
                      onChange={(e) => setRecargoMadera(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      IVA / Boleta (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={iva}
                      onChange={(e) => setIva(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Tasa USD Referencia (CLP)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={tasaUsd}
                      onChange={(e) => setTasaUsd(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                    />
                  </div>
                </div>

                {componentes.length === 0 && cotizaciones.length === 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                    <div className="text-xs text-amber-900">
                      Tu base de datos está vacía. Puedes importar los 39 componentes y 36 cotizaciones del Excel.
                    </div>
                    <button
                      type="button"
                      onClick={handleSeed}
                      disabled={seeding}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Database className="w-3.5 h-3.5" />
                      {seeding ? "Importando..." : "Importar Excel"}
                    </button>
                  </div>
                )}

                {isCloud && (
                  <div className="pt-3 border-t border-stone-200 space-y-2">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      Cambiar Contraseña de Acceso
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        minLength={6}
                        placeholder="Nueva contraseña (mín. 6 caracteres)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-900"
                      />
                      <button
                        type="button"
                        onClick={() => void handleChangePassword()}
                        disabled={updatingPw || !newPassword}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-white text-xs font-medium cursor-pointer disabled:opacity-40"
                      >
                        {updatingPw ? "Guardando..." : "Actualizar"}
                      </button>
                    </div>
                    {pwMsg && <p className="text-xs text-stone-600">{pwMsg}</p>}
                  </div>
                )}
              </>
            )}

            {tab === "receta" && (
              <div className="space-y-4">
                <p className="text-xs text-stone-600">
                  Esta receta estima automáticamente las{" "}
                  <strong>lámparas colgantes</strong> que llegan desde{" "}
                  <code>lalulamparas.com/trabajos-a-pedido/</code> usando los precios vivos
                  de tu catálogo de Componentes y tu tarifa de aserradero.
                </p>

                {/* Madera y defaults */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Ancho viga (cm)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={recipe.viga_ancho_cm}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          viga_ancho_cm: Math.max(1, Number(e.target.value) || 10),
                        }))
                      }
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Espesor viga (cm)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={recipe.viga_espesor_cm}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          viga_espesor_cm: Math.max(1, Number(e.target.value) || 5),
                        }))
                      }
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Margen punta (cm c/lado)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={recipe.margen_punta_cm}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          margen_punta_cm: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Viga default (cm)
                    </label>
                    <input
                      type="number"
                      step="10"
                      min="50"
                      value={recipe.largo_viga_default_cm}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          largo_viga_default_cm: Math.max(50, Number(e.target.value) || 150),
                        }))
                      }
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Cable default (cm)
                    </label>
                    <input
                      type="number"
                      step="5"
                      min="40"
                      value={recipe.largo_cable_default_cm}
                      onChange={(e) =>
                        setRecipe((prev) => ({
                          ...prev,
                          largo_cable_default_cm: Math.max(40, Number(e.target.value) || 100),
                        }))
                      }
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                </div>

                {/* Horas por largo */}
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-stone-800">
                    Horas de fabricación según largo de viga
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-stone-600 mb-1">
                        Hasta 150 cm (h)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={recipe.horas_hasta_150}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            horas_hasta_150: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-600 mb-1">
                        151 a 199 cm (h)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={recipe.horas_151_a_199}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            horas_151_a_199: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-600 mb-1">
                        200 cm o más (h)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={recipe.horas_desde_200}
                        onChange={(e) =>
                          setRecipe((prev) => ({
                            ...prev,
                            horas_desde_200: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Recargos por defecto */}
                <div className="flex flex-wrap gap-5">
                  <UiverseSwitch
                    checked={recipe.activar_madera_rescatada}
                    onChange={(v) =>
                      setRecipe((prev) => ({ ...prev, activar_madera_rescatada: v }))
                    }
                    label="Madera rescatada por defecto"
                    badge={`+${recargoMadera || 0}%`}
                  />
                  <UiverseSwitch
                    checked={recipe.activar_pieza_unica}
                    onChange={(v) =>
                      setRecipe((prev) => ({ ...prev, activar_pieza_unica: v }))
                    }
                    label="Pieza a pedido por defecto"
                    badge={`+${recargoPiezaUnica || 0}%`}
                  />
                </div>

                {/* Componentes de la receta */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">
                      Componentes incluidos ({recipe.componentes.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecipe(DEFAULT_WEB_RECIPE)}
                      className="text-[11px] font-medium text-amber-800 hover:underline cursor-pointer"
                    >
                      Restaurar receta base
                    </button>
                  </div>

                  <div className="rounded-xl border border-stone-200 divide-y divide-stone-100 overflow-hidden">
                    {recipe.componentes.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-2.5 bg-white grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={rule.nombre}
                          onChange={(e) =>
                            updateRecipeRule(rule.id, { nombre: e.target.value })
                          }
                          className="sm:col-span-5 rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-800"
                        />
                        <select
                          value={rule.modo}
                          onChange={(e) =>
                            updateRecipeRule(rule.id, {
                              modo: e.target.value as WebRecipeComponentModo,
                            })
                          }
                          className="sm:col-span-4 rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-700 bg-white"
                        >
                          {Object.entries(MODE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={rule.cantidad}
                          onChange={(e) =>
                            updateRecipeRule(rule.id, {
                              cantidad: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="sm:col-span-2 rounded-lg border border-stone-200 px-2 py-1 text-xs text-right tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => removeRecipeRule(rule.id)}
                          className="sm:col-span-1 justify-self-end p-1 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Quitar componente"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {componentes.length > 0 && (
                    <div className="flex gap-2">
                      <select
                        value={selectedNewCompId}
                        onChange={(e) => setSelectedNewCompId(e.target.value)}
                        className="flex-1 min-w-0 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800"
                      >
                        <option value="">+ Agregar componente desde catálogo...</option>
                        {componentes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre} ({formatCLP(c.precio_unitario)})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addRecipeRuleFromCatalog}
                        disabled={!selectedNewCompId}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar
                      </button>
                    </div>
                  )}
                </div>

                {/* Vista previa en vivo */}
                <div className="rounded-xl bg-stone-900 text-stone-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 tabular-nums">
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-400">
                      Vista previa · 1,50 m viga ({((preview150.est.desglose_calculo.largo_luz_cm ?? 140) / 100).toFixed(2).replace(".", ",")} m luz) · {recipe.viga_ancho_cm}×{recipe.viga_espesor_cm} cm · cables 105 cm
                    </div>
                    <div className="text-xs text-stone-300">
                      Materiales: {formatCLP(preview150.est.costo_materiales)} ·{" "}
                      Horas: {preview150.est.horas} h · Recargos:{" "}
                      {[
                        preview150.est.madera_rescatada ? "Madera rescatada" : "",
                        preview150.est.pieza_unica ? "Pieza a pedido" : "",
                      ]
                        .filter(Boolean)
                        .join(" + ") || "Ninguno"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-stone-400">Total c/IVA</div>
                    <div className="text-xl font-bold text-amber-400">
                      {formatCLP(preview150.calc.precioSugerido)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "wordpress" && (
              <div className="space-y-4">
                {/* Estado */}
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900">
                      Estado del receptor webhook
                    </span>
                    {webhookStatus.loading ? (
                      <span className="text-[11px] text-stone-500">Verificando...</span>
                    ) : webhookStatus.configured ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        Listo en servidor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                        <AlertTriangle className="w-3 h-3" />
                        Falta configurar en Vercel
                      </span>
                    )}
                  </div>

                  {webhookStatus.error && (
                    <p className="text-xs text-red-700">{webhookStatus.error}</p>
                  )}

                  <div className="text-[11px] text-stone-600 space-y-1">
                    <div>
                      • <code>SUPABASE_SERVICE_ROLE_KEY</code>:{" "}
                      <strong className={webhookStatus.hasServiceRole ? "text-emerald-700" : "text-amber-800"}>
                        {webhookStatus.hasServiceRole ? "Configurada" : "Pendiente"}
                      </strong>
                    </div>
                    <div>
                      • <code>LALU_WEB_WEBHOOK_TOKEN</code> (recomendado):{" "}
                      <strong className={webhookStatus.hasWebhookToken ? "text-emerald-700" : "text-stone-700"}>
                        {webhookStatus.hasWebhookToken ? "Configurado" : "Opcional / no definido"}
                      </strong>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center gap-2">
                    <code className="flex-1 min-w-0 truncate rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-[11px] text-stone-800">
                      {endpointUrl}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafely(endpointUrl);
                        if (ok) {
                          setCopiedEndpoint(true);
                          setTimeout(() => setCopiedEndpoint(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-[11px] font-medium text-stone-700 hover:bg-stone-100 cursor-pointer shrink-0"
                    >
                      {copiedEndpoint ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedEndpoint ? "Copiado" : "Copiar URL"}
                    </button>
                  </div>
                </div>

                {/* Prueba en 1 clic */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-amber-950">
                        Probar recepción automática
                      </div>
                      <p className="text-[11px] text-amber-900">
                        Simula un envío real de mesa 220 cm (viga 150 cm, cables 105 cm) desde la web.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSendTestQuote()}
                      disabled={testingQuote}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-950 hover:bg-stone-800 text-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {testingQuote ? "Enviando..." : "Enviar cotización de prueba"}
                    </button>
                  </div>
                  {testResult && (
                    <div
                      className={`rounded-lg px-3 py-2 text-xs ${
                        testResult.ok
                          ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                          : "bg-red-50 border border-red-200 text-red-800"
                      }`}
                    >
                      {testResult.message}
                    </div>
                  )}
                </div>

                {/* Snippet WordPress */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-stone-900">
                      Integración en WordPress (WPCode)
                    </label>
                    <div className="inline-flex rounded-full bg-stone-200/80 p-0.5 text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() => setSnippetMode("js")}
                        className={`px-2.5 py-1 rounded-full cursor-pointer transition ${
                          snippetMode === "js"
                            ? "bg-white text-stone-900 shadow-xs"
                            : "text-stone-600"
                        }`}
                      >
                        JS directo
                      </button>
                      <button
                        type="button"
                        onClick={() => setSnippetMode("php_proxy")}
                        className={`px-2.5 py-1 rounded-full cursor-pointer transition ${
                          snippetMode === "php_proxy"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-stone-600"
                        }`}
                      >
                        Proxy PHP seguro
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    placeholder="Opcional: pega tu LALU_WEB_WEBHOOK_TOKEN para insertarlo en el snippet"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900"
                  />

                  {snippetMode === "js" ? (
                    <>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextSafely(wpSnippet);
                            if (ok) {
                              setCopiedSnippet(true);
                              setTimeout(() => setCopiedSnippet(false), 2000);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer"
                        >
                          {copiedSnippet ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedSnippet ? "Código copiado" : "Copiar snippet JS"}
                        </button>
                      </div>
                      <pre className="max-h-52 overflow-auto rounded-xl bg-stone-950 text-stone-100 p-3.5 text-[11px] leading-relaxed font-mono">
                        {wpSnippet}
                      </pre>
                      <p className="text-[11px] text-stone-600">
                        Incluye <code>data-no-optimize=&quot;1&quot;</code> para que LiteSpeed Cache no retrase el script. Si quieres ocultar el token por completo del HTML público, usa la pestaña <strong>Proxy PHP seguro</strong>.
                      </p>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                        <strong>Recomendado para máxima seguridad:</strong> el token queda 100% oculto en el servidor WordPress y nunca aparece en el HTML público del navegador.
                      </p>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-stone-800">
                            1. Snippet PHP (WPCode → Code Snippets → PHP)
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyTextSafely(wpPhpProxySnippet);
                              if (ok) {
                                setCopiedPhpSnippet(true);
                                setTimeout(() => setCopiedPhpSnippet(false), 2000);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-medium cursor-pointer"
                          >
                            {copiedPhpSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            {copiedPhpSnippet ? "PHP copiado" : "Copiar PHP"}
                          </button>
                        </div>
                        <pre className="max-h-44 overflow-auto rounded-xl bg-stone-950 text-stone-100 p-3 text-[10px] leading-relaxed font-mono">
                          {wpPhpProxySnippet}
                        </pre>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-stone-800">
                            2. Snippet Footer JS (sin token)
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyTextSafely(wpProxyJsSnippet);
                              if (ok) {
                                setCopiedSnippet(true);
                                setTimeout(() => setCopiedSnippet(false), 2000);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-white text-[11px] font-medium cursor-pointer"
                          >
                            {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            {copiedSnippet ? "JS copiado" : "Copiar JS"}
                          </button>
                        </div>
                        <pre className="max-h-40 overflow-auto rounded-xl bg-stone-900 text-stone-100 p-3 text-[10px] leading-relaxed font-mono">
                          {wpProxyJsSnippet}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>

                {/* Migración SQL */}
                <details className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                  <summary className="cursor-pointer text-xs font-semibold text-stone-800 flex items-center justify-between">
                    <span>SQL de migración para Supabase (ejecutar una vez)</span>
                  </summary>
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafely(SUPABASE_MIGRATION_SQL);
                        if (ok) {
                          setCopiedSql(true);
                          setTimeout(() => setCopiedSql(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-[11px] font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      {copiedSql ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedSql ? "SQL copiado" : "Copiar SQL"}
                    </button>
                    <pre className="max-h-40 overflow-auto rounded-lg bg-stone-900 text-stone-100 p-3 text-[10px] font-mono">
                      {SUPABASE_MIGRATION_SQL}
                    </pre>
                  </div>
                </details>
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-2 shrink-0">
            <div>
              {saveMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {saveMsg}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                Cerrar
              </button>
              {tab !== "wordpress" && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
