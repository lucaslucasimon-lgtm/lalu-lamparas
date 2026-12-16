"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useStore } from "@/lib/store";
import { UiverseLoader } from "./ui/UiverseControls";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { isCloud, user, loading, signIn } = useStore();
  const [email, setEmail] = useState("lucaslucasimon@gmail.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <UiverseLoader />
      </div>
    );
  }

  if (!isCloud || user) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const err = await signIn(email, password);
      if (err) setError("Correo o contraseña incorrectos.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] p-4">
      <div className="w-full max-w-md lalu-card p-8">
        <div className="flex flex-col items-center text-center gap-2 mb-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-lalu.png"
            alt="Logo Lalú Lámparas"
            className="w-20 h-20 object-contain"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-950">Lalú Lámparas</h1>
            <p className="text-xs text-stone-500">Acceso privado · Taller & Cotizador</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="lucaslucasimon@gmail.com"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white py-2.5 text-sm font-medium transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {submitting ? "Ingresando..." : "Ingresar al Taller"}
          </button>
        </form>
      </div>
    </div>
  );
}
