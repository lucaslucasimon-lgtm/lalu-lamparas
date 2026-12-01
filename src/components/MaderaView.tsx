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
      cantidad: string;
      espesor_cm: string;
      ancho_cm: string;
      largo_cm: string;
    }>
  >([
    {
      id: "p1",
      nombre: "",
      cantidad: "1",
      espesor_cm: "",
      ancho_cm: "",
      largo_cm: "",
    },
  ]);

  const piezasCalculadas = useMemo(() => {
    return piezas.map((p) => {
      const cantidadNum = Number(p.cantidad) || 0;
      const espesorNum = Number(p.espesor_cm) || 0;
      const anchoNum = Number(p.ancho_cm) || 0;
      const largoNum = Number(p.largo_cm) || 0;
      const calc = calcPiezaMadera(
        cantidadNum,
        espesorNum,
        anchoNum,
        largoNum,
        REFERENCIA_ASERRADERO.costoPorCm3,
        config.iva
      );
      return {
        raw: p,
        pieza: {
          id: p.id,
          nombre: p.nombre.trim() || "Madera",
          cantidad: cantidadNum,
          espesor_cm: espesorNum,
          ancho_cm: anchoNum,
          largo_cm: largoNum,
          ...calc,
        } satisfies PiezaMadera,
      };
    });
  }, [piezas, config.iva]);

  const totalNeto = piezasCalculadas.reduce((acc, item) => acc + item.pieza.costo_neto, 0);
  const totalConIva = piezasCalculadas.reduce((acc, item) => acc + item.pieza.costo_con_iva, 0);

  const addPieza = () => {
    setPiezas((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nombre: "",
        cantidad: "1",
        espesor_cm: "",
        ancho_cm: "",
        largo_cm: "",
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
              {piezasCalculadas.map(({ raw, pieza }) => (
                <tr key={raw.id} className="hover:bg-[#FAF8F5]/70">
                  <td className="px-3 py-2">
                    <input
                      value={raw.nombre}
                      placeholder="Ej: Cuerpo lámpara"
                      onChange={(e) => updatePieza(raw.id, { nombre: e.target.value })}
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="1"
                      value={raw.cantidad}
                      onChange={(e) => updatePieza(raw.id, { cantidad: e.target.value })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0"
                      value={raw.espesor_cm}
                      onChange={(e) => updatePieza(raw.id, { espesor_cm: e.target.value })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0"
                      value={raw.ancho_cm}
                      onChange={(e) => updatePieza(raw.id, { ancho_cm: e.target.value })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0"
                      value={raw.largo_cm}
                      onChange={(e) => updatePieza(raw.id, { largo_cm: e.target.value })}
                      className="w-full text-right rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2 text-right text-stone-600">
                    {formatNumber(pieza.volumen_cm3, 0)} cm³
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-stone-900">
                    {formatCLP(pieza.costo_neto)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-amber-700">
                    {formatCLP(pieza.costo_con_iva)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSendToLampara([pieza])}
                        disabled={pieza.volumen_cm3 <= 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-semibold transition cursor-pointer disabled:opacity-40"
                        title="Sumar esta pieza al Armador de Lámparas"
                      >
                        <ArrowRight className="w-3 h-3" />
                        Armador
                      </button>
                      <button
                        type="button"
                        onClick={() => removePieza(raw.id)}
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
            onClick={() =>
              onSendToLampara(
                piezasCalculadas
                  .map((item) => item.pieza)
                  .filter((p) => p.volumen_cm3 > 0)
              )
            }
            disabled={piezasCalculadas.every((item) => item.pieza.volumen_cm3 <= 0)}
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
