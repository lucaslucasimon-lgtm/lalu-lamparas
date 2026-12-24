"use client";

import React, { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import {
  BANK_TRANSFER_TEXT,
  LALU_CONTACT,
  copyTextSafely,
  getWhatsAppChatUrl,
} from "@/lib/export";

export default function DatosTransferenciaPage() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextSafely(BANK_TRANSFER_TEXT);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <main className="min-h-screen bg-[#FDFBF7] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E0D6] shadow-[0_8px_30px_-16px_rgba(28,25,23,0.12)] p-7 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-lalu.png"
            alt="Logo Lalú Lámparas"
            className="w-16 h-16 object-contain"
          />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-stone-950">
              {LALU_CONTACT.brand}
            </h1>
            <p className="text-xs text-stone-500">Datos para transferencia</p>
          </div>
        </div>

        <div className="rounded-xl bg-[#F6F2EB] border border-[#E6E0D6] p-5 space-y-1 text-sm text-stone-800 select-all">
          <p className="font-bold text-stone-950">{LALU_CONTACT.razonSocial}</p>
          <p>{LALU_CONTACT.rut}</p>
          <p>{LALU_CONTACT.banco}</p>
          <p>{LALU_CONTACT.tipoCuenta}</p>
          <p className="font-bold text-stone-950 tabular-nums">
            {LALU_CONTACT.numeroCuenta}
          </p>
          <p>{LALU_CONTACT.email}</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white py-3 text-sm font-semibold transition active:scale-[0.98] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                ¡Copiado! Pégalo en tu app del banco
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar datos para app bancaria
              </>
            )}
          </button>

          <a
            href={getWhatsAppChatUrl("te envío el comprobante de transferencia")}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#157A42] hover:bg-[#116436] text-white py-2.5 text-xs font-semibold transition active:scale-[0.98]"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar comprobante por WhatsApp
          </a>
        </div>

        <p className="text-center text-[11px] text-stone-500">
          {LALU_CONTACT.email} · {LALU_CONTACT.whatsappDisplay}
        </p>
      </div>
    </main>
  );
}
