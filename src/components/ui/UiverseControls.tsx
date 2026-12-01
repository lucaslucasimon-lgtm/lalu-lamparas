"use client";

import React from "react";

interface UiverseSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  badge?: string;
  dark?: boolean;
}

/**
 * Uiverse-inspired tactile toggle switch (accessible native checkbox + smooth brass thumb)
 */
export function UiverseSwitch({
  checked,
  onChange,
  label,
  badge,
  dark = false,
}: UiverseSwitchProps) {
  return (
    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none group">
      <span className="relative inline-flex items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={`w-10 h-5.5 rounded-full transition-colors duration-200 border peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500 peer-focus-visible:ring-offset-2 ${
            checked
              ? "bg-amber-500 border-amber-500"
              : dark
              ? "bg-stone-800 border-stone-700"
              : "bg-stone-200 border-stone-300"
          }`}
        />
        <span
          className={`absolute left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-4.5" : "translate-x-0"
          }`}
        />
      </span>
      <span
        className={`text-xs sm:text-sm font-medium transition-colors ${
          dark
            ? "text-stone-200 group-hover:text-white"
            : "text-stone-700 group-hover:text-stone-950"
        }`}
      >
        {label}
        {badge && (
          <span
            className={`ml-1.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
              checked
                ? "bg-amber-500/20 text-amber-600"
                : dark
                ? "bg-stone-800 text-stone-400"
                : "bg-stone-100 text-stone-500"
            }`}
          >
            {badge}
          </span>
        )}
      </span>
    </label>
  );
}

interface UiverseGoldButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

/**
 * Uiverse-inspired sheen-on-hover primary CTA button
 */
export function UiverseGoldButton({
  children,
  className = "",
  ...props
}: UiverseGoldButtonProps) {
  return (
    <button
      {...props}
      className={`uiverse-gold-btn inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-stone-950 font-bold shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Uiverse-inspired warm sun-ring loader
 */
export function UiverseLoader({ label = "Cargando Lalú Lámparas..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="uiverse-sun-loader" role="status" aria-label={label} />
      <span className="text-xs font-medium text-stone-500 tracking-wide">{label}</span>
    </div>
  );
}
