"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Save,
  ArrowRight,
  LampCeiling,
  CheckCircle2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCLP } from "@/lib/calculations";
import type { Lampara, LamparaItem, PiezaMadera } from "@/lib/types";
import { UiverseGoldButton } from "./ui/UiverseControls";
import { ConfirmDeleteButton } from "./ui/ConfirmDeleteButton";

interface LamparaBuilderViewProps {
  items: LamparaItem[];
  setItems: React.Dispatch<React.SetStateAction<LamparaItem[]>>;
  piezasMadera: PiezaMadera[];
  setPiezasMadera: React.Dispatch<React.SetStateAction<PiezaMadera[]>>;
  onSendToCotizador: (prefill: {
    descripcion: string;
    costo_materiales: number;
    lampara_id?: string;
    notas: string;
  }) => void;
}

export function LamparaBuilderView({
  items,
  setItems,
  piezasMadera,
  setPiezasMadera,
  onSendToCotizador,
}: LamparaBuilderViewProps) {
  const {
    componentes,
    lamparas,
    addLampara,
    updateLampara,
    deleteLampara,
  } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [notas, setNotas] = useState("");

  const [selectedCompId, setSelectedCompId] = useState("");
  const [compQty, setCompQty] = useState("1");

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const totalComponentes = items.reduce((acc, i) => acc + i.subtotal, 0);
  const totalMadera = piezasMadera.reduce((acc, p) => acc + p.costo_con_iva, 0);
  const totalMateriales = totalComponentes + totalMadera;

  const handleAddComponent = () => {
    const comp = componentes.find((c) => c.id === selectedCompId);
    if (!comp) return;
    const qty = Math.max(0.1, Number(compQty) || 1);
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        componente_id: comp.id,
        nombre: comp.nombre,
        categoria: comp.categoria,
        precio_unitario: comp.precio_unitario,
        cantidad: qty,
        subtotal: comp.precio_unitario * qty,
      },
    ]);
    setSelectedCompId("");
    setCompQty("1");
  };

  const updateItemQty = (id: string, qty: number) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, cantidad: qty, subtotal: i.precio_unitario * qty } : i
      )
    );
  };

  const updatePiezaQty = (id: string, qty: number) => {
    const safeQty = Math.max(1, qty || 1);
    setPiezasMadera((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const factor = p.cantidad > 0 ? safeQty / p.cantidad : 1;
        return {
          ...p,
          cantidad: safeQty,
          volumen_cm3: p.volumen_cm3 * factor,
          costo_neto: p.costo_neto * factor,
          costo_con_iva: p.costo_con_iva * factor,
        };
      })
    );
  };

  const handleSaveLampara = async (sendToQuote: boolean) => {
    if (totalMateriales <= 0) return;
    setSaving(true);
    try {
      const modelName = nombre.trim() || "Lámpara armada";
      const payload = {
        nombre: modelName,
        cliente_opcional: "",
        notas: notas.trim(),
        items,
        piezas_madera: piezasMadera,
        costo_materiales: Math.round(totalMateriales),
      };

      let lamparaId: string | undefined;
      if (nombre.trim()) {
        if (editingId) {
          await updateLampara(editingId, payload);
          lamparaId = editingId;
        } else {
          const created = await addLampara(payload);
          if (created) lamparaId = created.id;
        }
      }

      if (sendToQuote) {
        onSendToCotizador({
          descripcion: modelName,
          costo_materiales: Math.round(totalMateriales),
          lampara_id: lamparaId,
          notas: notas.trim(),
        });
      } else {
        setSavedNotice(editingId ? "Lámpara actualizada" : "Lámpara guardada en tu catálogo");
        setTimeout(() => setSavedNotice(null), 2500);
      }

      setEditingId(null);
      setNombre("");
      setNotas("");
      setItems([]);
      setPiezasMadera([]);
    } finally {
      setSaving(false);
    }
  };

  const loadLampara = (l: Lampara) => {
    setEditingId(l.id);
    setNombre(l.nombre);
    setNotas(l.notas);
    setItems((l.items ?? []).map((i) => ({ ...i, id: crypto.randomUUID() })));
    setPiezasMadera((l.piezas_madera ?? []).map((p) => ({ ...p, id: crypto.randomUUID() })));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Armador de Lámparas
          </h2>
          <p className="text-sm text-stone-500">
            Junta tus piezas de madera con los componentes eléctricos y envíalo al Cotizador.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {savedNotice}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 min-w-0 space-y-5">
          <div className="lalu-card p-5 space-y-5 overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nombre / Modelo de Lámpara
                </label>
                <input
                  type="text"
                  placeholder="Ej: Lámpara Colgante 1,20m Lenga"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Notas de armado (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Acabado natural, luz cálida 3000K..."
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
                />
              </div>
            </div>

            {/* Selector de componentes */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200/80 space-y-2.5 min-w-0">
              <label className="block text-xs font-semibold text-stone-800 uppercase tracking-wide">
                Agregar Componentes Eléctricos y Accesorios
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_5.5rem_auto] gap-2 items-center">
                <select
                  value={selectedCompId}
                  onChange={(e) => setSelectedCompId(e.target.value)}
                  className="w-full min-w-0 truncate rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900"
                >
                  <option value="">-- Seleccionar componente del catálogo --</option>
                  {componentes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({formatCLP(c.precio_unitario)} / {c.unidad})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  value={compQty}
                  onChange={(e) => setCompQty(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-sm text-right tabular-nums"
                  placeholder="Cant."
                />
                <button
                  type="button"
                  onClick={handleAddComponent}
                  disabled={!selectedCompId}
                  className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 text-sm font-medium transition cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                  Agregar
                </button>
              </div>
            </div>

            {/* Lista unificada de materiales (Madera + Componentes) */}
            {items.length > 0 || piezasMadera.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-stone-200/80">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase text-stone-500">
                    <tr>
                      <th className="px-3 py-2.5">Material / Pieza</th>
                      <th className="px-3 py-2.5 text-right">Unitario</th>
                      <th className="px-3 py-2.5 w-24 text-right">Cant.</th>
                      <th className="px-3 py-2.5 text-right">Subtotal</th>
                      <th className="px-3 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {piezasMadera.map((p) => {
                      const unitario =
                        p.cantidad > 0 ? p.costo_con_iva / p.cantidad : p.costo_con_iva;
                      return (
                        <tr key={p.id} className="bg-amber-50/30 hover:bg-amber-50/60">
                          <td className="px-3 py-2 font-medium text-stone-900">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Madera
                              </span>
                              <span>{p.nombre}</span>
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {p.espesor_cm} × {p.ancho_cm} × {p.largo_cm} cm
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right text-stone-600">
                            {formatCLP(unitario)}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="1"
                              value={p.cantidad}
                              onChange={(e) => updatePiezaQty(p.id, Number(e.target.value))}
                              className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-amber-800">
                            {formatCLP(p.costo_con_iva)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setPiezasMadera((prev) => prev.filter((x) => x.id !== p.id))
                              }
                              className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-stone-50/70">
                        <td className="px-3 py-2 font-medium text-stone-900">
                          {item.nombre}
                          <div className="text-[11px] text-stone-400">{item.categoria}</div>
                        </td>
                        <td className="px-3 py-2 text-right text-stone-600">
                          {formatCLP(item.precio_unitario)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.5"
                            min="0.1"
                            value={item.cantidad}
                            onChange={(e) => updateItemQty(item.id, Number(e.target.value) || 0)}
                            className="w-full text-right rounded-lg border border-stone-200 px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-stone-900">
                          {formatCLP(item.subtotal)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                            className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5]/60 p-6 text-center text-xs text-stone-500">
                Envía piezas desde la pestaña <strong>1. Madera</strong> y agrega componentes arriba para calcular el costo de materiales.
              </div>
            )}

            {/* Resumen de costo de materiales y botón al Cotizador */}
            <div className="rounded-2xl bg-stone-950 text-stone-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="tabular-nums">
                <div className="text-xs text-stone-400">
                  Total Materiales ({formatCLP(totalMadera)} madera + {formatCLP(totalComponentes)} comp.)
                </div>
                <div className="text-2xl font-bold text-amber-400 mt-0.5">
                  {formatCLP(totalMateriales)}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveLampara(false)}
                  disabled={!nombre.trim() || totalMateriales <= 0 || saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 px-3.5 py-2.5 text-xs font-medium transition cursor-pointer disabled:opacity-40"
                >
                  <Save className="w-4 h-4" />
                  {editingId ? "Actualizar Receta" : "Guardar Receta"}
                </button>
                <UiverseGoldButton
                  type="button"
                  onClick={() => handleSaveLampara(true)}
                  disabled={totalMateriales <= 0 || saving}
                  className="px-4 py-2.5 text-xs"
                >
                  Agregar al Cotizador
                  <ArrowRight className="w-4 h-4" />
                </UiverseGoldButton>
              </div>
            </div>
          </div>
        </div>

        {/* Columna derecha: Lámparas guardadas (fija al hacer scroll) */}
        <div className="lalu-card p-5 space-y-4 min-w-0 lg:sticky lg:top-36 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
          <div className="flex items-center gap-2">
            <LampCeiling className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-stone-900">
              Lámparas Guardadas ({lamparas.length})
            </h3>
          </div>
          {lamparas.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              Guarda tus modelos frecuentes para reutilizarlos o mandarlos al Cotizador en 1 clic.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lamparas.map((l) => (
                <div
                  key={l.id}
                  className="p-3.5 rounded-xl border border-stone-200/80 bg-[#FAF8F5]/60 hover:border-amber-400/70 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-stone-900">{l.nombre}</div>
                    <div className="text-sm font-bold text-amber-700 tabular-nums">
                      {formatCLP(l.costo_materiales)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-stone-400">
                      {l.items?.length ?? 0} comp. · {l.piezas_madera?.length ?? 0} madera
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadLampara(l)}
                        className="text-xs text-stone-700 hover:text-stone-950 font-medium px-2.5 py-1 rounded-lg hover:bg-stone-200/70 transition cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToCotizador({
                            descripcion: l.nombre,
                            costo_materiales: l.costo_materiales,
                            lampara_id: l.id,
                            notas: l.notas,
                          })
                        }
                        className="text-xs text-amber-800 font-semibold px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200/80 transition cursor-pointer"
                      >
                        Cotizar
                      </button>
                      <ConfirmDeleteButton
                        onConfirm={() => deleteLampara(l.id)}
                        title="Eliminar lámpara guardada"
                        className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                        iconClassName="w-3.5 h-3.5"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
