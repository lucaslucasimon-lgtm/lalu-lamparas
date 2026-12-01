"use client";

import React, { useState } from "react";
import { LampCeiling, Lock } from "lucide-react";
import { useStore } from "@/lib/store";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { isCloud, user, loading, signIn, signUp } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-600">
        <div className="flex items-center gap-3 text-sm font-medium">
          <LampCeiling className="w-5 h-5 text-amber-600 animate-pulse" />
          Cargando Lalú Lámparas...
        </div>
      </div>
    );
  }

  if (!isCloud || user) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        const err = await signIn(email, password);
        if (err) setError(err);
      } else {
        const err = await signUp(email, password);
        if (err) setError(err);
        else setInfo("Cuenta creada. Revisa tu correo si Supabase solicita confirmación, o inicia sesión.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-stone-200 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center">
            <LampCeiling className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">Lalú Lámparas</h1>
            <p className="text-xs text-stone-500">Taller, Cotizador & Madera a Pedido</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="taller@lalulamparas.cl"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </div>
          )}
          {info && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white py-2.5 text-sm font-medium transition cursor-pointer disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {submitting ? "Procesando..." : mode === "login" ? "Ingresar al Taller" : "Crear Cuenta"}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
              setInfo(null);
            }}
            className="text-xs text-stone-500 hover:text-amber-700 underline cursor-pointer"
          >
            {mode === "login" ? "¿Primera vez? Crear cuenta privada" : "Ya tengo cuenta, iniciar sesión"}
          </button>
        </div>
      </div>
    </div>
  );
}
