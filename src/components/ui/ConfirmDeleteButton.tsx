"use client";

import React, { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";

interface ConfirmDeleteButtonProps {
  onConfirm: () => void | Promise<void>;
  title?: string;
  label?: string;
  className?: string;
  iconClassName?: string;
}

export function ConfirmDeleteButton({
  onConfirm,
  title = "Eliminar",
  label = "¿Borrar?",
  className = "p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer",
  iconClassName = "w-4 h-4",
}: ConfirmDeleteButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);

  if (armed) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-red-600 text-white pl-2 pr-1 py-0.5 text-[11px] font-semibold shadow-xs">
        <button
          type="button"
          onClick={() => {
            setArmed(false);
            void onConfirm();
          }}
          className="hover:underline cursor-pointer whitespace-nowrap"
          title="Confirmar eliminación"
        >
          {label}
        </button>
        <button
          type="button"
          onClick={() => setArmed(false)}
          className="p-0.5 rounded hover:bg-red-700 cursor-pointer"
          title="Cancelar"
          aria-label="Cancelar eliminación"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setArmed(true)}
      className={className}
      title={title}
      aria-label={title}
    >
      <Trash2 className={iconClassName} />
    </button>
  );
}
