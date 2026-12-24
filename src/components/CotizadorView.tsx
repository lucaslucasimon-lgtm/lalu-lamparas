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
  CheckCircle2,
  X,
  Edit2,
  Copy,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { calcCotizacion, formatCLP, formatNumber } from "@/lib/calculations";
import {
  LALU_CONTACT,
  buildWhatsAppQuoteMessage,
  copyTextSafely,
  downloadQuotePDF,
  formatQuoteNumber,
} from "@/lib/export";
import type { Cotizacion } from "@/lib/types";
import { UiverseGoldButton, UiverseSwitch } from "./ui/UiverseControls";

interface CotizadorViewProps {
  incomingQuote: {
    descripcion: string;
    costo_materiales: number;
    lampara_id?: string;
    notas: string;
  } | null;
  onClearIncomingQuote: () => void;
  onOrderConfirmed: () => void;
}

interface ConfirmOrderDraft {
  descripcion: string;
  cliente_nombre: string;
  telefono: string;
  instagram: string;
  costo_base: number;
  precio_sugerido: number;
  notas: string;
  abono_pagado: boolean;
}

export function CotizadorView({
  incomingQuote,
  onClearIncomingQuote,
  onOrderConfirmed,
}: CotizadorViewProps) {
  const {
    config,
    lamparas,
    cotizaciones,
    addCotizacion,
    updateCotizacion,
    deleteCotizacion,
    addClienteMadera,
  } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNumero, setEditingNumero] = useState<number | null>(null);
  const [allowEditMateriales, setAllowEditMateriales] = useState(false);

  const [descripcion, setDescripcion] = useState("");
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteCorreo, setClienteCorreo] = useState("");
  const [clienteTelefono, setClienteTelefono] = useState("");
  const [clienteCiudad, setClienteCiudad] = useState("");
  const [lamparaId, setLamparaId] = useState<string | null>(null);
  const [costoMateriales, setCostoMateriales] = useState(0);
  const [horas, setHoras] = useState("6");
  const [piezaUnica, setPiezaUnica] = useState(false);
  const [maderaRescatada, setMaderaRescatada] = useState(false);
  const [notas, setNotas] = useState("");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [confirmDraft, setConfirmDraft] = useState<ConfirmOrderDraft | null>(null);
  const [confirming, setConfirming] = useState(false);

  const nextNumero = useMemo(
    () =>
      cotizaciones.reduce(
        (max, c, idx) => Math.max(max, c.numero_cotizacion ?? idx + 1),
        0
      ) + 1,
    [cotizaciones]
  );

  const activeNumero = editingId ? editingNumero : nextNumero;

  const showNotice = (msg: string) => {
    setFormNotice(msg);
    setTimeout(() => setFormNotice(null), 3000);
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingNumero(null);
    setAllowEditMateriales(false);
    setDescripcion("");
    setClienteNombre("");
    setClienteCorreo("");
    setClienteTelefono("");
    setClienteCiudad("");
    setLamparaId(null);
    setCostoMateriales(0);
    setHoras("6");
    setPiezaUnica(false);
    setMaderaRescatada(false);
    setNotas("");
  };

  useEffect(() => {
    if (incomingQuote) {
      setDescripcion(incomingQuote.descripcion);
      setCostoMateriales(incomingQuote.costo_materiales);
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
    setCostoMateriales(found.costo_materiales);
    setNotas(found.notas);
  };

  const liveCalc = useMemo(
    () =>
      calcCotizacion(
        costoMateriales,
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
        c.cliente_nombre.toLowerCase().includes(q) ||
        (c.cliente_ciudad || "").toLowerCase().includes(q) ||
        (c.cliente_correo || "").toLowerCase().includes(q) ||
        formatQuoteNumber(c.numero_cotizacion).toLowerCase().includes(q)
    );
  }, [cotizaciones, search]);

  const loadQuoteToForm = (q: Cotizacion, fallbackNum: number, mode: "edit" | "copy") => {
    setDescripcion(q.descripcion);
    setClienteNombre(q.cliente_nombre || "");
    setClienteCorreo(q.cliente_correo || "");
    setClienteTelefono(q.cliente_telefono || "");
    setClienteCiudad(q.cliente_ciudad || "");
    setLamparaId(q.lampara_id ?? null);
    setCostoMateriales(q.costo_materiales);
    setHoras(String(q.horas));
    setPiezaUnica(Boolean(q.pieza_unica));
    setMaderaRescatada(Boolean(q.madera_rescatada));
    setNotas(q.notas || "");
    setAllowEditMateriales(true);

    if (mode === "edit") {
      setEditingId(q.id);
      setEditingNumero(q.numero_cotizacion ?? fallbackNum);
      showNotice(`Editando Cotización ${formatQuoteNumber(q.numero_cotizacion ?? fallbackNum)}`);
    } else {
      setEditingId(null);
      setEditingNumero(null);
      showNotice(
        `Copiada desde ${formatQuoteNumber(q.numero_cotizacion ?? fallbackNum)}. Ajusta los datos y guarda como nueva.`
      );
    }

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descripcion.trim()) return;
    setSaving(true);
    try {
      const payload = {
        descripcion: descripcion.trim(),
        cliente_nombre: clienteNombre.trim(),
        cliente_correo: clienteCorreo.trim(),
        cliente_telefono: clienteTelefono.trim(),
        cliente_ciudad: clienteCiudad.trim(),
        lampara_id: lamparaId,
        costo_materiales: costoMateriales,
        horas: Number(horas) || 0,
        pieza_unica: piezaUnica,
        madera_rescatada: maderaRescatada,
        notas: notas.trim(),
      };

      if (editingId) {
        await updateCotizacion(editingId, payload);
        showNotice(`Cotización ${formatQuoteNumber(editingNumero)} actualizada.`);
      } else {
        await addCotizacion({ ...payload, numero_cotizacion: nextNumero });
        showNotice(`Cotización ${formatQuoteNumber(nextNumero)} guardada.`);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const openConfirmModal = (payload: {
    descripcion: string;
    cliente_nombre: string;
    cliente_telefono?: string;
    cliente_ciudad?: string;
    costo_materiales: number;
    horas: number;
    pieza_unica: boolean;
    madera_rescatada: boolean;
    notas: string;
  }) => {
    const calc = calcCotizacion(
      payload.costo_materiales,
      payload.horas,
      payload.pieza_unica,
      payload.madera_rescatada,
      config
    );
    const notasConCiudad = [
      payload.cliente_ciudad?.trim() ? `Ciudad: ${payload.cliente_ciudad.trim()}` : "",
      payload.notas?.trim() || "",
    ]
      .filter(Boolean)
      .join(" · ");

    setConfirmDraft({
      descripcion: payload.descripcion,
      cliente_nombre: payload.cliente_nombre,
      telefono: payload.cliente_telefono ?? "",
      instagram: "",
      costo_base: Math.round(calc.costoTotalBase),
      precio_sugerido: calc.precioSugerido,
      notas: notasConCiudad,
      abono_pagado: false,
    });
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmDraft || !confirmDraft.cliente_nombre.trim()) return;
    setConfirming(true);
    try {
      const abono50 = Math.round(confirmDraft.precio_sugerido / 2);
      await addClienteMadera({
        nombre: confirmDraft.cliente_nombre.trim(),
        telefono: confirmDraft.telefono.trim(),
        instagram: confirmDraft.instagram.trim(),
        tipo_madera: confirmDraft.descripcion.trim(),
        medidas: confirmDraft.notas.trim() || "Pedido confirmado desde Cotizador",
        costo_calculado: confirmDraft.costo_base,
        precio_cotizado: confirmDraft.precio_sugerido,
        abono: confirmDraft.abono_pagado ? abono50 : 0,
        estado: confirmDraft.abono_pagado ? "En fabricación" : "Aprobado",
        notas: confirmDraft.notas.trim(),
      });
      setConfirmDraft(null);
      onOrderConfirmed();
    } finally {
      setConfirming(false);
    }
  };

  const copyWhatsApp = async (
    id: string,
    payload: Parameters<typeof buildWhatsAppQuoteMessage>[0]
  ) => {
    const text = buildWhatsAppQuoteMessage(payload, config);
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const currentPayload = {
    numero_cotizacion: activeNumero,
    descripcion: descripcion.trim() || "Cotización Lalú Lámparas",
    cliente_nombre: clienteNombre.trim(),
    cliente_correo: clienteCorreo.trim(),
    cliente_telefono: clienteTelefono.trim(),
    cliente_ciudad: clienteCiudad.trim(),
    costo_materiales: costoMateriales,
    horas: Number(horas) || 0,
    pieza_unica: piezaUnica,
    madera_rescatada: maderaRescatada,
    notas: notas.trim(),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
              Cotizador
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 tabular-nums">
              {formatQuoteNumber(activeNumero)}
            </span>
          </div>
          <p className="text-sm text-stone-500">
            Calcula el precio final con IVA, envía la cotización al cliente (PDF o WhatsApp) y cuando confirme, pásala en 1 clic a tu <strong>Lista de Espera</strong>.
          </p>
        </div>
        {formNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {formNotice}
          </span>
        )}
      </div>

      {/* Calculadora en vivo */}
      <form
        onSubmit={handleSave}
        className="lalu-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
      >
        <div className="lg:col-span-2 space-y-4">
          {editingId && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-amber-900 tabular-nums">
                Editando Cotización {formatQuoteNumber(editingNumero)}
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:text-amber-950 underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar edición
              </button>
            </div>
          )}
          {lamparas.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 shrink-0">
                <LampCeiling className="w-4 h-4 text-amber-600" />
                Cargar lámpara guardada:
              </div>
              <select
                value={lamparaId ?? ""}
                onChange={(e) => handleSelectSavedLampara(e.target.value)}
                className="flex-1 min-w-0 truncate rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800"
              >
                <option value="">-- Selecciona una lámpara guardada --</option>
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
                Nombre Cliente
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
                Correo cliente
              </label>
              <input
                type="email"
                placeholder="cliente@correo.cl"
                value={clienteCorreo}
                onChange={(e) => setClienteCorreo(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                WhatsApp / Teléfono cliente
              </label>
              <input
                type="text"
                placeholder="+56 9 ..."
                value={clienteTelefono}
                onChange={(e) => setClienteTelefono(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Ciudad cliente
              </label>
              <input
                type="text"
                placeholder="Ej: Santiago, Punta Arenas"
                value={clienteCiudad}
                onChange={(e) => setClienteCiudad(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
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
            <div className="sm:col-span-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 tabular-nums">
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-amber-900">
                  Materiales (desde Armador de Lámparas)
                </span>
                {allowEditMateriales ? (
                  <input
                    type="number"
                    min="0"
                    value={costoMateriales}
                    onChange={(e) => setCostoMateriales(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-40 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-sm font-bold text-stone-950"
                  />
                ) : (
                  <span className="text-base font-bold text-stone-950">
                    {formatCLP(costoMateriales)}
                  </span>
                )}
              </div>
              {allowEditMateriales && (
                <span className="text-[11px] text-amber-800">
                  Editable en modo edición / copia
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <UiverseSwitch
              checked={piezaUnica}
              onChange={setPiezaUnica}
              label="Pieza a pedido"
              badge={`+${Math.round(config.recargo_pieza_unica * 100)}%`}
            />
            <UiverseSwitch
              checked={maderaRescatada}
              onChange={setMaderaRescatada}
              label="Madera rescatada de casas derrumbadas"
              badge={`+${Math.round(config.recargo_madera_rescatada * 100)}%`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Notas para el cliente (aparecen en PDF y WhatsApp)
            </label>
            <input
              type="text"
              placeholder="Ej: Incluye instalación de tensores y luz cálida 3000K"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
            />
          </div>

          <div className="rounded-xl bg-[#FAF8F5] border border-stone-200/80 px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
              <Landmark className="w-3.5 h-3.5 text-amber-600" />
              Transferencia incluida:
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
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-1.5 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Resumen de Cobro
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
            <div className="pt-2.5 border-t border-stone-800 flex justify-between items-baseline">
              <span className="text-xs text-stone-400">Total con IVA</span>
              <span className="text-2xl font-bold text-amber-400">
                {formatCLP(liveCalc.precioSugerido)}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-stone-400">
              <span>Abono 50%: {formatCLP(Math.round(liveCalc.precioSugerido / 2))}</span>
              <span>≈ US$ {formatNumber(liveCalc.precioUsd, 0)}</span>
            </div>
          </div>

          <div className="space-y-2">
            <UiverseGoldButton
              type="submit"
              disabled={!descripcion.trim() || saving}
              className="w-full py-2.5 text-sm"
            >
              <Save className="w-4 h-4" />
              {saving
                ? "Guardando..."
                : editingId
                  ? "Guardar Cambios"
                  : "Guardar Cotización"}
            </UiverseGoldButton>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void downloadQuotePDF(currentPayload, config)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 py-2 text-xs font-medium transition active:scale-[0.98] cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-amber-400" />
                PDF con Logo
              </button>
              <button
                type="button"
                onClick={() => copyWhatsApp("live", currentPayload)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 py-2 text-xs font-medium transition active:scale-[0.98] cursor-pointer"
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
            {descripcion.trim() && (
              <button
                type="button"
                onClick={() => openConfirmModal(currentPayload)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 py-2 text-xs font-semibold transition active:scale-[0.98] cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cliente confirmó → Pasar a Lista de Espera
              </button>
            )}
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
                  <th className="px-4 py-3 text-right">Ganancia</th>
                  <th className="px-4 py-3 text-right">Total (c/IVA)</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredQuotes.map((q, idx) => {
                  const displayNum =
                    q.numero_cotizacion ?? filteredQuotes.length - idx;
                  const quoteWithNum = { ...q, numero_cotizacion: displayNum };
                  const calc = calcCotizacion(
                    q.costo_materiales,
                    q.horas,
                    q.pieza_unica,
                    q.madera_rescatada,
                    config
                  );
                  const clientMeta = [
                    q.cliente_nombre ? `Cliente: ${q.cliente_nombre}` : "",
                    q.cliente_ciudad || "",
                    q.cliente_telefono || "",
                    q.cliente_correo || "",
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr key={q.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-200/80 text-stone-700 tabular-nums">
                            {formatQuoteNumber(displayNum)}
                          </span>
                          <span className="font-medium text-stone-900">{q.descripcion}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {clientMeta && (
                            <span className="text-[11px] text-stone-500">{clientMeta}</span>
                          )}
                          {q.pieza_unica && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-medium">
                              Pieza a pedido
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
                            onClick={() => openConfirmModal(quoteWithNum)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold transition active:scale-[0.98] cursor-pointer"
                            title="Confirmar pedido y agregar a Lista de Espera"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => loadQuoteToForm(quoteWithNum, displayNum, "edit")}
                            className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                            title="Editar cotización"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => loadQuoteToForm(quoteWithNum, displayNum, "copy")}
                            className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                            title="Copiar / duplicar como nueva cotización"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadQuotePDF(quoteWithNum, config)}
                            className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                            title="Descargar PDF con logo y datos bancarios"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyWhatsApp(q.id, quoteWithNum)}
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

      {/* Modal: Confirmar Pedido -> Lista de Espera (50% / 50%) */}
      {confirmDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDraft(null);
          }}
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-[#FAF8F5]">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  Confirmar Pedido en Lista de Espera
                </h3>
                <p className="text-xs text-stone-500">
                  {confirmDraft.descripcion} · Total {formatCLP(confirmDraft.precio_sugerido)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDraft(null)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmOrder} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Nombre del Cliente *
                </label>
                <input
                  type="text"
                  required
                  value={confirmDraft.cliente_nombre}
                  onChange={(e) =>
                    setConfirmDraft({ ...confirmDraft, cliente_nombre: e.target.value })
                  }
                  placeholder="Ej: Camila Soto"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={confirmDraft.telefono}
                    onChange={(e) =>
                      setConfirmDraft({ ...confirmDraft, telefono: e.target.value })
                    }
                    placeholder="+56 9 ..."
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Instagram
                  </label>
                  <input
                    type="text"
                    value={confirmDraft.instagram}
                    onChange={(e) =>
                      setConfirmDraft({ ...confirmDraft, instagram: e.target.value })
                    }
                    placeholder="@cliente"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F5] border border-stone-200 p-3.5 space-y-2.5">
                <div className="flex justify-between text-xs text-stone-600 tabular-nums">
                  <span>Abono inicial (50%)</span>
                  <span className="font-bold text-stone-900">
                    {formatCLP(Math.round(confirmDraft.precio_sugerido / 2))}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-stone-600 tabular-nums">
                  <span>Saldo contra entrega (50%)</span>
                  <span className="font-bold text-stone-900">
                    {formatCLP(
                      confirmDraft.precio_sugerido -
                        Math.round(confirmDraft.precio_sugerido / 2)
                    )}
                  </span>
                </div>
                <div className="pt-1 border-t border-stone-200">
                  <UiverseSwitch
                    checked={confirmDraft.abono_pagado}
                    onChange={(v) =>
                      setConfirmDraft({ ...confirmDraft, abono_pagado: v })
                    }
                    label="Ya transfirió el 50% de abono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDraft(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={confirming}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {confirming ? "Agregando..." : "Agregar a Lista de Espera"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
