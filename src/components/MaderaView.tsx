"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2, ArrowRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { calcPiezaMadera, calcTablaStats, formatCLP, formatNumber } from "@/lib/calculations";
import type { PiezaMadera } from "@/lib/types";

// Referencia fija de aserradero tomada del Excel (1" x 6" x 6' a $12.948 neto)
const REFERENCIA_ASERRADERO = calcTablaStats({
  espesor: 1,
  espesor_unidad: "pulgada",
  ancho: 6,
  ancho_unidad: "pulgada",
  largo: 6,
  largo_unidad: "pie",
  precio_neto: 12948,
});

interface MaderaViewProps {
  onSendToLampara: (piezas: PiezaMadera[]) => void;
}

export function MaderaView({ onSendToLampara }: MaderaViewProps) {
  const { config } = useStore();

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

  const piezasCalculadas: PiezaMadera[] = useMemo(() => {
    return piezas.map((p) => {
      const calc = calcPiezaMadera(
        p.cantidad,
        p.espesor_cm,
        p.ancho_cm,
        p.largo_cm,
        REFERENCIA_ASERRADERO.costoPorCm3,
        config.iva
      );
      return { ...p, ...calc };
    });
  }, [piezas, config.iva]);

  const totalNeto = piezasCalculadas.reduce((acc, p) => acc + p.costo_neto, 0);
  const totalConIva = piezasCalculadas.reduce((acc, p) => acc + p.costo_con_iva, 0);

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Calculadora de Madera
          </h2>
          <p className="text-sm text-stone-500">
            Agrega las piezas a cortar en cm para calcular volumen, costo neto y con IVA, y súmalas directo al Armador de Lámparas.
          </p>
        </div>
        <span className="text-xs text-stone-500 bg-white border border-stone-200 px-3 py-1.5 rounded-full tabular-nums">
          Valorización fija aserradero: ${formatNumber(REFERENCIA_ASERRADERO.costoPorCm3, 4)} / cm³
        </span>
      </div>

      {/* Piezas a Cortar */}
      <div className="lalu-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-stone-900">Piezas a Cortar</h3>
            <p className="text-xs text-stone-500">Ingresa las medidas finales en centímetros</p>
          </div>
          <button
            type="button"
            onClick={addPieza}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-3.5 py-2 text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Agregar Pieza
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF8F5] border-b border-stone-200 text-[11px] uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-3 py-2.5">Nombre Pieza</th>
                <th className="px-3 py-2.5 w-20 text-right">Cant.</th>
                <th className="px-3 py-2.5 w-24 text-right">Espesor (cm)</th>
                <th className="px-3 py-2.5 w-24 text-right">Ancho (cm)</th>
                <th className="px-3 py-2.5 w-24 text-right">Largo (cm)</th>
                <th className="px-3 py-2.5 text-right">Volumen</th>
                <th className="px-3 py-2.5 text-right">Costo Neto</th>
                <th className="px-3 py-2.5 text-right">Con IVA</th>
                <th className="px-3 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {piezasCalculadas.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF8F5]/70">
                  <td className="px-3 py-2">
                    <input
                      value={p.nombre}
                      onChange={(e) => updatePieza(p.id, { nombre: e.target.value })}
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="1"
                      value={p.cantidad}
                      onChange={(e) => updatePieza(p.id, { cantidad: Number(e.target.value) })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.espesor_cm}
                      onChange={(e) => updatePieza(p.id, { espesor_cm: Number(e.target.value) })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.ancho_cm}
                      onChange={(e) => updatePieza(p.id, { ancho_cm: Number(e.target.value) })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      value={p.largo_cm}
                      onChange={(e) => updatePieza(p.id, { largo_cm: Number(e.target.value) })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2 text-right text-stone-600">
                    {formatNumber(p.volumen_cm3, 0)} cm³
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-stone-900">
                    {formatCLP(p.costo_neto)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-amber-700">
                    {formatCLP(p.costo_con_iva)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSendToLampara([p])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-semibold transition cursor-pointer"
                        title="Sumar esta pieza al Armador de Lámparas"
                      >
                        <ArrowRight className="w-3 h-3" />
                        Armador
                      </button>
                      <button
                        type="button"
                        onClick={() => removePieza(p.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        title="Eliminar pieza"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {piezasCalculadas.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-stone-400">
                    Agrega una pieza para calcular su volumen y costo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-stone-200">
          <div className="flex flex-wrap items-center gap-6 tabular-nums">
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

          <button
            type="button"
            onClick={() => onSendToLampara(piezasCalculadas)}
            disabled={piezasCalculadas.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
          >
            Sumar todas al Armador de Lámparas
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
