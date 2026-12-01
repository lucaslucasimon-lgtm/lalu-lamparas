"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Save,
  Calculator,
  LampCeiling,
  Trees,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import {
  calcCotizacion,
  calcPiezaMadera,
  calcTablaStats,
  formatCLP,
} from "@/lib/calculations";
import type { Lampara, LamparaItem, PiezaMadera } from "@/lib/types";
import { UiverseGoldButton, UiverseSwitch } from "./ui/UiverseControls";

interface LamparaBuilderViewProps {
  incomingPiezas: PiezaMadera[];
  onClearIncomingPiezas: () => void;
  onSendToCotizador: (prefill: {
    descripcion: string;
    cliente_nombre: string;
    costo_materiales: number;
    horas?: number;
    pieza_unica?: boolean;
    madera_rescatada?: boolean;
    lampara_id?: string;
    notas: string;
  }) => void;
}

export function LamparaBuilderView({
  incomingPiezas,
  onClearIncomingPiezas,
  onSendToCotizador,
}: LamparaBuilderViewProps) {
  const {
    componentes,
    tablas,
    lamparas,
    config,
    addLampara,
    addCotizacion,
    deleteLampara,
  } = useStore();

  const [nombre, setNombre] = useState("");
  const [cliente, setCliente] = useState("");
  const [notas, setNotas] = useState("");
  const [items, setItems] = useState<LamparaItem[]>([]);
  const [piezasMadera, setPiezasMadera] = useState<PiezaMadera[]>([]);

  // Selector de componentes
  const [selectedCompId, setSelectedCompId] = useState("");
  const [compQty, setCompQty] = useState("1");

  // Calculadora inline de madera (enlazada a las tablas guardadas)
  const [selectedTablaId, setSelectedTablaId] = useState(tablas[0]?.id ?? "");
  const [woodName, setWoodName] = useState("Cuerpo lámpara");
  const [woodQty, setWoodQty] = useState("1");
  const [woodEsp, setWoodEsp] = useState("6");
  const [woodAnc, setWoodAnc] = useState("6");
  const [woodLar, setWoodLar] = useState("120");

  // Parámetros rápidos de cotización enlazada
  const [horas, setHoras] = useState("8");
  const [piezaUnica, setPiezaUnica] = useState(false);
  const [maderaRescatada, setMaderaRescatada] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (incomingPiezas.length > 0) {
      setPiezasMadera((prev) => [...prev, ...incomingPiezas]);
      onClearIncomingPiezas();
    }
  }, [incomingPiezas, onClearIncomingPiezas]);

  const activeTabla = tablas.find((t) => t.id === selectedTablaId) ?? tablas[0];
  const tablaStats = useMemo(
    () =>
      activeTabla
        ? calcTablaStats(activeTabla)
        : { espesorCm: 0, anchoCm: 0, largoCm: 0, volumenTotalCm3: 0, costoPorCm3: 0 },
    [activeTabla]
  );

  const woodPreview = useMemo(
    () =>
      calcPiezaMadera(
        Number(woodQty) || 0,
        Number(woodEsp) || 0,
        Number(woodAnc) || 0,
        Number(woodLar) || 0,
        tablaStats.costoPorCm3,
        config.iva
      ),
    [woodQty, woodEsp, woodAnc, woodLar, tablaStats.costoPorCm3, config.iva]
  );

  const totalComponentes = items.reduce((acc, i) => acc + i.subtotal, 0);
  const totalMadera = piezasMadera.reduce((acc, p) => acc + p.costo_con_iva, 0);
  const totalMateriales = totalComponentes + totalMadera;

  const liveQuote = useMemo(
    () =>
      calcCotizacion(
        Math.round(totalMateriales),
        Number(horas) || 0,
        piezaUnica,
        maderaRescatada,
        config
      ),
    [totalMateriales, horas, piezaUnica, maderaRescatada, config]
  );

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

  const handleAddWoodInline = () => {
    const qty = Math.max(1, Number(woodQty) || 1);
    const e = Number(woodEsp) || 0;
    const a = Number(woodAnc) || 0;
    const l = Number(woodLar) || 0;
    if (e <= 0 || a <= 0 || l <= 0) return;

    const calc = calcPiezaMadera(qty, e, a, l, tablaStats.costoPorCm3, config.iva);
    setPiezasMadera((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nombre: woodName.trim() || "Madera",
        cantidad: qty,
        espesor_cm: e,
        ancho_cm: a,
        largo_cm: l,
        ...calc,
      },
    ]);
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

  const handleSaveLampara = async (alsoCreateQuote: boolean) => {
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      const created = await addLampara({
        nombre: nombre.trim(),
        cliente_opcional: cliente.trim(),
        notas: notas.trim(),
        items,
        piezas_madera: piezasMadera,
        costo_materiales: Math.round(totalMateriales),
      });

      if (alsoCreateQuote) {
        await addCotizacion({
          descripcion: nombre.trim(),
          cliente_nombre: cliente.trim(),
          lampara_id: created?.id ?? null,
          costo_materiales: Math.round(totalMateriales),
          horas: Number(horas) || 0,
          pieza_unica: piezaUnica,
          madera_rescatada: maderaRescatada,
          notas: notas.trim(),
        });
        onSendToCotizador({
          descripcion: nombre.trim(),
          cliente_nombre: cliente.trim(),
          costo_materiales: Math.round(totalMateriales),
          horas: Number(horas) || 0,
          pieza_unica: piezaUnica,
          madera_rescatada: maderaRescatada,
          lampara_id: created?.id,
          notas: notas.trim(),
        });
      } else {
        setSavedNotice("Lámpara guardada en tu catálogo");
        setTimeout(() => setSavedNotice(null), 2500);
      }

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            Armador de Lámparas
          </h2>
          <p className="text-sm text-stone-500">
            Enlaza componentes, calcula tu madera aquí mismo y genera la cotización sin copiar ni pegar.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {savedNotice}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna principal */}
        <div className="lg:col-span-2 space-y-5">
          {/* Datos básicos */}
          <div className="lalu-card p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nombre / Modelo de Lámpara *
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
                  Cliente (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Rafa Corces"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Notas de armado / detalle para el cliente
                </label>
                <input
                  type="text"
                  placeholder="Acabado natural, luz cálida 3000K, tensores negros..."
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:bg-white transition"
                />
              </div>
            </div>

            {/* 1. Componentes */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200/80 space-y-2.5">
              <label className="block text-xs font-semibold text-stone-800 uppercase tracking-wide">
                1. Componentes Eléctricos y Accesorios
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedCompId}
                  onChange={(e) => setSelectedCompId(e.target.value)}
                  className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900"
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
                  className="w-full sm:w-24 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-right tabular-nums"
                  placeholder="Cant."
                />
                <button
                  type="button"
                  onClick={handleAddComponent}
                  disabled={!selectedCompId}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white px-4 py-2 text-sm font-medium transition cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                  Agregar
                </button>
              </div>
            </div>

            {/* 2. Madera integrada en 1 paso */}
            <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 uppercase tracking-wide">
                  <Trees className="w-4 h-4 text-amber-600" />
                  2. Agregar Corte de Madera como Componente (cm)
                </div>
                <select
                  value={activeTabla?.id ?? ""}
                  onChange={(e) => setSelectedTablaId(e.target.value)}
                  className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-800"
                  title="Tabla de referencia usada para valorizar por cm³"
                >
                  {tablas.map((t) => (
                    <option key={t.id} value={t.id}>
                      Ref: {t.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <div className="col-span-2">
                  <label className="block text-[11px] text-stone-600 mb-0.5">Pieza</label>
                  <input
                    value={woodName}
                    onChange={(e) => setWoodName(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-600 mb-0.5">Cant.</label>
                  <input
                    type="number"
                    min="1"
                    value={woodQty}
                    onChange={(e) => setWoodQty(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-right tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-600 mb-0.5">Esp. (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={woodEsp}
                    onChange={(e) => setWoodEsp(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-right tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-600 mb-0.5">Ancho (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={woodAnc}
                    onChange={(e) => setWoodAnc(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-right tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-600 mb-0.5">Largo (cm)</label>
                  <input
                    type="number"
                    step="1"
                    value={woodLar}
                    onChange={(e) => setWoodLar(e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-right tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-amber-900 tabular-nums">
                  Valor estimado corte (c/IVA):{" "}
                  <strong>{formatCLP(woodPreview.costo_con_iva)}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleAddWoodInline}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar a la Lista
                </button>
              </div>
            </div>

            {/* Lista unificada de materiales (Componentes + Piezas de Madera) */}
            {(items.length > 0 || piezasMadera.length > 0) && (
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
                      const unitario = p.cantidad > 0 ? p.costo_con_iva / p.cantidad : p.costo_con_iva;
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
            )}

            {/* 3. Cotización instantánea enlazada */}
            <div className="rounded-2xl bg-stone-950 text-stone-100 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  3. Enlace Directo al Cotizador
                </div>
                <div className="text-xs text-stone-400 tabular-nums">
                  Materiales: {formatCLP(totalComponentes)} comp. + {formatCLP(totalMadera)} madera ={" "}
                  <span className="text-white font-semibold">{formatCLP(totalMateriales)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-[11px] text-stone-400 mb-1">
                    Horas de trabajo ({formatCLP(config.valor_hora)}/h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={horas}
                    onChange={(e) => setHoras(e.target.value)}
                    className="w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-2 text-sm text-white tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap gap-5 pt-3 sm:pt-4">
                  <UiverseSwitch
                    checked={piezaUnica}
                    onChange={setPiezaUnica}
                    label="Pieza Única"
                    badge={`+${Math.round(config.recargo_pieza_unica * 100)}%`}
                    dark
                  />
                  <UiverseSwitch
                    checked={maderaRescatada}
                    onChange={setMaderaRescatada}
                    label="Madera Rescatada"
                    badge={`+${Math.round(config.recargo_madera_rescatada * 100)}%`}
                    dark
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-stone-800">
                <div className="flex items-baseline gap-6 tabular-nums">
                  <div>
                    <div className="text-[11px] text-stone-400">Precio Sugerido (c/IVA)</div>
                    <div className="text-2xl font-bold text-amber-400">
                      {formatCLP(liveQuote.precioSugerido)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-stone-400">Ganancia Neta</div>
                    <div className="text-base font-semibold text-emerald-400">
                      {formatCLP(liveQuote.gananciaNeta)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveLampara(false)}
                    disabled={!nombre.trim() || saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 px-3.5 py-2.5 text-xs font-medium transition cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-4 h-4" />
                    Solo Guardar
                  </button>
                  <UiverseGoldButton
                    type="button"
                    onClick={() => handleSaveLampara(true)}
                    disabled={!nombre.trim() || saving}
                    className="px-4 py-2.5 text-xs"
                  >
                    <Calculator className="w-4 h-4" />
                    {saving ? "Creando..." : "Guardar y Cotizar al instante"}
                  </UiverseGoldButton>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Columna derecha: Lámparas guardadas */}
        <div className="lalu-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LampCeiling className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-stone-900">
                Lámparas Guardadas ({lamparas.length})
              </h3>
            </div>
          </div>
          {lamparas.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              Arma tu primera lámpara a la izquierda y guárdala para reutilizarla o cotizarla con 1 clic.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lamparas.map((l) => (
                <div
                  key={l.id}
                  className="p-3.5 rounded-xl border border-stone-200/80 bg-[#FAF8F5]/60 hover:border-amber-400/70 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-stone-900">{l.nombre}</div>
                      {l.cliente_opcional && (
                        <div className="text-xs text-stone-500">Cliente: {l.cliente_opcional}</div>
                      )}
                    </div>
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
                            cliente_nombre: l.cliente_opcional,
                            costo_materiales: l.costo_materiales,
                            lampara_id: l.id,
                            notas: l.notas,
                          })
                        }
                        className="text-xs text-amber-800 font-semibold px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200/80 transition cursor-pointer"
                      >
                        Cotizar
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLampara(l.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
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
