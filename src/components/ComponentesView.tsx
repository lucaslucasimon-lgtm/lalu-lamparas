"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Check,
  X,
  AlertTriangle,
  Minus,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCLP } from "@/lib/calculations";
import { isValidHttpUrl } from "@/lib/export";
import type { Componente } from "@/lib/types";
import { ConfirmDeleteButton } from "./ui/ConfirmDeleteButton";

export function ComponentesView() {
  const { componentes, addComponente, updateComponente, deleteComponente } = useStore();

  const [search, setSearch] = useState("");
  const [origenFilter, setOrigenFilter] = useState<
    "Todos" | "Local" | "Alibaba" | "Stock bajo"
  >("Todos");
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Componente>>({});

  const [form, setForm] = useState({
    nombre: "",
    categoria: "Eléctrico / LED",
    precio_unitario: "",
    unidad: "unidad",
    stock: "0",
    link: "",
    origen: "Local" as "Local" | "Alibaba",
  });

  const lowStockCount = useMemo(
    () => componentes.filter((c) => Number(c.stock) <= 2).length,
    [componentes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return componentes.filter((c) => {
      if (origenFilter === "Stock bajo") {
        if (Number(c.stock) > 2) return false;
      } else if (origenFilter !== "Todos" && c.origen !== origenFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.categoria.toLowerCase().includes(q)
      );
    });
  }, [componentes, search, origenFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    await addComponente({
      nombre: form.nombre.trim(),
      categoria: form.categoria.trim() || "General",
      precio_unitario: Number(form.precio_unitario) || 0,
      unidad: form.unidad.trim() || "unidad",
      stock: Number(form.stock) || 0,
      link: form.link.trim(),
      origen: form.origen,
    });
    setForm({
      nombre: "",
      categoria: "Eléctrico / LED",
      precio_unitario: "",
      unidad: "unidad",
      stock: "0",
      link: "",
      origen: "Local",
    });
    setShowAdd(false);
  };

  const startEdit = (c: Componente) => {
    setEditingId(c.id);
    setEditDraft({ ...c });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    await updateComponente(editingId, {
      nombre: editDraft.nombre,
      categoria: editDraft.categoria,
      precio_unitario: Number(editDraft.precio_unitario) || 0,
      unidad: editDraft.unidad,
      stock: Number(editDraft.stock) || 0,
      link: (editDraft.link ?? "").trim(),
      origen: editDraft.origen,
    });
    setEditingId(null);
  };

  const adjustStock = async (c: Componente, delta: number) => {
    const nextStock = Math.max(0, Math.round((Number(c.stock) + delta) * 100) / 100);
    await updateComponente(c.id, { stock: nextStock });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Componentes & Alibaba
          </h2>
          <p className="text-sm text-stone-500">
            {componentes.length} insumos registrados (locales e importados)
          </p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Componente
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-semibold text-stone-900">Agregar componente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Nombre del componente *"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Categoría"
              value={form.categoria}
              onChange={(e) => setForm({ ...form, categoria: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
            <select
              value={form.origen}
              onChange={(e) =>
                setForm({ ...form, origen: e.target.value as "Local" | "Alibaba" })
              }
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 bg-white"
            >
              <option value="Local">Local</option>
              <option value="Alibaba">Alibaba (Importación)</option>
            </select>
            <input
              type="number"
              required
              placeholder="Precio Unitario CLP *"
              value={form.precio_unitario}
              onChange={(e) => setForm({ ...form, precio_unitario: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
            <input
              type="text"
              placeholder="Unidad (ej: metro, unidad)"
              value={form.unidad}
              onChange={(e) => setForm({ ...form, unidad: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
            <input
              type="number"
              placeholder="Stock"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
            <input
              type="url"
              placeholder="Link de compra (opcional)"
              value={form.link}
              onChange={(e) => setForm({ ...form, link: e.target.value })}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium cursor-pointer"
            >
              Guardar Componente
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nombre o categoría..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <div className="flex flex-wrap rounded-xl border border-stone-200 bg-white p-1 gap-0.5">
          {(["Todos", "Local", "Alibaba", "Stock bajo"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setOrigenFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                origenFilter === tab
                  ? tab === "Stock bajo"
                    ? "bg-red-600 text-white"
                    : "bg-stone-900 text-white"
                  : tab === "Stock bajo" && lowStockCount > 0
                    ? "text-red-700 hover:bg-red-50"
                    : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {tab === "Stock bajo" ? `Stock bajo (${lowStockCount})` : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="lalu-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF8F5] border-b border-stone-200 text-[11px] uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Componente</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Origen</th>
                <th className="px-4 py-3 text-right">Precio Unit.</th>
                <th className="px-4 py-3">Unidad</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((c) => {
                const isEditing = editingId === c.id;
                return (
                  <tr key={c.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {isEditing ? (
                        <div className="space-y-1">
                          <input
                            value={editDraft.nombre ?? ""}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, nombre: e.target.value })
                            }
                            className="w-full rounded border border-stone-300 px-2 py-1 text-sm"
                          />
                          <input
                            type="url"
                            placeholder="https://... (link de compra)"
                            value={editDraft.link ?? ""}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, link: e.target.value })
                            }
                            className="w-full rounded border border-stone-200 px-2 py-0.5 text-[11px] text-stone-600 font-normal"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{c.nombre}</span>
                          {isValidHttpUrl(c.link) && (
                            <a
                              href={c.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-amber-600 hover:text-amber-700"
                              title="Abrir link de compra"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {Number(c.stock) <= 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-semibold">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Sin stock
                            </span>
                          ) : Number(c.stock) <= 2 ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Stock bajo{c.origen === "Alibaba" ? " · Alibaba" : ""}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {isEditing ? (
                        <input
                          value={editDraft.categoria ?? ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, categoria: e.target.value })
                          }
                          className="w-full rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                      ) : (
                        c.categoria
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          c.origen === "Alibaba"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {c.origen}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-stone-900">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editDraft.precio_unitario ?? 0}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              precio_unitario: Number(e.target.value),
                            })
                          }
                          className="w-28 text-right rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                      ) : (
                        formatCLP(c.precio_unitario)
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {isEditing ? (
                        <input
                          value={editDraft.unidad ?? ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, unidad: e.target.value })
                          }
                          className="w-20 rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                      ) : (
                        c.unidad
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-stone-600">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editDraft.stock ?? 0}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, stock: Number(e.target.value) })
                          }
                          className="w-16 text-right rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void adjustStock(c, -1)}
                            className="p-0.5 rounded border border-stone-200 hover:bg-stone-100 text-stone-500 cursor-pointer"
                            title="Restar 1"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`min-w-7 text-center font-semibold ${
                              Number(c.stock) <= 0
                                ? "text-red-700"
                                : Number(c.stock) <= 2
                                  ? "text-amber-700"
                                  : "text-stone-800"
                            }`}
                          >
                            {c.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => void adjustStock(c, 1)}
                            className="p-0.5 rounded border border-stone-200 hover:bg-stone-100 text-stone-500 cursor-pointer"
                            title="Sumar 1"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={saveEdit}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            title="Guardar"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                            title="Cancelar"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => startEdit(c)}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                            title="Editar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <ConfirmDeleteButton
                            onConfirm={() => deleteComponente(c.id)}
                            title="Eliminar componente"
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-stone-400">
                    No se encontraron componentes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
