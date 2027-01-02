"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  MessageCircle,
  Check,
  Phone,
  AtSign,
  Edit2,
  BellRing,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Truck,
  Download,
  PackageMinus,
  CalendarClock,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCLP } from "@/lib/calculations";
import {
  buildClientWhatsAppUrl,
  buildWhatsAppDepositReminder,
  buildWhatsAppFinalBalanceReminder,
  buildWhatsAppStarkenDispatchMessage,
  buildWhatsAppWoodClientMessage,
  copyTextSafely,
  downloadOrdersCSV,
} from "@/lib/export";
import type { ClienteMadera, EstadoPedidoMadera } from "@/lib/types";
import { ConfirmDeleteButton } from "./ui/ConfirmDeleteButton";

const ESTADOS: EstadoPedidoMadera[] = [
  "Por cotizar",
  "Aprobado",
  "En fabricación",
  "Entregado",
];

const ESTADO_STYLE: Record<EstadoPedidoMadera, string> = {
  "Por cotizar": "bg-stone-100 text-stone-700 border-stone-200",
  Aprobado: "bg-amber-50 text-amber-800 border-amber-200",
  "En fabricación": "bg-blue-50 text-blue-700 border-blue-200",
  Entregado: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

type QuickFilter = "Todos" | "Falta 50% Abono" | "Falta 50% Saldo" | EstadoPedidoMadera;

export function ClientesMaderaView() {
  const {
    clientesMadera,
    cotizaciones,
    lamparas,
    componentes,
    updateComponente,
    addClienteMadera,
    updateClienteMadera,
    deleteClienteMadera,
  } = useStore();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("Todos");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [starkenDrafts, setStarkenDrafts] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    nombre: "",
    telefono: "",
    correo: "",
    ciudad: "",
    instagram: "",
    tipo_madera: "",
    medidas: "",
    costo_calculado: "0",
    precio_cotizado: "0",
    abono: "0",
    estado: "Aprobado" as EstadoPedidoMadera,
    fecha_entrega_estimada: "",
    starken_codigo: "",
    notas: "",
  });

  // Ordenar activos por orden de llegada (FIFO para lista de espera)
  const queueIndexMap = useMemo(() => {
    const active = [...clientesMadera]
      .filter((c) => c.estado !== "Entregado" && c.estado !== "Por cotizar")
      .reverse();
    const map = new Map<string, number>();
    active.forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }, [clientesMadera]);

  const metrics = useMemo(() => {
    const activos = clientesMadera.filter((c) => c.estado !== "Entregado");
    const faltaAbono50 = activos.filter(
      (c) => c.estado !== "Por cotizar" && c.precio_cotizado > 0 && c.abono <= 0
    );
    const faltaSaldoFinal = activos.filter(
      (c) => c.precio_cotizado > 0 && c.abono > 0 && c.abono < c.precio_cotizado
    );
    const montoFaltaAbono = faltaAbono50.reduce(
      (acc, c) => acc + Math.round(c.precio_cotizado / 2),
      0
    );
    const saldoTotalPorCobrar = activos.reduce(
      (acc, c) => acc + Math.max(0, c.precio_cotizado - c.abono),
      0
    );
    return {
      enCola: activos.filter((c) => c.estado !== "Por cotizar").length,
      faltaAbonoCount: faltaAbono50.length,
      faltaSaldoCount: faltaSaldoFinal.length,
      montoFaltaAbono,
      saldoTotalPorCobrar,
    };
  }, [clientesMadera]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientesMadera.filter((c) => {
      if (filter === "Falta 50% Abono") {
        if (!(c.estado !== "Entregado" && c.estado !== "Por cotizar" && c.precio_cotizado > 0 && c.abono <= 0)) {
          return false;
        }
      } else if (filter === "Falta 50% Saldo") {
        if (!(c.estado !== "Entregado" && c.precio_cotizado > 0 && c.abono > 0 && c.abono < c.precio_cotizado)) {
          return false;
        }
      } else if (filter !== "Todos" && c.estado !== filter) {
        return false;
      }

      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.instagram.toLowerCase().includes(q) ||
        c.tipo_madera.toLowerCase().includes(q)
      );
    });
  }, [clientesMadera, search, filter]);

  const resetForm = () => {
    setForm({
      nombre: "",
      telefono: "",
      correo: "",
      ciudad: "",
      instagram: "",
      tipo_madera: "",
      medidas: "",
      costo_calculado: "0",
      precio_cotizado: "0",
      abono: "0",
      estado: "Aprobado",
      fecha_entrega_estimada: "",
      starken_codigo: "",
      notas: "",
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const payload = {
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim(),
      correo: form.correo.trim(),
      ciudad: form.ciudad.trim(),
      instagram: form.instagram.trim(),
      tipo_madera: form.tipo_madera.trim(),
      medidas: form.medidas.trim(),
      costo_calculado: Number(form.costo_calculado) || 0,
      precio_cotizado: Number(form.precio_cotizado) || 0,
      abono: Number(form.abono) || 0,
      estado: form.estado,
      fecha_entrega_estimada: form.fecha_entrega_estimada || null,
      starken_codigo: form.starken_codigo.trim(),
      notas: form.notas.trim(),
    };

    if (editingId) {
      await updateClienteMadera(editingId, payload);
    } else {
      await addClienteMadera({ ...payload, stock_descontado: false });
    }
    resetForm();
  };

  const startEdit = (c: ClienteMadera) => {
    setForm({
      nombre: c.nombre,
      telefono: c.telefono,
      correo: c.correo || "",
      ciudad: c.ciudad || "",
      instagram: c.instagram,
      tipo_madera: c.tipo_madera,
      medidas: c.medidas,
      costo_calculado: String(c.costo_calculado),
      precio_cotizado: String(c.precio_cotizado),
      abono: String(c.abono),
      estado: c.estado,
      fecha_entrega_estimada: c.fecha_entrega_estimada || "",
      starken_codigo: c.starken_codigo || "",
      notas: c.notas,
    });
    setEditingId(c.id);
    setShowForm(true);
  };

  const normText = (s: string) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/(\d)\s+([a-z])/g, "$1$2")
      .trim();

  const deductStockForOrder = async (c: ClienteMadera) => {
    const linkedQuote = c.cotizacion_id
      ? cotizaciones.find((q) => q.id === c.cotizacion_id)
      : undefined;
    const qty = Math.max(1, linkedQuote?.cantidad ?? 1);
    const linkedLampara = linkedQuote?.lampara_id
      ? lamparas.find((l) => l.id === linkedQuote.lampara_id)
      : undefined;

    const toDeduct: Array<{ nombre: string; cantidad: number }> = [];
    if (linkedQuote?.desglose_calculo?.componentes?.length) {
      for (const item of linkedQuote.desglose_calculo.componentes) {
        toDeduct.push({ nombre: item.nombre, cantidad: item.cantidad * qty });
      }
    } else if (linkedLampara?.items?.length) {
      for (const item of linkedLampara.items) {
        toDeduct.push({ nombre: item.nombre, cantidad: item.cantidad * qty });
      }
    }

    if (toDeduct.length === 0) {
      setActionNotice("Este pedido no tiene receta vinculada para descontar stock.");
      setTimeout(() => setActionNotice(null), 3500);
      return;
    }

    let updatedCount = 0;
    for (const d of toDeduct) {
      const target = normText(d.nombre);
      const comp = componentes.find(
        (x) =>
          normText(x.nombre) === target ||
          (target.length >= 6 &&
            (normText(x.nombre).includes(target) || target.includes(normText(x.nombre))))
      );
      if (!comp) continue;
      const nextStock = Math.max(0, Math.round((Number(comp.stock) - d.cantidad) * 100) / 100);
      await updateComponente(comp.id, { stock: nextStock });
      updatedCount++;
    }

    await updateClienteMadera(c.id, { stock_descontado: true });
    setActionNotice(
      `Stock descontado en ${updatedCount} componente(s) para ${c.nombre}.`
    );
    setTimeout(() => setActionNotice(null), 4000);
  };

  const getDeliveryUrgency = (c: ClienteMadera) => {
    if (!c.fecha_entrega_estimada || c.estado === "Entregado") return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${c.fecha_entrega_estimada}T00:00:00`);
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diffDays < 0) {
      return {
        label: `Atrasado ${Math.abs(diffDays)}d`,
        className: "bg-red-100 text-red-800 border-red-200",
      };
    }
    if (diffDays === 0) {
      return {
        label: "Entrega hoy",
        className: "bg-amber-200 text-amber-950 border-amber-300",
      };
    }
    if (diffDays <= 3) {
      return {
        label: `Entrega en ${diffDays}d`,
        className: "bg-amber-50 text-amber-900 border-amber-200",
      };
    }
    return {
      label: `Entrega ${c.fecha_entrega_estimada}`,
      className: "bg-stone-100 text-stone-600 border-stone-200",
    };
  };

  const sendOrCopyWhatsApp = async (key: string, phone: string, text: string) => {
    const waUrl = buildClientWhatsAppUrl(phone, text);
    if (waUrl) {
      window.open(waUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const log50PercentDeposit = async (c: ClienteMadera) => {
    const abono50 = Math.round(c.precio_cotizado / 2);
    await updateClienteMadera(c.id, {
      abono: abono50,
      estado: c.estado === "Por cotizar" || c.estado === "Aprobado" ? "En fabricación" : c.estado,
    });
  };

  const logFinalBalance = async (c: ClienteMadera) => {
    await updateClienteMadera(c.id, {
      abono: c.precio_cotizado,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Lista de Espera y Cobros (50 / 50)
          </h2>
          <p className="text-sm text-stone-500">
            Controla tu fila de producción, registra el 50% de abono inicial y envía recordatorios amables del 50% restante.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => downloadOrdersCSV(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-3 py-2.5 text-xs font-medium text-stone-700 transition cursor-pointer disabled:opacity-40"
            title="Exportar pedidos visibles a CSV para Excel"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>
          <button
            onClick={() => {
              if (showForm) resetForm();
              else setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2.5 text-xs font-semibold transition active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Pedido Manual
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {actionNotice}
        </div>
      )}

      {/* Recordatorios de cobro accionables */}
      {(metrics.faltaAbonoCount > 0 || metrics.faltaSaldoCount > 0) && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-950">
            <BellRing className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Recordatorios de cobro:</strong>{" "}
              {metrics.faltaAbonoCount > 0 && (
                <span>
                  {metrics.faltaAbonoCount} esperando 50% de abono inicial
                  {metrics.faltaSaldoCount > 0 ? " · " : ""}
                </span>
              )}
              {metrics.faltaSaldoCount > 0 && (
                <span>{metrics.faltaSaldoCount} con 50% saldo restante pendiente</span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {metrics.faltaAbonoCount > 0 && (
              <button
                type="button"
                onClick={() => setFilter("Falta 50% Abono")}
                className="px-3 py-1 rounded-full bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold transition cursor-pointer"
              >
                Ver falta 50% abono
              </button>
            )}
            {metrics.faltaSaldoCount > 0 && (
              <button
                type="button"
                onClick={() => setFilter("Falta 50% Saldo")}
                className="px-3 py-1 rounded-full bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold transition cursor-pointer"
              >
                Ver falta 50% saldo
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPIs de flujo de caja */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="lalu-card p-5">
          <div className="text-xs font-medium text-stone-500">En Lista de Espera / Taller</div>
          <div className="text-2xl font-bold text-stone-950 mt-1">{metrics.enCola}</div>
        </div>
        <div className="lalu-card p-5">
          <div className="text-xs font-medium text-stone-500">Abonos 50% por Recibir</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {formatCLP(metrics.montoFaltaAbono)}
          </div>
        </div>
        <div className="lalu-card p-5">
          <div className="text-xs font-medium text-stone-500">Saldo Total por Cobrar</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {formatCLP(metrics.saldoTotalPorCobrar)}
          </div>
        </div>
      </div>

      {/* Formulario crear/editar */}
      {showForm && (
        <form onSubmit={handleSubmit} className="lalu-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-stone-900">
            {editingId ? "Editar Cliente / Pedido" : "Registrar Cliente en Lista de Espera"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Nombre del Cliente *
              </label>
              <input
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej: Camila Soto"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Teléfono</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="+56 9 1234 5678"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Instagram</label>
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                placeholder="@cliente"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Correo</label>
              <input
                type="email"
                value={form.correo}
                onChange={(e) => setForm({ ...form, correo: e.target.value })}
                placeholder="cliente@correo.cl"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Ciudad</label>
              <input
                type="text"
                value={form.ciudad}
                onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                placeholder="Ej: Santiago"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Entrega estimada
              </label>
              <input
                type="date"
                value={form.fecha_entrega_estimada}
                onChange={(e) =>
                  setForm({ ...form, fecha_entrega_estimada: e.target.value })
                }
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                N° seguimiento Starken
              </label>
              <input
                type="text"
                value={form.starken_codigo}
                onChange={(e) => setForm({ ...form, starken_codigo: e.target.value })}
                placeholder="Ej: 123456789"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Lámpara / Producto
              </label>
              <input
                type="text"
                value={form.tipo_madera}
                onChange={(e) => setForm({ ...form, tipo_madera: e.target.value })}
                placeholder="Ej: Lámpara Colgante 1,50m"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Detalle del pedido / Medidas
              </label>
              <input
                type="text"
                value={form.medidas}
                onChange={(e) => setForm({ ...form, medidas: e.target.value })}
                placeholder="Ej: Luz cálida 3000K, tensores negros, 1,50m"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Precio Total (CLP)
              </label>
              <input
                type="number"
                value={form.precio_cotizado}
                onChange={(e) => setForm({ ...form, precio_cotizado: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Abono Recibido (CLP)
              </label>
              <input
                type="number"
                value={form.abono}
                onChange={(e) => setForm({ ...form, abono: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Estado</label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({ ...form, estado: e.target.value as EstadoPedidoMadera })
                }
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              >
                {ESTADOS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-stone-700 mb-1">Notas</label>
              <input
                type="text"
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                placeholder="Fecha estimada de entrega, despacho, detalles especiales..."
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              {editingId ? "Guardar Cambios" : "Guardar en Lista"}
            </button>
          </div>
        </form>
      )}

      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar cliente, @instagram o lámpara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap rounded-xl border border-stone-200 bg-white p-1 gap-1">
          {(["Todos", "Falta 50% Abono", "Falta 50% Saldo", ...ESTADOS] as QuickFilter[]).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  filter === tab
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>
      </div>

      {/* Lista de tarjetas de producción y cobro */}
      {filtered.length === 0 ? (
        <div className="lalu-card p-10 text-center text-sm text-stone-400">
          No hay pedidos en esta vista. Confirma una cotización desde <strong>3. Cotizador</strong> o crea un pedido manual.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => {
            const total = c.precio_cotizado;
            const saldo = Math.max(0, total - c.abono);
            const abono50 = Math.round(total / 2);
            const pct = total > 0 ? Math.min(100, Math.round((c.abono / total) * 100)) : 0;
            const queuePos = queueIndexMap.get(c.id);

            const needsInitial50 = total > 0 && c.abono <= 0 && c.estado !== "Entregado";
            const needsFinal50 = total > 0 && c.abono > 0 && saldo > 0 && c.estado !== "Entregado";
            const fullyPaid = total > 0 && saldo === 0;

            return (
              <div
                key={c.id}
                className="lalu-card p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {queuePos && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-900 text-amber-300 text-[10px] font-bold tabular-nums">
                            <Clock className="w-3 h-3" />#{queuePos} en espera
                          </span>
                        )}
                        <h4 className="font-bold text-stone-950 text-base truncate">
                          {c.nombre}
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-1">
                        {c.telefono && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {c.telefono}
                          </span>
                        )}
                        {c.correo && (
                          <a
                            href={`mailto:${c.correo}`}
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                          >
                            <Mail className="w-3 h-3" /> {c.correo}
                          </a>
                        )}
                        {c.ciudad && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {c.ciudad}
                          </span>
                        )}
                        {c.instagram && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AtSign className="w-3 h-3" /> {c.instagram}
                          </span>
                        )}
                      </div>
                      {(() => {
                        const urgency = getDeliveryUrgency(c);
                        if (!urgency) return null;
                        return (
                          <span
                            className={`mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${urgency.className}`}
                          >
                            <CalendarClock className="w-3 h-3" />
                            {urgency.label}
                          </span>
                        );
                      })()}
                    </div>

                    <select
                      value={c.estado}
                      onChange={(e) =>
                        updateClienteMadera(c.id, {
                          estado: e.target.value as EstadoPedidoMadera,
                        })
                      }
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border shrink-0 cursor-pointer ${
                        ESTADO_STYLE[c.estado]
                      }`}
                    >
                      {ESTADOS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-stone-200/70 text-xs space-y-1">
                    <div>
                      <span className="font-semibold text-stone-700">Lámpara:</span>{" "}
                      <span className="text-stone-900">{c.tipo_madera || "—"}</span>
                    </div>
                    {c.medidas && (
                      <div>
                        <span className="font-semibold text-stone-700">Detalle:</span>{" "}
                        <span className="text-stone-700">{c.medidas}</span>
                      </div>
                    )}
                    {c.notas && c.notas !== c.medidas && (
                      <div className="text-stone-500 pt-0.5 italic">{c.notas}</div>
                    )}
                  </div>

                  {/* Barra de avance de pago 50% / 50% */}
                  <div className="space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-600">
                        {fullyPaid
                          ? "Pagado 100%"
                          : needsInitial50
                          ? `Falta 50% abono (${formatCLP(abono50)})`
                          : `Abonado ${pct}% · Resta ${formatCLP(saldo)}`}
                      </span>
                      <span className="font-bold text-stone-900">{formatCLP(total)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          fullyPaid
                            ? "bg-emerald-500"
                            : c.abono > 0
                            ? "bg-amber-500"
                            : "bg-stone-300"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {/* Seguimiento Starken + descuento opcional de stock */}
                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <Truck className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="N° orden Starken"
                        value={starkenDrafts[c.id] ?? c.starken_codigo ?? ""}
                        onChange={(e) =>
                          setStarkenDrafts((prev) => ({
                            ...prev,
                            [c.id]: e.target.value,
                          }))
                        }
                        onBlur={() => {
                          const nextVal = (starkenDrafts[c.id] ?? c.starken_codigo ?? "").trim();
                          if (nextVal !== (c.starken_codigo ?? "").trim()) {
                            void updateClienteMadera(c.id, { starken_codigo: nextVal });
                          }
                        }}
                        className="flex-1 min-w-0 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] tabular-nums"
                      />
                      {(starkenDrafts[c.id] ?? c.starken_codigo ?? "").trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            const code = (starkenDrafts[c.id] ?? c.starken_codigo ?? "").trim();
                            void updateClienteMadera(c.id, { starken_codigo: code });
                            void sendOrCopyWhatsApp(
                              `stk-${c.id}`,
                              c.telefono,
                              buildWhatsAppStarkenDispatchMessage({
                                ...c,
                                starken_codigo: code,
                              })
                            );
                          }}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-semibold cursor-pointer"
                          title="Enviar código Starken por WhatsApp"
                        >
                          {copiedKey === `stk-${c.id}` ? "Copiado" : "Avisar Starken"}
                        </button>
                      )}
                    </div>

                    {c.estado === "En fabricación" && !c.stock_descontado && (
                      <button
                        type="button"
                        onClick={() => void deductStockForOrder(c)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-medium cursor-pointer"
                        title="Descontar los componentes usados desde tu inventario"
                      >
                        <PackageMinus className="w-3.5 h-3.5" />
                        Descontar stock
                      </button>
                    )}
                    {c.stock_descontado && (
                      <span className="shrink-0 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Stock descontado
                      </span>
                    )}
                  </div>
                </div>

                {/* Acciones rápidas de cobro 50/50 + recordatorio WA */}
                <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {needsInitial50 && (
                      <>
                        <button
                          type="button"
                          onClick={() => void log50PercentDeposit(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition active:scale-[0.98] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                          Registrar 50% Abono
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sendOrCopyWhatsApp(
                              `dep-${c.id}`,
                              c.telefono,
                              buildWhatsAppDepositReminder(c)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-medium transition cursor-pointer"
                          title={
                            c.telefono
                              ? "Abrir WhatsApp del cliente con recordatorio de 50%"
                              : "Sin teléfono guardado: copiará el mensaje"
                          }
                        >
                          {copiedKey === `dep-${c.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Copiado
                            </>
                          ) : (
                            <>
                              <MessageCircle className="w-3.5 h-3.5" /> Recordar 50%
                            </>
                          )}
                        </button>
                      </>
                    )}

                    {needsFinal50 && (
                      <>
                        <button
                          type="button"
                          onClick={() => void logFinalBalance(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition active:scale-[0.98] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Cobrar 50% Restante
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sendOrCopyWhatsApp(
                              `bal-${c.id}`,
                              c.telefono,
                              buildWhatsAppFinalBalanceReminder(c)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-medium transition cursor-pointer"
                          title={
                            c.telefono
                              ? "Abrir WhatsApp del cliente con recordatorio del 50% restante"
                              : "Sin teléfono guardado: copiará el mensaje"
                          }
                        >
                          {copiedKey === `bal-${c.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Copiado
                            </>
                          ) : (
                            <>
                              <MessageCircle className="w-3.5 h-3.5" /> Recordar Saldo
                            </>
                          )}
                        </button>
                      </>
                    )}

                    {fullyPaid && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Pagado 100%
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        sendOrCopyWhatsApp(
                          `sum-${c.id}`,
                          c.telefono,
                          buildWhatsAppWoodClientMessage(c)
                        )
                      }
                      className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                      title={
                        c.telefono
                          ? "Enviar estado por WhatsApp al cliente"
                          : "Copiar estado completo para WhatsApp"
                      }
                    >
                      {copiedKey === `sum-${c.id}` ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <MessageCircle className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                      title="Editar"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <ConfirmDeleteButton
                      onConfirm={() => deleteClienteMadera(c.id)}
                      title="Eliminar pedido"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
