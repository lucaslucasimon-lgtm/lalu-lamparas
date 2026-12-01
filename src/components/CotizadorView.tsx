"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FileDown,
  MessageCircle,
  Save,
  Search,
  Trash2,
  Check,
  Sparkles,
  Landmark,
  LampCeiling,
  ExternalLink,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { calcCotizacion, formatCLP, formatNumber } from "@/lib/calculations";
import {
  LALU_CONTACT,
  buildWhatsAppQuoteMessage,
  downloadQuotePDF,
  getWhatsAppChatUrl,
} from "@/lib/export";
import { UiverseGoldButton, UiverseSwitch } from "./ui/UiverseControls";

interface CotizadorViewProps {
  incomingQuote: {
    descripcion: string;
    cliente_nombre: string;
    costo_materiales: number;
    horas?: number;
    pieza_unica?: boolean;
    madera_rescatada?: boolean;
    lampara_id?: string;
    notas: string;
  } | null;
  onClearIncomingQuote: () => void;
}

export function CotizadorView({
  incomingQuote,
  onClearIncomingQuote,
}: CotizadorViewProps) {
  const { config, lamparas, cotizaciones, addCotizacion, deleteCotizacion } = useStore();

  const [descripcion, setDescripcion] = useState("");
  const [clienteNombre, setClienteNombre] = useState("");
  const [lamparaId, setLamparaId] = useState<string | null>(null);
  const [costoMateriales, setCostoMateriales] = useState("0");
  const [horas, setHoras] = useState("6");
  const [piezaUnica, setPiezaUnica] = useState(false);
  const [maderaRescatada, setMaderaRescatada] = useState(false);
  const [notas, setNotas] = useState("");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (incomingQuote) {
      setDescripcion(incomingQuote.descripcion);
      setClienteNombre(incomingQuote.cliente_nombre);
      setCostoMateriales(String(incomingQuote.costo_materiales));
      if (typeof incomingQuote.horas === "number") setHoras(String(incomingQuote.horas));
      if (typeof incomingQuote.pieza_unica === "boolean") setPiezaUnica(incomingQuote.pieza_unica);
      if (typeof incomingQuote.madera_rescatada === "boolean") {
        setMaderaRescatada(incomingQuote.madera_rescatada);
      }
      setLamparaId(incomingQuote.lampara_id ?? null);
      setNotas(incomingQuote.notas);
      onClearIncomingQuote();
    }
  }, [incomingQuote, onClearIncomingQuote]);

  const handleSelectSavedLampara = (id: string) => {
    const found = lamparas.find((l) => l.id === id);
    if (!found) {
      setLamparaId(null);
      return;
    }
    setLamparaId(found.id);
    setDescripcion(found.nombre);
    setClienteNombre(found.cliente_opcional);
    setCostoMateriales(String(found.costo_materiales));
    setNotas(found.notas);
  };

  const liveCalc = useMemo(
    () =>
      calcCotizacion(
        Number(costoMateriales) || 0,
        Number(horas) || 0,
        piezaUnica,
        maderaRescatada,
        config
      ),
    [costoMateriales, horas, piezaUnica, maderaRescatada, config]
  );

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cotizaciones;
    return cotizaciones.filter(
      (c) =>
        c.descripcion.toLowerCase().includes(q) ||
        c.cliente_nombre.toLowerCase().includes(q)
    );
  }, [cotizaciones, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descripcion.trim()) return;
    setSaving(true);
    try {
      await addCotizacion({
        descripcion: descripcion.trim(),
        cliente_nombre: clienteNombre.trim(),
        lampara_id: lamparaId,
        costo_materiales: Number(costoMateriales) || 0,
        horas: Number(horas) || 0,
        pieza_unica: piezaUnica,
        madera_rescatada: maderaRescatada,
        notas: notas.trim(),
      });
      setDescripcion("");
      setClienteNombre("");
      setLamparaId(null);
      setCostoMateriales("0");
      setHoras("6");
      setPiezaUnica(false);
      setMaderaRescatada(false);
      setNotas("");
    } finally {
      setSaving(false);
    }
  };

  const copyWhatsApp = async (
    id: string,
    payload: Parameters<typeof buildWhatsAppQuoteMessage>[0]
  ) => {
    const text = buildWhatsAppQuoteMessage(payload, config);
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const currentPayload = {
    descripcion: descripcion.trim() || "Cotización Lalú Lámparas",
    cliente_nombre: clienteNombre.trim(),
    costo_materiales: Number(costoMateriales) || 0,
    horas: Number(horas) || 0,
    pieza_unica: piezaUnica,
    madera_rescatada: maderaRescatada,
    notas: notas.trim(),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Cotizador con IVA
          </h2>
          <p className="text-sm text-stone-500">
            Cotizaciones con logo Lalú, datos bancarios ({LALU_CONTACT.razonSocial}) y exportación inmediata a PDF o WhatsApp.
          </p>
        </div>

        <a
          href={getWhatsAppChatUrl()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold shadow-sm transition cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp Lalú ({LALU_CONTACT.whatsappDisplay})
          <ExternalLink className="w-3 h-3 opacity-80" />
        </a>
      </div>

      {/* Calculadora en vivo */}
      <form
        onSubmit={handleSave}
        className="lalu-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
      >
        <div className="lg:col-span-2 space-y-4">
          {/* Selector enlazado desde Armador de Lámparas */}
          {lamparas.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 shrink-0">
                <LampCeiling className="w-4 h-4 text-amber-600" />
                Enlazar lámpara armada:
              </div>
              <select
                value={lamparaId ?? ""}
                onChange={(e) => handleSelectSavedLampara(e.target.value)}
                className="flex-1 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800"
              >
                <option value="">-- Ingreso manual o selecciona una lámpara guardada --</option>
                {lamparas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre} — Materiales: {formatCLP(l.costo_materiales)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Descripción / Producto *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Lámpara Colgante 1,50m Lenga"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Nombre Cliente (opcional)
              </label>
              <input
                type="text"
                placeholder="Ej: Waldemar"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Costo Materiales (CLP)
              </label>
              <input
                type="number"
                min="0"
                value={costoMateriales}
                onChange={(e) => setCostoMateriales(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Horas de Trabajo ({formatCLP(config.valor_hora)}/hr)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:bg-white transition"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <UiverseSwitch
              checked={piezaUnica}
              onChange={setPiezaUnica}
              label="Pieza Única / A Pedido"
              badge={`+${Math.round(config.recargo_pieza_unica * 100)}%`}
            />
            <UiverseSwitch
              checked={maderaRescatada}
              onChange={setMaderaRescatada}
              label="Madera Rescatada Patagonia"
              badge={`+${Math.round(config.recargo_madera_rescatada * 100)}%`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Notas para la cotización (aparecen en PDF y WhatsApp)
            </label>
            <input
              type="text"
              placeholder="Ej: Incluye instalación de tensores y luz cálida 3000K"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
            />
          </div>

          {/* Mini tarjeta de datos bancarios incluidos */}
          <div className="rounded-xl bg-[#FAF8F5] border border-stone-200/80 px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
              <Landmark className="w-3.5 h-3.5 text-amber-600" />
              Datos bancarios en PDF/WhatsApp:
            </span>
            <span>{LALU_CONTACT.razonSocial}</span>
            <span>RUT {LALU_CONTACT.rut}</span>
            <span>
              {LALU_CONTACT.banco} · {LALU_CONTACT.tipoCuenta} {LALU_CONTACT.numeroCuenta}
            </span>
            <span>{LALU_CONTACT.email}</span>
          </div>
        </div>

        {/* Panel de resultado en vivo */}
        <div className="bg-gradient-to-b from-stone-900 to-stone-950 text-stone-100 rounded-2xl p-5 ring-1 ring-amber-400/25 shadow-lg flex flex-col justify-between space-y-4 tabular-nums">
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-1.5 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Resultado en vivo
            </div>
            <div className="flex justify-between text-stone-300">
              <span>Mano de obra ({horas || 0}h)</span>
              <span>{formatCLP(liveCalc.costoManoObra)}</span>
            </div>
            <div className="flex justify-between text-stone-300">
              <span>Costo Total Base</span>
              <span>{formatCLP(liveCalc.costoTotalBase)}</span>
            </div>
            <div className="flex justify-between text-emerald-400 font-medium">
              <span>Ganancia Neta</span>
              <span>{formatCLP(liveCalc.gananciaNeta)}</span>
            </div>
            <div className="flex justify-between text-stone-300">
              <span>Precio Neto (sin IVA)</span>
              <span>{formatCLP(liveCalc.precioSinIva)}</span>
            </div>
            <div className="pt-2.5 border-t border-stone-800 flex justify-between items-baseline">
              <span className="text-xs text-stone-400">Sugerido con IVA</span>
              <span className="text-2xl font-bold text-amber-400">
                {formatCLP(liveCalc.precioSugerido)}
              </span>
            </div>
            <div className="text-right text-[11px] text-stone-400">
              ≈ US$ {formatNumber(liveCalc.precioUsd, 0)} USD
            </div>
          </div>

          <div className="space-y-2">
            <UiverseGoldButton
              type="submit"
              disabled={!descripcion.trim() || saving}
              className="w-full py-2.5 text-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? "Guardando..." : "Guardar Cotización"}
            </UiverseGoldButton>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void downloadQuotePDF(currentPayload, config)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 py-2 text-xs font-medium transition cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-amber-400" />
                PDF con Logo
              </button>
              <button
                type="button"
                onClick={() => copyWhatsApp("live", currentPayload)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 py-2 text-xs font-medium transition cursor-pointer"
              >
                {copiedId === "live" ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    Copiar WA
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Historial de cotizaciones */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-stone-900">
            Cotizaciones Guardadas ({filteredQuotes.length})
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar cotización o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="lalu-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="bg-[#FAF8F5] border-b border-stone-200 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">Descripción / Proyecto</th>
                  <th className="px-4 py-3 text-right">Materiales</th>
                  <th className="px-4 py-3 text-right">Horas</th>
                  <th className="px-4 py-3 text-right">Costo Base</th>
                  <th className="px-4 py-3 text-right">Ganancia</th>
                  <th className="px-4 py-3 text-right">Sugerido (c/IVA)</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredQuotes.map((q) => {
                  const calc = calcCotizacion(
                    q.costo_materiales,
                    q.horas,
                    q.pieza_unica,
                    q.madera_rescatada,
                    config
                  );
                  return (
                    <tr key={q.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-stone-900">{q.descripcion}</div>
                        <div className="flex flex-wrap gap-1.5 mt-0.5">
                          {q.cliente_nombre && (
                            <span className="text-[11px] text-stone-500">
                              Cliente: {q.cliente_nombre}
                            </span>
                          )}
                          {q.pieza_unica && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-medium">
                              Pieza Única
                            </span>
                          )}
                          {q.madera_rescatada && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-medium">
                              Madera Rescatada
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-stone-600">
                        {formatCLP(q.costo_materiales)}
                      </td>
                      <td className="px-4 py-3 text-right text-stone-600">{q.horas}h</td>
                      <td className="px-4 py-3 text-right text-stone-700">
                        {formatCLP(calc.costoTotalBase)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-700 font-medium">
                        {formatCLP(calc.gananciaNeta)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-stone-900">
                        {formatCLP(calc.precioSugerido)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void downloadQuotePDF(q, config)}
                            className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                            title="Descargar PDF con logo y datos bancarios"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyWhatsApp(q.id, q)}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                            title="Copiar resumen para WhatsApp"
                          >
                            {copiedId === q.id ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <MessageCircle className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCotizacion(q.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
