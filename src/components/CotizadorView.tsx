"use client";

import React, { useMemo, useState } from "react";
import {
  FileDown,
  MessageCircle,
  Save,
  Search,
  Check,
  Sparkles,
  Landmark,
  LampCeiling,
  CheckCircle2,
  X,
  Edit2,
  Copy,
  Mail,
  Globe,
  AlertTriangle,
  CheckCheck,
  Download,
  Clock,
  ExternalLink,
} from "lucide-react";
import { useStore } from "@/lib/store";
import {
  calcCotizacion,
  formatCLP,
  formatNumber,
  getExtrasCostFromCatalog,
} from "@/lib/calculations";
import {
  LALU_CONTACT,
  buildClientEmailMailtoUrl,
  buildClientWhatsAppUrl,
  buildEmailFollowUpMailtoUrl,
  buildWhatsAppFollowUpMessage,
  buildWhatsAppQuoteMessage,
  copyTextSafely,
  downloadQuotePDF,
  downloadQuotesCSV,
  formatQuoteNumber,
} from "@/lib/export";
import type {
  Cotizacion,
  DesgloseCalculoWeb,
  EstadoComercialCotizacion,
} from "@/lib/types";
import { UiverseGoldButton, UiverseSwitch } from "./ui/UiverseControls";
import { ConfirmDeleteButton } from "./ui/ConfirmDeleteButton";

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
  cotizacion_id?: string;
  descripcion: string;
  cliente_nombre: string;
  correo: string;
  ciudad: string;
  telefono: string;
  instagram: string;
  costo_base: number;
  precio_sugerido: number;
  fecha_entrega_estimada: string;
  notas: string;
  abono_pagado: boolean;
}

type FiltroCotizacion =
  | "todas"
  | "por_revisar"
  | "seguimiento"
  | "enviada"
  | "aprobada";

const ESTADO_COMERCIAL_LABEL: Record<EstadoComercialCotizacion, string> = {
  pendiente: "Pendiente",
  enviada: "Enviada",
  aprobada: "Aprobada",
  descartada: "Descartada",
};

const ESTADO_COMERCIAL_STYLE: Record<EstadoComercialCotizacion, string> = {
  pendiente: "bg-stone-100 text-stone-700 border-stone-200",
  enviada: "bg-sky-50 text-sky-800 border-sky-200",
  aprobada: "bg-emerald-50 text-emerald-800 border-emerald-200",
  descartada: "bg-stone-100 text-stone-400 border-stone-200 line-through",
};

function defaultDeliveryDatePlus15(): string {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString().slice(0, 10);
}

function daysSince(isoDate?: string | null): number {
  if (!isoDate) return 0;
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / 86400000));
}

