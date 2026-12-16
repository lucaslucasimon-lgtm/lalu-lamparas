"use client";

import React, { useState } from "react";
import { X, Save, Database, KeyRound } from "lucide-react";
import { useStore } from "@/lib/store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function ConfigModal({ onClose }: { onClose: () => void }) {
  const { config, updateConfig, importExcelSeed, componentes, cotizaciones, isCloud } = useStore();

  const [valorHora, setValorHora] = useState(String(config.valor_hora));
  const [margenBase, setMargenBase] = useState(String(Math.round(config.margen_base * 100)));
  const [recargoPiezaUnica, setRecargoPiezaUnica] = useState(
    String(Math.round(config.recargo_pieza_unica * 100))
  );
  const [recargoMadera, setRecargoMadera] = useState(
    String(Math.round(config.recargo_madera_rescatada * 100))
  );
  const [iva, setIva] = useState(String(Math.round(config.iva * 100)));
  const [tasaUsd, setTasaUsd] = useState(String(config.tasa_usd));
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [updatingPw, setUpdatingPw] = useState(false);

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      setPwMsg("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setUpdatingPw(true);
    setPwMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) setPwMsg(error.message);
      else {
        setNewPassword("");
        setPwMsg("Contraseña actualizada correctamente.");
      }
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateConfig({
        valor_hora: Number(valorHora) || 0,
        margen_base: (Number(margenBase) || 0) / 100,
        recargo_pieza_unica: (Number(recargoPiezaUnica) || 0) / 100,
        recargo_madera_rescatada: (Number(recargoMadera) || 0) / 100,
        iva: (Number(iva) || 0) / 100,
        tasa_usd: Number(tasaUsd) || 950,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await importExcelSeed();
      onClose();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50">
          <div>
            <h2 className="text-base font-bold text-stone-900">Configuración rápida</h2>
            <p className="text-xs text-stone-500">Parámetros precargados desde tu Excel Lalú</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Valor Hora Mano de Obra (CLP)
              </label>
              <input
                type="number"
                step="0.01"
                value={valorHora}
                onChange={(e) => setValorHora(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Margen de Ganancia Base (%)
              </label>
              <input
                type="number"
                step="1"
                value={margenBase}
                onChange={(e) => setMargenBase(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Recargo Pieza Única (%)
              </label>
              <input
                type="number"
                step="1"
                value={recargoPiezaUnica}
                onChange={(e) => setRecargoPiezaUnica(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Recargo Madera Rescatada (%)
              </label>
              <input
                type="number"
                step="1"
                value={recargoMadera}
                onChange={(e) => setRecargoMadera(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                IVA / Boleta (%)
              </label>
              <input
                type="number"
                step="1"
                value={iva}
                onChange={(e) => setIva(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Tasa USD Referencia (CLP)
              </label>
              <input
                type="number"
                step="1"
                value={tasaUsd}
                onChange={(e) => setTasaUsd(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>
          </div>

          {componentes.length === 0 && cotizaciones.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                Tu base de datos está vacía. Puedes importar los 39 componentes y 36 cotizaciones del Excel.
              </div>
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? "Importando..." : "Importar Excel"}
              </button>
            </div>
          )}

          {isCloud && (
            <div className="pt-3 border-t border-stone-200 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                Cambiar Contraseña de Acceso
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  minLength={6}
                  placeholder="Nueva contraseña (mín. 6 caracteres)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-900"
                />
                <button
                  type="button"
                  onClick={() => void handleChangePassword()}
                  disabled={updatingPw || !newPassword}
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-white text-xs font-medium cursor-pointer disabled:opacity-40"
                >
                  {updatingPw ? "Guardando..." : "Actualizar"}
                </button>
              </div>
              {pwMsg && <p className="text-xs text-stone-600">{pwMsg}</p>}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-stone-300 text-sm text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
