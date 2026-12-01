"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Save, Calculator, LampCeiling } from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCLP } from "@/lib/calculations";
import type { Lampara, LamparaItem, PiezaMadera } from "@/lib/types";

interface LamparaBuilderViewProps {
  incomingPiezas: PiezaMadera[];
  onClearIncomingPiezas: () => void;
  onSendToCotizador: (prefill: {
    descripcion: string;
    cliente_nombre: string;
    costo_materiales: number;
    lampara_id?: string;
    notas: string;
  }) => void;
}

export function LamparaBuilderView({
  incomingPiezas,
  onClearIncomingPiezas,
  onSendToCotizador,
}: LamparaBuilderViewProps) {
  const { componentes, lamparas, addLampara, deleteLampara } = useStore();

  const [nombre, setNombre] = useState("");
  const [cliente, setCliente] = useState("");
  const [notas, setNotas] = useState("");
  const [items, setItems] = useState<LamparaItem[]>([]);
  const [piezasMadera, setPiezasMadera] = useState<PiezaMadera[]>([]);
  const [selectedCompId, setSelectedCompId] = useState("");
  const [compQty, setCompQty] = useState("1");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (incomingPiezas.length > 0) {
      setPiezasMadera((prev) => [...prev, ...incomingPiezas]);
      onClearIncomingPiezas();
    }
  }, [incomingPiezas, onClearIncomingPiezas]);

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

  const handleSaveLampara = async () => {
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      await addLampara({
        nombre: nombre.trim(),
        cliente_opcional: cliente.trim(),
        notas: notas.trim(),
        items,
        piezas_madera: piezasMadera,
        costo_materiales: Math.round(totalMateriales),
      });
      setNombre("");
      setCliente("");
      setNotas("");
      setItems([]);
      setPiezasMadera([]);
    } finally {
      setSaving(false);
    }
  };

  const loadLampara = (l: Lampara) => {
    setNombre(l.nombre);
    setCliente(l.cliente_opcional);
    setNotas(l.notas);
    setItems(l.items ?? []);
    setPiezasMadera(l.piezas_madera ?? []);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Armador de Lámparas (Costo de Materiales)</h2>
        <p className="text-sm text-stone-500">
          Selecciona tus componentes y piezas de madera para calcular el costo real de cada lámpara.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Builder principal */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Nombre / Modelo de Lámpara *
              </label>
              <input
                type="text"
                placeholder="Ej: Lámpara Colgante 1,20m Lenga"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Cliente (opcional)
              </label>
              <input
                type="text"
                placeholder="Ej: Rafa Corces"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">Notas</label>
              <input
                type="text"
                placeholder="Detalles de armado, acabado, tono de luz..."
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Selector de componentes */}
          <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
            <label className="block text-xs font-semibold text-stone-700">
              Agregar componente del catálogo
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedCompId}
                onChange={(e) => setSelectedCompId(e.target.value)}
                className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Seleccionar componente --</option>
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
                className="w-full sm:w-24 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-right"
                placeholder="Cant."
              />
              <button
                type="button"
                onClick={handleAddComponent}
                disabled={!selectedCompId}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Agregar
              </button>
            </div>
          </div>

          {/* Lista de componentes */}
          {items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-3 py-2">Componente</th>
                    <th className="px-3 py-2 text-right">Precio Unit.</th>
                    <th className="px-3 py-2 w-24 text-right">Cant.</th>
                    <th className="px-3 py-2 text-right">Subtotal</th>
                    <th className="px-3 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {items.map((item) => (
                    <tr key={item.id}>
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
                          className="w-full text-right rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-stone-900">
                        {formatCLP(item.subtotal)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Piezas de madera adjuntas */}
          {piezasMadera.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-700 uppercase">
                Piezas de Madera Incluidas
              </div>
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl">
                {piezasMadera.map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <div>
                      <span className="font-medium text-stone-900">{p.nombre}</span>
                      <span className="text-xs text-stone-500 ml-2">
                        ({p.cantidad}x {p.espesor_cm}×{p.ancho_cm}×{p.largo_cm} cm)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-amber-700">
                        {formatCLP(p.costo_con_iva)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPiezasMadera((prev) => prev.filter((x) => x.id !== p.id))
                        }
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Totales y acciones */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-stone-200">
            <div>
              <div className="text-xs text-stone-500">Costo Total de Materiales</div>
              <div className="text-2xl font-bold text-stone-900">
                {formatCLP(totalMateriales)}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveLampara}
                disabled={!nombre.trim() || saving}
                className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Guardando..." : "Guardar Lámpara"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendToCotizador({
                    descripcion: nombre.trim() || "Lámpara armada",
                    cliente_nombre: cliente.trim(),
                    costo_materiales: Math.round(totalMateriales),
                    notas: notas.trim(),
                  })
                }
                disabled={totalMateriales <= 0}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <Calculator className="w-4 h-4" />
                Cotizar esta Lámpara
              </button>
            </div>
          </div>
        </div>

        {/* Lámparas guardadas */}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <LampCeiling className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-stone-900">
              Lámparas Guardadas ({lamparas.length})
            </h3>
          </div>
          {lamparas.length === 0 ? (
            <p className="text-xs text-stone-400 py-4 text-center">
              Aún no guardas recetas de lámparas. Arma una a la izquierda y guárdala para reutilizarla.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lamparas.map((l) => (
                <div
                  key={l.id}
                  className="p-3 rounded-xl border border-stone-200 hover:border-amber-300 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-stone-900">{l.nombre}</div>
                      {l.cliente_opcional && (
                        <div className="text-xs text-stone-500">Cliente: {l.cliente_opcional}</div>
                      )}
                    </div>
                    <div className="text-sm font-bold text-amber-700">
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
                        className="text-xs text-stone-700 hover:text-amber-700 font-medium px-2 py-1 rounded hover:bg-stone-100 cursor-pointer"
                      >
                        Cargar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToCotizador({
                            descripcion: l.nombre,
                            cliente_nombre: l.cliente_opcional,
                            costo_materiales: l.costo_materiales,
                            lampara_id: l.id,
                            notas: l.notas,
                          })
                        }
                        className="text-xs text-amber-700 font-medium px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 cursor-pointer"
                      >
                        Cotizar
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLampara(l.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