export function CotizadorView({
  incomingQuote,
  onClearIncomingQuote,
  onOrderConfirmed,
}: CotizadorViewProps) {
  const {
    config,
    componentes,
    lamparas,
    cotizaciones,
    addCotizacion,
    updateCotizacion,
    deleteCotizacion,
    addClienteMadera,
  } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNumero, setEditingNumero] = useState<number | null>(null);
  const [editingEstadoRevision, setEditingEstadoRevision] = useState<
    "por_revisar" | "lista" | null
  >(null);
  const [editingEstadoComercial, setEditingEstadoComercial] =
    useState<EstadoComercialCotizacion>("pendiente");
  const [editingDesglose, setEditingDesglose] = useState<DesgloseCalculoWeb | null>(
    null
  );
  const [allowEditMateriales, setAllowEditMateriales] = useState(false);

  const [descripcion, setDescripcion] = useState(incomingQuote?.descripcion ?? "");
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteCorreo, setClienteCorreo] = useState("");
  const [clienteTelefono, setClienteTelefono] = useState("");
  const [clienteCiudad, setClienteCiudad] = useState("");
  const [clientePerfil, setClientePerfil] = useState("");
  const [lamparaId, setLamparaId] = useState<string | null>(
    incomingQuote?.lampara_id ?? null
  );
  const [costoMateriales, setCostoMateriales] = useState(
    incomingQuote?.costo_materiales ?? 0
  );
  const [horas, setHoras] = useState("6");
  const [cantidad, setCantidad] = useState("1");
  const [descuentoPct, setDescuentoPct] = useState("0");
  const [extraWifi, setExtraWifi] = useState(false);
  const [extraCct, setExtraCct] = useState(false);
  const [costoEnvio, setCostoEnvio] = useState("0");
  const [piezaUnica, setPiezaUnica] = useState(false);
  const [maderaRescatada, setMaderaRescatada] = useState(false);
  const [notas, setNotas] = useState(incomingQuote?.notas ?? "");
  const [search, setSearch] = useState("");
  const [filtro, setFiltro] = useState<FiltroCotizacion>("todas");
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

  const extrasCatalog = useMemo(
    () => getExtrasCostFromCatalog(componentes, true, true),
    [componentes]
  );

  const liveExtras = useMemo(
    () => getExtrasCostFromCatalog(componentes, extraWifi, extraCct),
    [componentes, extraWifi, extraCct]
  );

  const showNotice = (msg: string) => {
    setFormNotice(msg);
    setTimeout(() => setFormNotice(null), 3200);
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingNumero(null);
    setEditingEstadoRevision(null);
    setEditingEstadoComercial("pendiente");
    setEditingDesglose(null);
    setAllowEditMateriales(false);
    setDescripcion("");
    setClienteNombre("");
    setClienteCorreo("");
    setClienteTelefono("");
    setClienteCiudad("");
    setClientePerfil("");
    setLamparaId(null);
    setCostoMateriales(0);
    setHoras("6");
    setCantidad("1");
    setDescuentoPct("0");
    setExtraWifi(false);
    setExtraCct(false);
    setCostoEnvio("0");
    setPiezaUnica(false);
    setMaderaRescatada(false);
    setNotas("");
    if (incomingQuote) onClearIncomingQuote();
  };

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
        config,
        {
          cantidad: Number(cantidad) || 1,
          descuentoPct: Number(descuentoPct) || 0,
          extraMateriales: liveExtras.totalExtras,
          costoEnvio: Number(costoEnvio) || 0,
        }
      ),
    [
      costoMateriales,
      horas,
      piezaUnica,
      maderaRescatada,
      config,
      cantidad,
      descuentoPct,
      liveExtras.totalExtras,
      costoEnvio,
    ]
  );

  // KPIs ejecutivos del mes actual
  const monthKpis = useMemo(() => {
    const currentMonthPrefix = new Date().toISOString().slice(0, 7);
    let cotizadoMes = 0;
    let aprobadoMes = 0;
    let totalCountMes = 0;
    let aprobadasMes = 0;
    let seguimientoCount = 0;
    let pendingWebCount = 0;

    for (const c of cotizaciones) {
      if (c.estado_revision === "por_revisar") pendingWebCount++;
      const estadoCom = c.estado_comercial ?? "pendiente";
      if (estadoCom === "enviada" && daysSince(c.enviada_en || c.created_at) >= 4) {
        seguimientoCount++;
      }

      const inMonth = (c.created_at || "").startsWith(currentMonthPrefix);
      if (!inMonth) continue;

      const extras = getExtrasCostFromCatalog(componentes, c.extra_wifi, c.extra_cct);
      const calc = calcCotizacion(
        c.costo_materiales,
        c.horas,
        c.pieza_unica,
        c.madera_rescatada,
        config,
        {
          cantidad: c.cantidad ?? 1,
          descuentoPct: c.descuento_pct ?? 0,
          extraMateriales: extras.totalExtras,
          costoEnvio: c.costo_envio_embalaje ?? 0,
        }
      );

      totalCountMes++;
      cotizadoMes += calc.precioSugerido;
      if (estadoCom === "aprobada") {
        aprobadasMes++;
        aprobadoMes += calc.precioSugerido;
      }
    }

    const tasaCierre =
      totalCountMes > 0 ? Math.round((aprobadasMes / totalCountMes) * 100) : 0;

    return {
      cotizadoMes,
      aprobadoMes,
      tasaCierre,
      seguimientoCount,
      pendingWebCount,
    };
  }, [cotizaciones, componentes, config]);

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cotizaciones.filter((c) => {
      const estadoCom = c.estado_comercial ?? "pendiente";
      if (filtro === "por_revisar" && c.estado_revision !== "por_revisar") {
        return false;
      }
      if (
        filtro === "seguimiento" &&
        !(estadoCom === "enviada" && daysSince(c.enviada_en || c.created_at) >= 4)
      ) {
        return false;
      }
      if (filtro === "enviada" && estadoCom !== "enviada") return false;
      if (filtro === "aprobada" && estadoCom !== "aprobada") return false;

      if (!q) return true;
      return (
        c.descripcion.toLowerCase().includes(q) ||
        c.cliente_nombre.toLowerCase().includes(q) ||
        (c.cliente_ciudad || "").toLowerCase().includes(q) ||
        (c.cliente_correo || "").toLowerCase().includes(q) ||
        (c.cliente_perfil || "").toLowerCase().includes(q) ||
        formatQuoteNumber(c.numero_cotizacion).toLowerCase().includes(q)
      );
    });
  }, [cotizaciones, search, filtro]);

  const loadQuoteToForm = (q: Cotizacion, fallbackNum: number, mode: "edit" | "copy") => {
    setDescripcion(q.descripcion);
    setClienteNombre(q.cliente_nombre || "");
    setClienteCorreo(q.cliente_correo || "");
    setClienteTelefono(q.cliente_telefono || "");
    setClienteCiudad(q.cliente_ciudad || "");
    setClientePerfil(q.cliente_perfil || "");
    setLamparaId(q.lampara_id ?? null);
    setCostoMateriales(q.costo_materiales);
    setHoras(String(q.horas));
    setCantidad(String(q.cantidad ?? 1));
    setDescuentoPct(String(q.descuento_pct ?? 0));
    setExtraWifi(Boolean(q.extra_wifi));
    setExtraCct(Boolean(q.extra_cct));
    setCostoEnvio(String(q.costo_envio_embalaje ?? 0));
    setPiezaUnica(Boolean(q.pieza_unica));
    setMaderaRescatada(Boolean(q.madera_rescatada));
    setNotas(q.notas || "");
    setAllowEditMateriales(true);

    if (mode === "edit") {
      setEditingId(q.id);
      setEditingNumero(q.numero_cotizacion ?? fallbackNum);
      setEditingEstadoRevision(q.estado_revision ?? "lista");
      setEditingEstadoComercial(q.estado_comercial ?? "pendiente");
      setEditingDesglose(q.desglose_calculo ?? null);
      showNotice(
        q.estado_revision === "por_revisar"
          ? `Revisando Cotización Web ${formatQuoteNumber(q.numero_cotizacion ?? fallbackNum)}`
          : `Editando Cotización ${formatQuoteNumber(q.numero_cotizacion ?? fallbackNum)}`
      );
    } else {
      setEditingId(null);
      setEditingNumero(null);
      setEditingEstadoRevision(null);
      setEditingEstadoComercial("pendiente");
      setEditingDesglose(null);
      showNotice(
        `Copiada desde ${formatQuoteNumber(q.numero_cotizacion ?? fallbackNum)}. Ajusta los datos y guarda como nueva.`
      );
    }

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleMarkReady = async (q: Cotizacion, displayNum: number) => {
    await updateCotizacion(q.id, { estado_revision: "lista" });
    showNotice(`Cotización ${formatQuoteNumber(displayNum)} marcada como lista.`);
  };

  const markQuoteAsSentIfNeeded = async (q: Cotizacion) => {
    const current = q.estado_comercial ?? "pendiente";
    if (current === "aprobada" || current === "descartada") return;
    await updateCotizacion(q.id, {
      estado_revision: "lista",
      estado_comercial: "enviada",
      enviada_en: new Date().toISOString(),
    });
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
        cliente_perfil: clientePerfil.trim(),
        lampara_id: lamparaId,
        costo_materiales: costoMateriales,
        horas: Number(horas) || 0,
        cantidad: Math.max(1, Math.round(Number(cantidad) || 1)),
        descuento_pct: Math.max(0, Math.min(50, Number(descuentoPct) || 0)),
        extra_wifi: extraWifi,
        extra_cct: extraCct,
        costo_envio_embalaje: Math.max(0, Number(costoEnvio) || 0),
        pieza_unica: piezaUnica,
        madera_rescatada: maderaRescatada,
        notas: notas.trim(),
      };

      if (editingId) {
        await updateCotizacion(editingId, {
          ...payload,
          estado_comercial: editingEstadoComercial,
          ...(editingEstadoRevision === "por_revisar"
            ? { estado_revision: "lista" }
            : {}),
        });
        showNotice(
          editingEstadoRevision === "por_revisar"
            ? `Cotización ${formatQuoteNumber(editingNumero)} revisada y marcada como lista.`
            : `Cotización ${formatQuoteNumber(editingNumero)} actualizada.`
        );
      } else {
        await addCotizacion({
          ...payload,
          numero_cotizacion: nextNumero,
          estado_comercial: "pendiente",
        });
        showNotice(`Cotización ${formatQuoteNumber(nextNumero)} guardada.`);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const openConfirmModal = (payload: {
    id?: string;
    descripcion: string;
    cliente_nombre: string;
    cliente_correo?: string;
    cliente_telefono?: string;
    cliente_ciudad?: string;
    costo_materiales: number;
    horas: number;
    cantidad?: number;
    descuento_pct?: number;
    extra_wifi?: boolean;
    extra_cct?: boolean;
    costo_envio_embalaje?: number;
    pieza_unica: boolean;
    madera_rescatada: boolean;
    notas: string;
  }) => {
    const extras = getExtrasCostFromCatalog(
      componentes,
      payload.extra_wifi,
      payload.extra_cct
    );
    const calc = calcCotizacion(
      payload.costo_materiales,
      payload.horas,
      payload.pieza_unica,
      payload.madera_rescatada,
      config,
      {
        cantidad: payload.cantidad ?? 1,
        descuentoPct: payload.descuento_pct ?? 0,
        extraMateriales: extras.totalExtras,
        costoEnvio: payload.costo_envio_embalaje ?? 0,
      }
    );

    const tags = [
      (payload.cantidad ?? 1) > 1 ? `×${payload.cantidad}` : "",
      payload.extra_wifi ? "Dimmer WiFi" : "",
      payload.extra_cct ? "CCT + Control" : "",
    ]
      .filter(Boolean)
      .join(" · ");

    const notasConMeta = [
      payload.cliente_ciudad?.trim() ? `Ciudad: ${payload.cliente_ciudad.trim()}` : "",
      tags,
      payload.notas?.trim() || "",
    ]
      .filter(Boolean)
      .join(" · ");

    setConfirmDraft({
      cotizacion_id: payload.id,
      descripcion: payload.descripcion,
      cliente_nombre: payload.cliente_nombre,
      correo: payload.cliente_correo ?? "",
      ciudad: payload.cliente_ciudad ?? "",
      telefono: payload.cliente_telefono ?? "",
      instagram: "",
      costo_base: Math.round(calc.costoTotalBase),
      precio_sugerido: calc.precioSugerido,
      fecha_entrega_estimada: defaultDeliveryDatePlus15(),
      notas: notasConMeta,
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
        correo: confirmDraft.correo.trim(),
        ciudad: confirmDraft.ciudad.trim(),
        instagram: confirmDraft.instagram.trim(),
        tipo_madera: confirmDraft.descripcion.trim(),
        medidas: confirmDraft.notas.trim() || "Pedido confirmado desde Cotizador",
        costo_calculado: confirmDraft.costo_base,
        precio_cotizado: confirmDraft.precio_sugerido,
        abono: confirmDraft.abono_pagado ? abono50 : 0,
        estado: confirmDraft.abono_pagado ? "En fabricación" : "Aprobado",
        cotizacion_id: confirmDraft.cotizacion_id ?? null,
        fecha_entrega_estimada: confirmDraft.fecha_entrega_estimada || null,
        starken_codigo: "",
        stock_descontado: false,
        notas: confirmDraft.notas.trim(),
      });

      if (confirmDraft.cotizacion_id) {
        await updateCotizacion(confirmDraft.cotizacion_id, {
          estado_revision: "lista",
          estado_comercial: "aprobada",
        });
      }

      setConfirmDraft(null);
      onOrderConfirmed();
    } finally {
      setConfirming(false);
    }
  };

  const copyWhatsApp = async (
    id: string,
    payload: Parameters<typeof buildWhatsAppQuoteMessage>[0],
    savedQuote?: Cotizacion
  ) => {
    const text = buildWhatsAppQuoteMessage(payload, config, componentes);
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      if (savedQuote) void markQuoteAsSentIfNeeded(savedQuote);
    }
  };

  const sendWhatsAppDirect = (
    payload: Parameters<typeof buildWhatsAppQuoteMessage>[0],
    phone: string,
    savedQuote?: Cotizacion
  ) => {
    const text = buildWhatsAppQuoteMessage(payload, config, componentes);
    const url = buildClientWhatsAppUrl(phone, text);
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
    if (savedQuote) void markQuoteAsSentIfNeeded(savedQuote);
  };

  const sendFollowUp = async (q: Cotizacion, displayNum: number) => {
    const withNum = { ...q, numero_cotizacion: displayNum };
    const text = buildWhatsAppFollowUpMessage(withNum, config);
    const waUrl = buildClientWhatsAppUrl(q.cliente_telefono || "", text);
    if (waUrl) {
      window.open(waUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const mailUrl = buildEmailFollowUpMailtoUrl(withNum);
    if (mailUrl) {
      window.open(mailUrl, "_self");
      return;
    }
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(`fu-${q.id}`);
      showNotice("Mensaje de seguimiento copiado para WhatsApp.");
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
    cantidad: Math.max(1, Math.round(Number(cantidad) || 1)),
    descuento_pct: Math.max(0, Math.min(50, Number(descuentoPct) || 0)),
    extra_wifi: extraWifi,
    extra_cct: extraCct,
    costo_envio_embalaje: Math.max(0, Number(costoEnvio) || 0),
    pieza_unica: piezaUnica,
    madera_rescatada: maderaRescatada,
    notas: notas.trim(),
  };

  const liveWaDirectUrl = buildClientWhatsAppUrl(
    clienteTelefono,
    buildWhatsAppQuoteMessage(currentPayload, config, componentes)
  );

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
            Calcula el precio final con IVA cuadrado al peso, controla estados y seguimientos, y confirma hacia <strong>Lista de Espera</strong>.
          </p>
        </div>
        {formNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {formNotice}
          </span>
        )}
      </div>

      {/* Mini resumen ejecutivo del mes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="lalu-card p-4">
          <div className="text-[11px] font-medium text-stone-500">Aprobado este mes</div>
          <div className="text-xl font-bold text-emerald-700 mt-0.5">
            {formatCLP(monthKpis.aprobadoMes)}
          </div>
        </div>
        <div className="lalu-card p-4">
          <div className="text-[11px] font-medium text-stone-500">Cotizado este mes</div>
          <div className="text-xl font-bold text-stone-950 mt-0.5">
            {formatCLP(monthKpis.cotizadoMes)}
          </div>
        </div>
        <div className="lalu-card p-4">
          <div className="text-[11px] font-medium text-stone-500">Tasa de cierre</div>
          <div className="text-xl font-bold text-amber-700 mt-0.5">
            {monthKpis.tasaCierre}%
          </div>
        </div>
        <div className="lalu-card p-4">
          <div className="text-[11px] font-medium text-stone-500">Seguimiento (+4 días)</div>
          <div className="text-xl font-bold text-sky-800 mt-0.5">
            {monthKpis.seguimientoCount}
          </div>
        </div>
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
                {editingEstadoRevision === "por_revisar"
                  ? `Revisando Cotización Web ${formatQuoteNumber(editingNumero)} (al guardar se marcará Lista)`
                  : `Editando Cotización ${formatQuoteNumber(editingNumero)}`}
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:text-amber-950 underline cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
            </div>
          )}

          {editingId && editingDesglose && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-2.5 text-xs text-stone-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-sky-950">
                  <Globe className="w-3.5 h-3.5 text-sky-700" />
                  Desglose automático desde lalulamparas.com
                </span>
                <span className="text-[11px] font-medium text-sky-800">
                  Canal:{" "}
                  {editingDesglose.canal === "correo"
                    ? "Correo"
                    : editingDesglose.canal === "prueba"
                      ? "Prueba"
                      : "WhatsApp"}
                  {clientePerfil ? ` · ${clientePerfil}` : ""}
                </span>
              </div>

              {editingDesglose.advertencia && (
                <div className="rounded-lg bg-amber-100/90 border border-amber-300 px-3 py-2 text-[11px] text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
                  <span>{editingDesglose.advertencia}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 tabular-nums">
                {editingDesglose.largo_mesa_cm ? (
                  <div className="rounded-lg bg-white/80 border border-sky-100 px-2.5 py-1.5">
                    <div className="text-[10px] text-stone-500">Mesa / Isla</div>
                    <div className="font-semibold text-stone-900">
                      {editingDesglose.largo_mesa_cm} cm
                    </div>
                  </div>
                ) : null}
                {editingDesglose.largo_viga_cm ? (
                  <div className="rounded-lg bg-white/80 border border-sky-100 px-2.5 py-1.5">
                    <div className="text-[10px] text-stone-500">Viga</div>
                    <div className="font-semibold text-stone-900">
                      {editingDesglose.largo_viga_cm} cm
                    </div>
                  </div>
                ) : null}
                {editingDesglose.largo_luz_cm ? (
                  <div className="rounded-lg bg-white/80 border border-sky-100 px-2.5 py-1.5">
                    <div className="text-[10px] text-stone-500">Luz LED</div>
                    <div className="font-semibold text-stone-900">
                      {editingDesglose.largo_luz_cm} cm
                    </div>
                  </div>
                ) : null}
                {editingDesglose.largo_cables_cm ? (
                  <div className="rounded-lg bg-white/80 border border-sky-100 px-2.5 py-1.5">
                    <div className="text-[10px] text-stone-500">Cables</div>
                    <div className="font-semibold text-stone-900">
                      {editingDesglose.largo_cables_cm} cm
                    </div>
                  </div>
                ) : null}
                <div className="rounded-lg bg-white/80 border border-sky-100 px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500">Regla horas</div>
                  <div className="font-semibold text-stone-900">
                    {editingDesglose.horas_aplicadas} h
                  </div>
                </div>
              </div>

              {editingDesglose.madera && (
                <div className="text-[11px] text-stone-700 tabular-nums flex flex-wrap justify-between gap-1 border-t border-sky-200/70 pt-2">
                  <span>
                    Madera ({editingDesglose.madera.ancho_cm}×
                    {editingDesglose.madera.espesor_cm}×
                    {editingDesglose.madera.largo_cm} cm)
                  </span>
                  <span className="font-semibold">
                    {formatCLP(editingDesglose.madera.costo_con_iva)} c/IVA
                  </span>
                </div>
              )}

              {editingDesglose.componentes.length > 0 && (
                <div className="space-y-1 border-t border-sky-200/70 pt-2 tabular-nums">
                  {editingDesglose.componentes.map((item, idx) => (
                    <div
                      key={`${item.nombre}-${idx}`}
                      className="flex justify-between gap-2 text-[11px]"
                    >
                      <span className="text-stone-700 truncate">
                        {item.cantidad} {item.unidad} · {item.nombre}
                      </span>
                      <span className="font-medium text-stone-900 shrink-0">
                        {formatCLP(item.subtotal)}
                        {item.fuente_precio === "referencia" &&
                          item.precio_unitario === 0 && (
                            <span className="ml-1 text-[10px] font-normal text-amber-800">
                              (sin precio en catálogo)
                            </span>
                          )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {editingDesglose.detalle_original && (
                <details className="pt-1 border-t border-sky-200/70">
                  <summary className="cursor-pointer text-[11px] font-medium text-sky-900 hover:underline">
                    Ver mensaje original del formulario web
                  </summary>
                  <pre className="mt-1.5 whitespace-pre-wrap rounded-lg bg-white/80 border border-sky-100 p-2.5 text-[11px] text-stone-700 font-sans">
                    {editingDesglose.detalle_original}
                  </pre>
                </details>
              )}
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
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Horas / unidad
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
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Cantidad
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:bg-white transition"
                />
              </div>
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2 flex flex-col justify-center tabular-nums">
                <span className="text-[11px] font-medium text-amber-900">
                  Materiales base / un.
                </span>
                {allowEditMateriales ? (
                  <input
                    type="number"
                    min="0"
                    value={costoMateriales}
                    onChange={(e) =>
                      setCostoMateriales(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-sm font-bold text-stone-950"
                  />
                ) : (
                  <span className="text-base font-bold text-stone-950">
                    {formatCLP(costoMateriales)}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Descuento (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="1"
                  value={descuentoPct}
                  onChange={(e) => setDescuentoPct(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm tabular-nums focus:bg-white transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Embalaje / Envío (CLP)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={costoEnvio}
                  onChange={(e) => setCostoEnvio(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm tabular-nums focus:bg-white transition"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-3 pt-1">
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
            <UiverseSwitch
              checked={extraWifi}
              onChange={setExtraWifi}
              label="Dimmer WiFi"
              badge={`+${formatCLP(extrasCatalog.wifiCost)}`}
            />
            <UiverseSwitch
              checked={extraCct}
              onChange={setExtraCct}
              label="CCT + Control"
              badge={`+${formatCLP(extrasCatalog.cctCost)}`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Notas para el cliente (aparecen en PDF, Correo y WhatsApp)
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
              Resumen de Cobro{liveCalc.cantidad > 1 ? ` (×${liveCalc.cantidad})` : ""}
            </div>
            <div className="flex justify-between text-stone-300">
              <span>Materiales{liveCalc.cantidad > 1 ? ` ×${liveCalc.cantidad}` : ""}</span>
              <span>{formatCLP(liveCalc.materialesUnitario * liveCalc.cantidad)}</span>
            </div>
            <div className="flex justify-between text-stone-300">
              <span>
                Mano de obra ({horas || 0}h{liveCalc.cantidad > 1 ? ` ×${liveCalc.cantidad}` : ""})
              </span>
              <span>{formatCLP(liveCalc.costoManoObra)}</span>
            </div>
            {liveCalc.descuentoPct > 0 && (
              <div className="flex justify-between text-amber-300 text-xs">
                <span>Descuento ({liveCalc.descuentoPct}%)</span>
                <span>−{formatCLP(liveCalc.descuentoMonto)}</span>
              </div>
            )}
            <div className="flex justify-between text-emerald-400 font-medium">
              <span>Ganancia Neta</span>
              <span>{formatCLP(liveCalc.gananciaNeta)}</span>
            </div>
            <div className="pt-2.5 border-t border-stone-800 space-y-1">
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>Neto cuadrado</span>
                <span>{formatCLP(liveCalc.netoCuadrado)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>IVA ({Math.round(config.iva * 100)}%)</span>
                <span>{formatCLP(liveCalc.ivaCuadrado)}</span>
              </div>
              <div className="flex justify-between items-baseline pt-1">
                <span className="text-xs text-stone-300 font-medium">Total con IVA</span>
                <span className="text-2xl font-bold text-amber-400">
                  {formatCLP(liveCalc.precioSugerido)}
                </span>
              </div>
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
                  ? editingEstadoRevision === "por_revisar"
                    ? "Guardar y Marcar Lista"
                    : "Guardar Cambios"
                  : "Guardar Cotización"}
            </UiverseGoldButton>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void downloadQuotePDF(currentPayload, config, componentes)}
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
            {liveWaDirectUrl && (
              <a
                href={liveWaDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#157A42] hover:bg-[#116436] text-white py-2 text-xs font-semibold transition active:scale-[0.98]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Enviar directo al WhatsApp del cliente
              </a>
            )}
            {buildClientEmailMailtoUrl(currentPayload, config, componentes) && (
              <a
                href={buildClientEmailMailtoUrl(currentPayload, config, componentes) || "#"}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-800/90 hover:bg-stone-700 border border-stone-700 text-stone-100 py-2 text-xs font-medium transition active:scale-[0.98]"
              >
                <Mail className="w-3.5 h-3.5 text-sky-400" />
                Responder por Correo
              </a>
            )}
            {descripcion.trim() && (
              <button
                type="button"
                onClick={() =>
                  openConfirmModal({ ...currentPayload, id: editingId ?? undefined })
                }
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-stone-900">
              Cotizaciones ({filteredQuotes.length})
            </h3>
            <div className="inline-flex flex-wrap rounded-full bg-stone-200/70 p-0.5 text-[11px] font-medium gap-0.5">
              {(
                [
                  { id: "todas", label: `Todas (${cotizaciones.length})` },
                  ...(monthKpis.pendingWebCount > 0
                    ? [
                        {
                          id: "por_revisar" as const,
                          label: `Web · Por revisar (${monthKpis.pendingWebCount})`,
                        },
                      ]
                    : []),
                  ...(monthKpis.seguimientoCount > 0
                    ? [
                        {
                          id: "seguimiento" as const,
                          label: `Seguimiento (${monthKpis.seguimientoCount})`,
                        },
                      ]
                    : []),
                  { id: "enviada", label: "Enviadas" },
                  { id: "aprobada", label: "Aprobadas" },
                ] as Array<{ id: FiltroCotizacion; label: string }>
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFiltro(chip.id)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    filtro === chip.id
                      ? chip.id === "por_revisar"
                        ? "bg-amber-400 text-stone-950 font-semibold shadow-xs"
                        : "bg-white text-stone-900 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar cotización o cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => downloadQuotesCSV(filteredQuotes, config, componentes)}
              disabled={filteredQuotes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition cursor-pointer disabled:opacity-40 shrink-0"
              title="Exportar cotizaciones visibles a CSV para Excel"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </button>
          </div>
        </div>

        <div className="lalu-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="bg-[#FAF8F5] border-b border-stone-200 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">Descripción / Proyecto</th>
                  <th className="px-4 py-3">Estado</th>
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
                  const extras = getExtrasCostFromCatalog(
                    componentes,
                    q.extra_wifi,
                    q.extra_cct
                  );
                  const calc = calcCotizacion(
                    q.costo_materiales,
                    q.horas,
                    q.pieza_unica,
                    q.madera_rescatada,
                    config,
                    {
                      cantidad: q.cantidad ?? 1,
                      descuentoPct: q.descuento_pct ?? 0,
                      extraMateriales: extras.totalExtras,
                      costoEnvio: q.costo_envio_embalaje ?? 0,
                    }
                  );

                  const isPendingReview = q.estado_revision === "por_revisar";
                  const isFromWeb = Boolean(q.origen && q.origen !== "manual");
                  const estadoCom: EstadoComercialCotizacion =
                    q.estado_comercial ?? "pendiente";
                  const sentDays =
                    estadoCom === "enviada"
                      ? daysSince(q.enviada_en || q.created_at)
                      : 0;
                  const needsFollowUp = estadoCom === "enviada" && sentDays >= 4;
                  const mailtoUrl = buildClientEmailMailtoUrl(
                    quoteWithNum,
                    config,
                    componentes
                  );
                  const origenLabel =
                    q.origen === "web_correo"
                      ? "Web Correo"
                      : q.origen === "web_prueba"
                        ? "Web Prueba"
                        : "Web WA";

                  const clientMeta = [
                    q.cliente_nombre ? `Cliente: ${q.cliente_nombre}` : "",
                    q.cliente_perfil || "",
                    q.cliente_ciudad || "",
                    q.cliente_telefono || "",
                    q.cliente_correo || "",
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr
                      key={q.id}
                      className={`transition-colors ${
                        isPendingReview
                          ? "bg-amber-50/55 hover:bg-amber-50"
                          : needsFollowUp
                            ? "bg-sky-50/40 hover:bg-sky-50/70"
                            : "hover:bg-[#FAF8F5]/80"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-200/80 text-stone-700 tabular-nums">
                            {formatQuoteNumber(displayNum)}
                          </span>
                          {isPendingReview && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/90 text-stone-950">
                              <Globe className="w-3 h-3" />
                              Web · Por revisar
                            </span>
                          )}
                          {isFromWeb && !isPendingReview && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                              <Globe className="w-2.5 h-2.5" />
                              {origenLabel}
                            </span>
                          )}
                          <span className="font-medium text-stone-900">
                            {q.descripcion}
                            {calc.cantidad > 1 ? ` (×${calc.cantidad})` : ""}
                          </span>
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
                          {q.extra_wifi && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-medium">
                              WiFi
                            </span>
                          )}
                          {q.extra_cct && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-medium">
                              CCT
                            </span>
                          )}
                          {calc.descuentoPct > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 font-medium">
                              −{calc.descuentoPct}%
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <select
                            value={estadoCom}
                            onChange={(e) => {
                              const nextSt = e.target.value as EstadoComercialCotizacion;
                              void updateCotizacion(q.id, {
                                estado_comercial: nextSt,
                                ...(nextSt === "enviada" && !q.enviada_en
                                  ? { enviada_en: new Date().toISOString() }
                                  : {}),
                              });
                            }}
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border cursor-pointer ${ESTADO_COMERCIAL_STYLE[estadoCom]}`}
                          >
                            {(
                              Object.keys(
                                ESTADO_COMERCIAL_LABEL
                              ) as EstadoComercialCotizacion[]
                            ).map((st) => (
                              <option key={st} value={st}>
                                {ESTADO_COMERCIAL_LABEL[st]}
                              </option>
                            ))}
                          </select>
                          {needsFollowUp && (
                            <button
                              type="button"
                              onClick={() => void sendFollowUp(q, displayNum)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-800 hover:underline cursor-pointer"
                              title="Enviar recordatorio amable de seguimiento"
                            >
                              <Clock className="w-3 h-3" />
                              {copiedId === `fu-${q.id}`
                                ? "¡Copiado!"
                                : `Seguir (${sentDays}d)`}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-stone-600">
                        {formatCLP(calc.materialesUnitario * calc.cantidad)}
                      </td>
                      <td className="px-4 py-3 text-right text-stone-600">
                        {q.horas * calc.cantidad}h
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-700 font-medium">
                        {formatCLP(calc.gananciaNeta)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-stone-900">
                        {formatCLP(calc.precioSugerido)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isPendingReview && (
                            <>
                              <button
                                type="button"
                                onClick={() => loadQuoteToForm(quoteWithNum, displayNum, "edit")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-[11px] font-bold transition active:scale-[0.98] cursor-pointer"
                                title="Abrir para revisar medidas y precios estimados"
                              >
                                Revisar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleMarkReady(q, displayNum)}
                                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                                title="Marcar como lista"
                              >
                                <CheckCheck className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {estadoCom !== "aprobada" && (
                            <button
                              type="button"
                              onClick={() => openConfirmModal(quoteWithNum)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold transition active:scale-[0.98] cursor-pointer"
                              title="Confirmar pedido y agregar a Lista de Espera"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirmar
                            </button>
                          )}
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
                            onClick={() => {
                              void downloadQuotePDF(quoteWithNum, config, componentes);
                              void markQuoteAsSentIfNeeded(q);
                            }}
                            className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 transition cursor-pointer"
                            title="Descargar PDF con logo y datos bancarios"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          {mailtoUrl && (
                            <a
                              href={mailtoUrl}
                              onClick={() => void markQuoteAsSentIfNeeded(q)}
                              className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-50 transition"
                              title={`Responder por correo a ${q.cliente_correo}`}
                            >
                              <Mail className="w-4 h-4" />
                            </a>
                          )}
                          {q.cliente_telefono &&
                          buildClientWhatsAppUrl(q.cliente_telefono, "hola") ? (
                            <button
                              type="button"
                              onClick={() =>
                                sendWhatsAppDirect(
                                  quoteWithNum,
                                  q.cliente_telefono || "",
                                  q
                                )
                              }
                              className="p-1.5 rounded-lg text-[#157A42] hover:bg-emerald-50 transition cursor-pointer"
                              title="Abrir WhatsApp del cliente con la cotización"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => copyWhatsApp(q.id, quoteWithNum, q)}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                              title="Copiar resumen para WhatsApp"
                            >
                              {copiedId === q.id ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <MessageCircle className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <ConfirmDeleteButton
                            onConfirm={() => deleteCotizacion(q.id)}
                            title="Eliminar cotización"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredQuotes.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-stone-400">
                      No hay cotizaciones en esta vista.
                    </td>
                  </tr>
                )}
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
                  {confirmDraft.descripcion} · Total{" "}
                  {formatCLP(confirmDraft.precio_sugerido)}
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
                    Correo
                  </label>
                  <input
                    type="email"
                    value={confirmDraft.correo}
                    onChange={(e) =>
                      setConfirmDraft({ ...confirmDraft, correo: e.target.value })
                    }
                    placeholder="cliente@correo.cl"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={confirmDraft.ciudad}
                    onChange={(e) =>
                      setConfirmDraft({ ...confirmDraft, ciudad: e.target.value })
                    }
                    placeholder="Ej: Santiago"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Entrega estimada
                  </label>
                  <input
                    type="date"
                    value={confirmDraft.fecha_entrega_estimada}
                    onChange={(e) =>
                      setConfirmDraft({
                        ...confirmDraft,
                        fecha_entrega_estimada: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Instagram (opcional)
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
