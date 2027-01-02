import { NextRequest, NextResponse } from "next/server";
import seedData from "@/lib/seed-data.json";
import { calcCotizacion } from "@/lib/calculations";
import {
  getSupabaseAdminClient,
  getWebWebhookServerStatus,
} from "@/lib/supabase/admin";
import { estimateWebQuote } from "@/lib/web-quote-estimator";
import type { Componente, LaluConfig } from "@/lib/types";

const BASE_ALLOWED_ORIGINS = [
  "https://lalulamparas.com",
  "https://www.lalulamparas.com",
  "https://lalu-lamparas.vercel.app",
  "http://localhost:3000",
];

const DEFAULT_CONFIG: LaluConfig = {
  id: 1,
  valor_hora: seedData.config.valor_hora,
  margen_base: seedData.config.margen_base,
  recargo_pieza_unica: seedData.config.recargo_pieza_unica,
  recargo_madera_rescatada: seedData.config.recargo_madera_rescatada,
  iva: seedData.config.iva,
  tasa_usd: seedData.config.tasa_usd,
};

// Rate limit simple en memoria por IP (máx. 15 solicitudes cada 10 minutos)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return false;
}

function getAllowedOrigins(): Set<string> {
  const extra = (process.env.ALLOWED_WEB_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return new Set([...BASE_ALLOWED_ORIGINS, ...extra]);
}

function getCorsHeaders(request: NextRequest): HeadersInit {
  const origin = request.headers.get("origin") || "";
  const allowedSet = getAllowedOrigins();
  const allowOrigin = allowedSet.has(origin) ? origin : "https://lalulamparas.com";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-lalu-token, Authorization",
    Vary: "Origin",
  };
}

