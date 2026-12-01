"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2, Save, ArrowRight, UserPlus } from "lucide-react";
import { useStore } from "@/lib/store";
import { calcPiezaMadera, calcTablaStats, formatCLP, formatNumber } from "@/lib/calculations";
import type { PiezaMadera, UnidadMedida } from "@/lib/types";

interface MaderaViewProps {
  onSendToLampara: (piezas: PiezaMadera[]) => void;
  onCreateClienteMadera: (prefill: {
    tipo_madera: string;
    medidas: string;
    costo_calculado: number;
  }) => void;
}

export function MaderaView({ onSendToLampara, onCreateClienteMadera }: MaderaViewProps) {
  const { tablas, addTabla, updateTabla, config } = useStore();

  const [selectedTablaId, setSelectedTablaId] = useState<string>(tablas[0]?.id ?? "");
  const activeTabla = tablas.find((t) => t.id === selectedTablaId) ?? tablas[0];

  const [newTablaName, setNewTablaName] = useState("");
  const [showSavePreset, setShowSavePreset] = useState(false);

  const [piezas, setPiezas] = useState<
    Array<{
      id: string;
      nombre: string;
      cantidad: number;
      espesor_cm: number;
      ancho_cm: number;
      largo_cm: number;
    }>
  >([
    {
      id: "p1",
      nombre: "Lámpara Waldemar",
      cantidad: 1,
      espesor_cm: 10,
      ancho_cm: 6,
      largo_cm: 180,
    },
  ]);

  const tablaStats = useMemo(() => {
    if (!activeTabla) {
      return { espesorCm: 0, anchoCm: 0, largoCm: 0, volumenTotalCm3: 0, costoPorCm3: 0 };
    }
    return calcTablaStats(activeTabla);
  }, [activeTabla]);

  const piezasCalculadas: PiezaMadera[] = useMemo(() => {
    return piezas.map((p) => {
      const calc = calcPiezaMadera(
        p.cantidad,
        p.espesor_cm,
        p.ancho_cm,
        p.largo_cm,
        tablaStats.costoPorCm3,
        config.iva
      );
      return { ...p, ...calc };
    });
  }, [piezas, tablaStats.costoPorCm3, config.iva]);

  const totalNeto = piezasCalculadas.reduce((acc, p) => acc + p.costo_neto, 0);
  const totalConIva = piezasCalculadas.reduce((acc, p) => acc + p.costo_con_iva, 0);

  const handleTablaChange = (patch: Partial<NonNullable<typeof activeTabla>>) => {
    if (!activeTabla) return;
    updateTabla(activeTabla.id, patch);
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTabla || !newTablaName.trim()) return;
    await addTabla({
      nombre: newTablaName.trim(),
      espesor: activeTabla.espesor,
      espesor_unidad: activeTabla.espesor_unidad,
      ancho: activeTabla.ancho,
      ancho_unidad: activeTabla.ancho_unidad,
      largo: activeTabla.largo,
      largo_unidad: activeTabla.largo_unidad,
      precio_neto: activeTabla.precio_neto,
    });
    setNewTablaName("");
    setShowSavePreset(false);
  };

  const addPieza = () => {
    setPiezas((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nombre: `Pieza ${prev.length + 1}`,
        cantidad: 1,
        espesor_cm: 2.5,
        ancho_cm: 10,
        largo_cm: 100,
      },
    ]);
  };

  const updatePieza = (id: string, patch: Partial<(typeof piezas)[0]>) => {
    setPiezas((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removePieza = (id: string) => {
    setPiezas((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
          Calculadora de Madera
        </h2>
        <p className="text-sm text-stone-500">
          Usa una tabla de referencia para valorizar tu madera recuperada por cm³ y suma cada corte directo al Armador de Lámparas.
        </p>
      </div>

      {/* 1. Referencia de Precio */}
      <div className="lalu-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              1. Tabla de Referencia (para valorizar madera recuperada)
            </h3>
            <p className="text-xs text-stone-500">
              Solo se usa como referencia de mercado para obtener el valor por cm³. Edita cualquier medida o precio libremente.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={activeTabla?.id ?? ""}
              onChange={(e) => setSelectedTablaId(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800"
            >
              {tablas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowSavePreset(!showSavePreset)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar como nueva
            </button>
          </div>
        </div>

        {showSavePreset && (
          <form onSubmit={handleSavePreset} className="flex gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200">
            <input
              type="text"
              required
              placeholder="Ej: Lenga 2x6x10"
              value={newTablaName}
              onChange={(e) => setNewTablaName(e.target.value)}
              className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm bg-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer"
            >
              Guardar Preset
            </button>
          </form>
        )}

        {activeTabla && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
              <label className="block text-xs font-medium text-stone-600">Espesor</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={activeTabla.espesor}
                  onChange={(e) => handleTablaChange({ espesor: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <select
                  value={activeTabla.espesor_unidad}
                  onChange={(e) =>
                    handleTablaChange({ espesor_unidad: e.target.value as UnidadMedida })
                  }
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="pulgada">pulgada</option>
                  <option value="cm">cm</option>
                </select>
              </div>
              <div className="text-[11px] text-stone-500">
                = {formatNumber(tablaStats.espesorCm)} cm
              </div>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
              <label className="block text-xs font-medium text-stone-600">Ancho</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={activeTabla.ancho}
                  onChange={(e) => handleTablaChange({ ancho: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <select
                  value={activeTabla.ancho_unidad}
                  onChange={(e) =>
                    handleTablaChange({ ancho_unidad: e.target.value as UnidadMedida })
                  }
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="pulgada">pulgada</option>
                  <option value="cm">cm</option>
                </select>
              </div>
              <div className="text-[11px] text-stone-500">
                = {formatNumber(tablaStats.anchoCm)} cm
              </div>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
              <label className="block text-xs font-medium text-stone-600">Largo</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={activeTabla.largo}
                  onChange={(e) => handleTablaChange({ largo: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <select
                  value={activeTabla.largo_unidad}
                  onChange={(e) =>
                    handleTablaChange({ largo_unidad: e.target.value as UnidadMedida })
                  }
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="pie">pie</option>
                  <option value="cm">cm</option>
                  <option value="m">m</option>
                </select>
              </div>
              <div className="text-[11px] text-stone-500">
                = {formatNumber(tablaStats.largoCm)} cm
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <label className="block text-xs font-medium text-amber-900">
                Precio Referencia Tabla (Neto CLP)
              </label>
              <input
                type="number"
                value={activeTabla.precio_neto}
                onChange={(e) => handleTablaChange({ precio_neto: Number(e.target.value) })}
                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-900"
              />
              <div className="text-[11px] text-amber-800 font-medium">
                {formatNumber(tablaStats.volumenTotalCm3, 0)} cm³ · ${formatNumber(tablaStats.costoPorCm3, 4)} / cm³
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Calculadora de Piezas */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-stone-900">2. Piezas a Cortar (Lámpara o Pedido)</h3>
            <p className="text-xs text-stone-500">Ingresa las medidas finales en centímetros</p>
          </div>
          <button
            type="button"
            onClick={addPieza}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-3.5 py-2 text-xs font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Agregar Pieza
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2.5">Nombre Pieza</th>
                <th className="px-3 py-2.5 w-20 text-right">Cant.</th>
                <th className="px-3 py-2.5 w-24 text-right">Espesor (cm)</th>
                <th className="px-3 py-2.5 w-24 text-right">Ancho (cm)</th>
                <th className="px-3 py-2.5 w-24 text-right">Largo (cm)</th>
                <th className="px-3 py-2.5 text-right">Volumen</th>
                <th className="px-3 py-2.5 text-right">Costo Neto</th>
                <th className="px-3 py-2.5 text-right">Con IVA</th>
                <th className="px-3 py-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {piezasCalculadas.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2">
                    <input
                      value={p.nombre}
                      onChange={(e) => updatePieza(p.id, { nombre: e.target.value })}
                      className="w-full rounded border border-stone-300 px-2.5 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="1"
                      value={p.cantidad}
                      onChange={(e) => updatePieza(p.id, { cantidad: Number(e.target.value) })}
                      className="w-full text-right rounded border border-stone-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.espesor_cm}
                      onChange={(e) => updatePieza(p.id, { espesor_cm: Number(e.target.value) })}
                      className="w-full text-right rounded border border-stone-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.ancho_cm}
                      onChange={(e) => updatePieza(p.id, { ancho_cm: Number(e.target.value) })}
                      className="w-full text-right rounded border border-stone-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.largo_cm}
                      onChange={(e) => updatePieza(p.id, { largo_cm: Number(e.target.value) })}
                      className="w-full text-right rounded border border-stone-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2 text-right text-stone-600">
                    {formatNumber(p.volumen_cm3, 0)} cm³
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-stone-900">
                    {formatCLP(p.costo_neto)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-amber-700 tabular-nums">
                    {formatCLP(p.costo_con_iva)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSendToLampara([p])}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-semibold transition cursor-pointer"
                        title="Sumar esta pieza al Armador de Lámparas"
                      >
                        <ArrowRight className="w-3 h-3" />
                        Armador
                      </button>
                      <button
                        type="button"
                        onClick={() => removePieza(p.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        title="Eliminar pieza"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-stone-200">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-xs text-stone-500">Total Madera Neto</div>
              <div className="text-lg font-bold text-stone-900">{formatCLP(totalNeto)}</div>
            </div>
            <div>
              <div className="text-xs text-stone-500">
                Total con IVA ({Math.round(config.iva * 100)}%)
              </div>
              <div className="text-lg font-bold text-amber-700">{formatCLP(totalConIva)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSendToLampara(piezasCalculadas)}
              disabled={piezasCalculadas.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Sumar todas al Armador de Lámparas
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const resumenMedidas = piezasCalculadas
                  .map((p) => `${p.cantidad}x ${p.espesor_cm}x${p.ancho_cm}x${p.largo_cm}cm`)
                  .join(", ");
                onCreateClienteMadera({
                  tipo_madera: activeTabla?.nombre ?? "Madera",
                  medidas: resumenMedidas,
                  costo_calculado: Math.round(totalConIva),
                });
              }}
              disabled={piezasCalculadas.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              Crear Pedido de Cliente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
