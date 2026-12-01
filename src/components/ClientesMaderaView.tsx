"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  MessageCircle,
  Check,
  Phone,
  AtSign,
  Edit2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCLP } from "@/lib/calculations";
import { buildWhatsAppWoodClientMessage } from "@/lib/export";
import type { ClienteMadera, EstadoPedidoMadera } from "@/lib/types";

interface ClientesMaderaViewProps {
  incomingPrefill: {
    tipo_madera: string;
    medidas: string;
    costo_calculado: number;
  } | null;
  onClearIncomingPrefill: () => void;
}

const ESTADOS: EstadoPedidoMadera[] = [
  "Por cotizar",
  "Aprobado",
  "En fabricación",
  "Entregado",
];

const ESTADO_STYLE: Record<EstadoPedidoMadera, string> = {
  "Por cotizar": "bg-stone-100 text-stone-700 border-stone-200",
  Aprobado: "bg-blue-50 text-blue-700 border-blue-200",
  "En fabricación": "bg-amber-50 text-amber-800 border-amber-200",
  Entregado: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export function ClientesMaderaView({
  incomingPrefill,
  onClearIncomingPrefill,
}: ClientesMaderaViewProps) {
  const {
    clientesMadera,
    addClienteMadera,
    updateClienteMadera,
    deleteClienteMadera,
  } = useStore();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<"Todos" | EstadoPedidoMadera>("Todos");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    nombre: "",
    telefono: "",
    instagram: "",
    tipo_madera: "",
    medidas: "",
    costo_calculado: "0",
    precio_cotizado: "0",
    abono: "0",
    estado: "Por cotizar" as EstadoPedidoMadera,
    notas: "",
  });

  useEffect(() => {
    if (incomingPrefill) {
      setForm((prev) => ({
        ...prev,
        tipo_madera: incomingPrefill.tipo_madera,
        medidas: incomingPrefill.medidas,
        costo_calculado: String(incomingPrefill.costo_calculado),
      }));
      setShowForm(true);
      setEditingId(null);
      onClearIncomingPrefill();
    }
  }, [incomingPrefill, onClearIncomingPrefill]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientesMadera.filter((c) => {
      if (estadoFilter !== "Todos" && c.estado !== estadoFilter) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.instagram.toLowerCase().includes(q) ||
        c.tipo_madera.toLowerCase().includes(q)
      );
    });
  }, [clientesMadera, search, estadoFilter]);

  const totales = useMemo(() => {
    const activos = clientesMadera.filter((c) => c.estado !== "Entregado");
    const saldoPorCobrar = activos.reduce(
      (acc, c) => acc + Math.max(0, c.precio_cotizado - c.abono),
      0
    );
    const enFabricacion = clientesMadera.filter((c) => c.estado === "En fabricación").length;
    return { total: clientesMadera.length, enFabricacion, saldoPorCobrar };
  }, [clientesMadera]);

  const resetForm = () => {
    setForm({
      nombre: "",
      telefono: "",
      instagram: "",
      tipo_madera: "",
      medidas: "",
      costo_calculado: "0",
      precio_cotizado: "0",
      abono: "0",
      estado: "Por cotizar",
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
      instagram: form.instagram.trim(),
      tipo_madera: form.tipo_madera.trim(),
      medidas: form.medidas.trim(),
      costo_calculado: Number(form.costo_calculado) || 0,
      precio_cotizado: Number(form.precio_cotizado) || 0,
      abono: Number(form.abono) || 0,
      estado: form.estado,
      notas: form.notas.trim(),
    };

    if (editingId) {
      await updateClienteMadera(editingId, payload);
    } else {
      await addClienteMadera(payload);
    }
    resetForm();
  };

  const startEdit = (c: ClienteMadera) => {
    setForm({
      nombre: c.nombre,
      telefono: c.telefono,
      instagram: c.instagram,
      tipo_madera: c.tipo_madera,
      medidas: c.medidas,
      costo_calculado: String(c.costo_calculado),
      precio_cotizado: String(c.precio_cotizado),
      abono: String(c.abono),
      estado: c.estado,
      notas: c.notas,
    });
    setEditingId(c.id);
    setShowForm(true);
  };

  const copyWhatsApp = async (c: ClienteMadera) => {
    const text = buildWhatsAppWoodClientMessage(c);
    await navigator.clipboard.writeText(text);
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Clientes de Madera a Pedido</h2>
          <p className="text-sm text-stone-500">
            Seguimiento de medidas, costos, abonos, saldos y estado de fabricación.
          </p>
        </div>
        <button
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Pedido de Cliente
        </button>
      </div>

      {/* KPIs rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="text-xs text-stone-500">Total Pedidos</div>
          <div className="text-2xl font-bold text-stone-900 mt-1">{totales.total}</div>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="text-xs text-stone-500">En Fabricación</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{totales.enFabricacion}</div>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <div className="text-xs text-stone-500">Saldo Pendiente por Cobrar</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {formatCLP(totales.saldoPorCobrar)}
          </div>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold text-stone-900">
            {editingId ? "Editar Pedido de Cliente" : "Registrar Pedido de Madera"}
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
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Teléfono</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="+56 9 1234 5678"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Instagram</label>
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                placeholder="@cliente"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Tipo de Madera
              </label>
              <input
                type="text"
                value={form.tipo_madera}
                onChange={(e) => setForm({ ...form, tipo_madera: e.target.value })}
                placeholder="Ej: Lenga / Pino cepillado"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Medidas / Cortes solicitados
              </label>
              <input
                type="text"
                value={form.medidas}
                onChange={(e) => setForm({ ...form, medidas: e.target.value })}
                placeholder="Ej: 2 tablas 4 x 20 x 150 cm"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Costo Calculado (CLP)
              </label>
              <input
                type="number"
                value={form.costo_calculado}
                onChange={(e) => setForm({ ...form, costo_calculado: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Precio Cotizado (CLP)
              </label>
              <input
                type="number"
                value={form.precio_cotizado}
                onChange={(e) => setForm({ ...form, precio_cotizado: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold"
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
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Estado</label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({ ...form, estado: e.target.value as EstadoPedidoMadera })
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {ESTADOS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">Notas</label>
              <input
                type="text"
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                placeholder="Acabado, fecha de entrega comprometida, despacho..."
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium cursor-pointer"
            >
              {editingId ? "Guardar Cambios" : "Guardar Pedido"}
            </button>
          </div>
        </form>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar cliente, @instagram o tipo de madera..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap rounded-xl border border-stone-200 bg-white p-1 gap-1">
          {(["Todos", ...ESTADOS] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setEstadoFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                estadoFilter === tab
                  ? "bg-stone-900 text-white"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de tarjetas */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-stone-400">
          No hay pedidos de madera registrados. Crea uno con el botón &ldquo;Nuevo Pedido de Cliente&rdquo; o desde la Calculadora de Madera.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => {
            const saldo = Math.max(0, c.precio_cotizado - c.abono);
            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-stone-900 text-base">{c.nombre}</h4>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-0.5">
                        {c.telefono && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {c.telefono}
                          </span>
                        )}
                        {c.instagram && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AtSign className="w-3 h-3" /> {c.instagram}
                          </span>
                        )}
                      </div>
                    </div>

                    <select
                      value={c.estado}
                      onChange={(e) =>
                        updateClienteMadera(c.id, {
                          estado: e.target.value as EstadoPedidoMadera,
                        })
                      }
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${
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

                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-100 text-xs space-y-1">
                    <div>
                      <span className="font-semibold text-stone-700">Madera:</span>{" "}
                      <span className="text-stone-800">{c.tipo_madera || "—"}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-stone-700">Medidas:</span>{" "}
                      <span className="text-stone-800">{c.medidas || "—"}</span>
                    </div>
                    {c.notas && (
                      <div className="text-stone-500 pt-1 italic">{c.notas}</div>
                    )}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <div className="text-stone-400">Costo</div>
                      <div className="font-medium text-stone-700">
                        {formatCLP(c.costo_calculado)}
                      </div>
                    </div>
                    <div>
                      <div className="text-stone-400">Cotizado</div>
                      <div className="font-bold text-stone-900">
                        {formatCLP(c.precio_cotizado)}
                      </div>
                    </div>
                    <div>
                      <div className="text-stone-400">Abono</div>
                      <div className="font-medium text-emerald-700">{formatCLP(c.abono)}</div>
                    </div>
                    <div>
                      <div className="text-stone-400">Saldo</div>
                      <div className="font-bold text-amber-700">{formatCLP(saldo)}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => copyWhatsApp(c)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium cursor-pointer"
                    >
                      {copiedId === c.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copiado
                        </>
                      ) : (
                        <>
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 cursor-pointer"
                      title="Editar"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteClienteMadera(c.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