function isMissingColumnError(message: string, code?: string): boolean {
  if (code === "42703") return true;
  return /origen|estado_revision|estado_comercial|enviada_en|cantidad|descuento_pct|extra_wifi|extra_cct|costo_envio_embalaje|cliente_perfil|desglose_calculo|receta_web|column .* does not exist/i.test(
    message
  );
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export async function GET(request: NextRequest) {
  const status = getWebWebhookServerStatus();
  return NextResponse.json(
    { ok: true, ...status },
    { status: 200, headers: getCorsHeaders(request) }
  );
}

export async function POST(request: NextRequest) {
  const corsHeaders = getCorsHeaders(request);

  // Bloqueo de orígenes desconocidos desde navegador
  const reqOrigin = (request.headers.get("origin") || "").trim();
  const authHeader = request.headers.get("authorization") || "";
  if (reqOrigin && !getAllowedOrigins().has(reqOrigin) && !authHeader.toLowerCase().startsWith("bearer ")) {
    return NextResponse.json(
      { ok: false, error: "Origen no autorizado." },
      { status: 403, headers: corsHeaders }
    );
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";

  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { ok: false, error: "Demasiadas solicitudes. Intenta nuevamente en unos minutos." },
      { status: 429, headers: corsHeaders }
    );
  }

  let body: Record<string, unknown>;
  try {
    const rawText = await request.text();
    body = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "Formato JSON inválido." },
      { status: 400, headers: corsHeaders }
    );
  }

  // Honeypot anti-spam: responder 200 silenciosamente si viene lleno
  const honeypot = typeof body.sitio_web === "string" ? body.sitio_web.trim() : "";
  if (honeypot.length > 0) {
    return NextResponse.json({ ok: true, ignored: true }, { status: 200, headers: corsHeaders });
  }

  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "El servidor aún no tiene configurada SUPABASE_SERVICE_ROLE_KEY en Vercel.",
      },
      { status: 503, headers: corsHeaders }
    );
  }

  // Validación de autenticación: token webhook o sesión válida de Supabase Auth (para botón de prueba)
  const expectedToken = (process.env.LALU_WEB_WEBHOOK_TOKEN || "").trim();
  if (expectedToken) {
    const headerToken = (request.headers.get("x-lalu-token") || "").trim();
    const queryToken = (request.nextUrl.searchParams.get("token") || "").trim();
    const bodyToken = typeof body.token === "string" ? body.token.trim() : "";
    const providedToken = headerToken || queryToken || bodyToken;

    let authorized = Boolean(providedToken && timingSafeEqualString(providedToken, expectedToken));

    if (!authorized) {
      const authHeader = request.headers.get("authorization") || "";
      const bearer = authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : "";
      if (bearer) {
        const { data, error } = await supabaseAdmin.auth.getUser(bearer);
        if (!error && data.user) authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { ok: false, error: "Token de webhook inválido o ausente." },
        { status: 401, headers: corsHeaders }
      );
    }
  }

  const nombre = typeof body.nombre === "string" ? body.nombre.trim().slice(0, 120) : "";
  const perfil = typeof body.perfil === "string" ? body.perfil.trim().slice(0, 80) : "";
  const correo = typeof body.correo === "string" ? body.correo.trim().slice(0, 160) : "";
  const ciudad = typeof body.ciudad === "string" ? body.ciudad.trim().slice(0, 120) : "";
  const tipo = typeof body.tipo === "string" ? body.tipo.trim().slice(0, 80) : "Lámpara colgante";
  const detalle = typeof body.detalle === "string" ? body.detalle.trim().slice(0, 2000) : "";
  const canalRaw = typeof body.canal === "string" ? body.canal.trim().toLowerCase() : "whatsapp";
  const canal: "whatsapp" | "correo" | "prueba" =
    canalRaw === "correo" ? "correo" : canalRaw === "prueba" ? "prueba" : "whatsapp";

  if (nombre.length < 2 || detalle.length < 4) {
    return NextResponse.json(
      {
        ok: false,
        error: "Se requieren al menos el nombre del cliente y los detalles del espacio.",
      },
      { status: 400, headers: corsHeaders }
    );
  }

  // Límite anti-flood persistente respaldado en Supabase (máx. 25 solicitudes web / 10 min)
  if (canal !== "prueba") {
    const tenMinAgo = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const floodCheck = await supabaseAdmin
      .from("cotizaciones")
      .select("id", { count: "exact", head: true })
      .neq("origen", "manual")
      .gte("created_at", tenMinAgo);
    if (!floodCheck.error && (floodCheck.count ?? 0) >= 25) {
      return NextResponse.json(
        { ok: false, error: "Límite temporal de solicitudes alcanzado. Intenta más tarde." },
        { status: 429, headers: corsHeaders }
      );
    }
  }

  const medidas =
    body.medidas && typeof body.medidas === "object"
      ? (body.medidas as {
          espacio?: string | null;
          largoMesa?: number | null;
          largoViga?: number | null;
          largoCables?: number | null;
          alturaTecho?: number | null;
        })
      : null;

  // Leer configuración, catálogo vivo y últimas cotizaciones desde Supabase
  const [cfgRes, compRes, latestRes, maxNumRes] = await Promise.all([
    supabaseAdmin.from("lalu_config").select("*").eq("id", 1).maybeSingle(),
    supabaseAdmin.from("componentes").select("*"),
    supabaseAdmin
      .from("cotizaciones")
      .select("id, numero_cotizacion, cliente_correo, descripcion, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
    supabaseAdmin
      .from("cotizaciones")
      .select("numero_cotizacion")
      .order("numero_cotizacion", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const config: LaluConfig = cfgRes.data
    ? ({ ...DEFAULT_CONFIG, ...(cfgRes.data as LaluConfig) } as LaluConfig)
    : DEFAULT_CONFIG;
  const componentes: Componente[] = Array.isArray(compRes.data)
    ? (compRes.data as Componente[])
    : [];

  const estimate = estimateWebQuote(
    {
      nombre,
      perfil,
      correo,
      ciudad,
      tipo,
      detalle,
      canal,
      medidas,
    },
    config,
    componentes
  );

  // Deduplicación de 60 segundos para evitar duplicados si el cliente hace doble clic
  const recentRows = Array.isArray(latestRes.data) ? latestRes.data : [];
  const nowMs = Date.now();
  const duplicateRow = recentRows.find((row) => {
    if (!row.created_at) return false;
    const ageMs = nowMs - new Date(row.created_at).getTime();
    if (ageMs < 0 || ageMs > 60000) return false;
    return (
      String(row.cliente_correo || "").toLowerCase() === estimate.cliente_correo.toLowerCase() &&
      String(row.descripcion || "").toLowerCase() === estimate.descripcion.toLowerCase()
    );
  });

  if (duplicateRow && canal !== "prueba") {
    return NextResponse.json(
      {
        ok: true,
        duplicate: true,
        id: duplicateRow.id,
        numero_cotizacion: duplicateRow.numero_cotizacion,
      },
      { status: 200, headers: corsHeaders }
    );
  }

  const maxFromQuery = Number(maxNumRes.data?.numero_cotizacion) || 0;
  const maxNum = Math.max(
    maxFromQuery,
    recentRows.reduce((max, r) => Math.max(max, Number(r.numero_cotizacion) || 0), 0)
  );
  const nextNum = maxNum + 1;

  const fullInsert = {
    numero_cotizacion: nextNum,
    descripcion: estimate.descripcion,
    cliente_nombre: estimate.cliente_nombre,
    cliente_correo: estimate.cliente_correo,
    cliente_telefono: "",
    cliente_ciudad: estimate.cliente_ciudad,
    cliente_perfil: estimate.cliente_perfil,
    lampara_id: null,
    costo_materiales: estimate.costo_materiales,
    horas: estimate.horas,
    pieza_unica: estimate.pieza_unica,
    madera_rescatada: estimate.madera_rescatada,
    notas: estimate.notas,
    origen: estimate.origen,
    estado_revision: estimate.estado_revision,
    estado_comercial: "pendiente",
    cantidad: 1,
    descuento_pct: 0,
    extra_wifi: false,
    extra_cct: false,
    costo_envio_embalaje: 0,
    desglose_calculo: estimate.desglose_calculo,
  };

  let inserted: { id?: string; numero_cotizacion?: number | null } | null = null;
  let migrationPending = false;

  const primaryInsert = await supabaseAdmin
    .from("cotizaciones")
    .insert(fullInsert)
    .select("id, numero_cotizacion")
    .single();

  if (primaryInsert.error) {
    if (isMissingColumnError(primaryInsert.error.message, primaryInsert.error.code)) {
      migrationPending = true;
      const fallbackNotes = `[WEB · POR REVISAR${estimate.cliente_perfil ? ` · ${estimate.cliente_perfil}` : ""}] ${estimate.notas}`.trim();
      const fallbackInsert = await supabaseAdmin
        .from("cotizaciones")
        .insert({
          numero_cotizacion: nextNum,
          descripcion: estimate.descripcion,
          cliente_nombre: estimate.cliente_nombre,
          cliente_correo: estimate.cliente_correo,
          cliente_telefono: "",
          cliente_ciudad: estimate.cliente_ciudad,
          lampara_id: null,
          costo_materiales: estimate.costo_materiales,
          horas: estimate.horas,
          pieza_unica: estimate.pieza_unica,
          madera_rescatada: estimate.madera_rescatada,
          notas: fallbackNotes,
        })
        .select("id, numero_cotizacion")
        .single();

      if (fallbackInsert.error) {
        return NextResponse.json(
          { ok: false, error: fallbackInsert.error.message },
          { status: 500, headers: corsHeaders }
        );
      }
      inserted = fallbackInsert.data;
    } else {
      return NextResponse.json(
        { ok: false, error: primaryInsert.error.message },
        { status: 500, headers: corsHeaders }
      );
    }
  } else {
    inserted = primaryInsert.data;
  }

  const calc = calcCotizacion(
    estimate.costo_materiales,
    estimate.horas,
    estimate.pieza_unica,
    estimate.madera_rescatada,
    config
  );

  return NextResponse.json(
    {
      ok: true,
      id: inserted?.id ?? null,
      numero_cotizacion: inserted?.numero_cotizacion ?? nextNum,
      precio_sugerido: calc.precioSugerido,
      estado_revision: "por_revisar",
      migrationPending,
    },
    { status: 201, headers: corsHeaders }
  );
}
