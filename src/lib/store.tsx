"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import seedData from "./seed-data.json";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "./supabase/client";
import type {
  ClienteMadera,
  Componente,
  Cotizacion,
  LaluConfig,
  Lampara,
} from "./types";

interface StoreContextValue {
  loading: boolean;
  syncing: boolean;
  error: string | null;
  clearError: () => void;
  refreshCloud: () => Promise<void>;
  isCloud: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  importExcelSeed: () => Promise<void>;

  config: LaluConfig;
  updateConfig: (next: Partial<LaluConfig>) => Promise<void>;

  componentes: Componente[];
  addComponente: (item: Omit<Componente, "id">) => Promise<void>;
  updateComponente: (id: string, patch: Partial<Componente>) => Promise<void>;
  deleteComponente: (id: string) => Promise<void>;

  lamparas: Lampara[];
  addLampara: (item: Omit<Lampara, "id">) => Promise<Lampara | null>;
  updateLampara: (id: string, patch: Partial<Lampara>) => Promise<void>;
  deleteLampara: (id: string) => Promise<void>;

  cotizaciones: Cotizacion[];
  addCotizacion: (item: Omit<Cotizacion, "id">) => Promise<void>;
  updateCotizacion: (id: string, patch: Partial<Cotizacion>) => Promise<void>;
  deleteCotizacion: (id: string) => Promise<void>;

  clientesMadera: ClienteMadera[];
  addClienteMadera: (item: Omit<ClienteMadera, "id">) => Promise<void>;
  updateClienteMadera: (id: string, patch: Partial<ClienteMadera>) => Promise<void>;
  deleteClienteMadera: (id: string) => Promise<void>;
}

const DEFAULT_CONFIG: LaluConfig = {
  id: 1,
  valor_hora: seedData.config.valor_hora,
  margen_base: seedData.config.margen_base,
  recargo_pieza_unica: seedData.config.recargo_pieza_unica,
  recargo_madera_rescatada: seedData.config.recargo_madera_rescatada,
  iva: seedData.config.iva,
  tasa_usd: seedData.config.tasa_usd,
};

const LS_KEY = "lalu_lamparas_local_v1";

function buildLocalSeed() {
  return {
    config: DEFAULT_CONFIG,
    componentes: seedData.components.map((c, idx) => ({
      id: `comp-${idx + 1}`,
      nombre: c.nombre,
      categoria: c.categoria,
      precio_unitario: c.precio_unitario,
      unidad: c.unidad,
      stock: c.stock,
      link: c.link,
      origen: (c.origen === "Alibaba" ? "Alibaba" : "Local") as "Local" | "Alibaba",
    })),
    lamparas: [] as Lampara[],
    cotizaciones: seedData.quotes.map((q, idx) => ({
      id: `quote-${idx + 1}`,
      numero_cotizacion: idx + 1,
      descripcion: q.descripcion,
      cliente_nombre: "",
      cliente_correo: "",
      cliente_telefono: "",
      cliente_ciudad: "",
      lampara_id: null,
      costo_materiales: q.costo_materiales,
      horas: q.horas,
      pieza_unica: q.pieza_unica,
      madera_rescatada: q.madera_rescatada,
      notas: "",
    })),
    clientesMadera: [] as ClienteMadera[],
  };
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const isCloud = isSupabaseConfigured();
  const supabase = getSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [config, setConfig] = useState<LaluConfig>(DEFAULT_CONFIG);
  const [componentes, setComponentes] = useState<Componente[]>([]);
  const [lamparas, setLamparas] = useState<Lampara[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [clientesMadera, setClientesMadera] = useState<ClienteMadera[]>([]);

  const clearError = () => setError(null);

  const persistLocal = useCallback(
    (next: {
      config?: LaluConfig;
      componentes?: Componente[];
      lamparas?: Lampara[];
      cotizaciones?: Cotizacion[];
      clientesMadera?: ClienteMadera[];
    }) => {
      if (isCloud) return;
      try {
        const current = {
          config: next.config ?? config,
          componentes: next.componentes ?? componentes,
          lamparas: next.lamparas ?? lamparas,
          cotizaciones: next.cotizaciones ?? cotizaciones,
          clientesMadera: next.clientesMadera ?? clientesMadera,
        };
        localStorage.setItem(LS_KEY, JSON.stringify(current));
      } catch {
        setError("No se pudo guardar en el almacenamiento local del navegador.");
      }
    },
    [isCloud, config, componentes, lamparas, cotizaciones, clientesMadera]
  );

  const loadCloudData = useCallback(
    async (silent = false) => {
      if (!supabase) return;
      if (silent) setSyncing(true);
      else setLoading(true);
      try {
        const [cfgRes, compRes, lampRes, cotRes, cliRes] = await Promise.all([
          supabase.from("lalu_config").select("*").eq("id", 1).maybeSingle(),
          supabase.from("componentes").select("*").order("created_at", { ascending: true }),
          supabase.from("lamparas").select("*").order("created_at", { ascending: false }),
          supabase.from("cotizaciones").select("*").order("created_at", { ascending: false }),
          supabase.from("clientes_madera").select("*").order("created_at", { ascending: false }),
        ]);

        const firstErr =
          cfgRes.error || compRes.error || lampRes.error || cotRes.error || cliRes.error;
        if (firstErr) setError(firstErr.message);

        if (cfgRes.data) setConfig(cfgRes.data as LaluConfig);
        if (compRes.data) setComponentes(compRes.data as Componente[]);
        if (lampRes.data) setLamparas(lampRes.data as Lampara[]);
        if (cotRes.data) setCotizaciones(cotRes.data as Cotizacion[]);
        if (cliRes.data) setClientesMadera(cliRes.data as ClienteMadera[]);
      } finally {
        if (silent) setSyncing(false);
        else setLoading(false);
      }
    },
    [supabase]
  );

  const refreshCloud = useCallback(async () => {
    if (!isCloud || !user) return;
    await loadCloudData(true);
  }, [isCloud, user, loadCloudData]);

  // Sincronización automática entre PC y celular al volver a la ventana y cada 30s
  useEffect(() => {
    if (!isCloud || !user) return;
    let lastSync = Date.now();

    const triggerSync = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastSync < 3000) return;
      lastSync = now;
      void loadCloudData(true);
    };

    const onFocus = () => triggerSync();
    const onVisibility = () => triggerSync();

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(triggerSync, 30000);

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [isCloud, user, loadCloudData]);

  const checkErr = useCallback(
    (res: { error: { message: string } | null }) => {
      if (res.error) {
        setError(res.error.message);
        void loadCloudData();
        return true;
      }
      return false;
    },
    [loadCloudData]
  );

  useEffect(() => {
    if (!isCloud || !supabase) {
      const id = window.setTimeout(() => {
        try {
          const raw = localStorage.getItem(LS_KEY);
          const parsed = raw ? JSON.parse(raw) : buildLocalSeed();
          if (!raw) localStorage.setItem(LS_KEY, JSON.stringify(parsed));
          setConfig(parsed.config ?? DEFAULT_CONFIG);
          setComponentes(parsed.componentes ?? []);
          setLamparas(parsed.lamparas ?? []);
          setCotizaciones(parsed.cotizaciones ?? []);
          setClientesMadera(parsed.clientesMadera ?? []);
        } catch {
          const seed = buildLocalSeed();
          setConfig(seed.config);
          setComponentes(seed.componentes);
          setCotizaciones(seed.cotizaciones);
        }
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(id);
    }

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        loadCloudData();
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        loadCloudData();
      } else {
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [isCloud, supabase, loadCloudData]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) return "Supabase no configurado";
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    return err ? err.message : null;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const importExcelSeed = async () => {
    if (componentes.length > 0 || cotizaciones.length > 0) return;
    const seed = buildLocalSeed();
    if (!isCloud || !supabase) {
      setConfig(seed.config);
      setComponentes(seed.componentes);
      setCotizaciones(seed.cotizaciones);
      persistLocal(seed);
      return;
    }

    const r1 = await supabase.from("lalu_config").upsert(DEFAULT_CONFIG);
    if (checkErr(r1)) return;
    const r2 = await supabase
      .from("componentes")
      .insert(
        seed.componentes.map((c) => {
          const copy: Partial<Componente> = { ...c };
          delete copy.id;
          return copy;
        })
      );
    if (checkErr(r2)) return;
    const r3 = await supabase
      .from("cotizaciones")
      .insert(
        seed.cotizaciones.map((c) => {
          const copy: Partial<Cotizacion> = { ...c };
          delete copy.id;
          return copy;
        })
      );
    if (checkErr(r3)) return;
    await loadCloudData();
  };

  const isMissingSchemaColumn = (err?: { message?: string; code?: string } | null) => {
    if (!err) return false;
    if (err.code === "42703") return true;
    return /origen|estado_revision|estado_comercial|enviada_en|cantidad|descuento_pct|extra_wifi|extra_cct|costo_envio_embalaje|cliente_perfil|desglose_calculo|receta_web|correo|ciudad|cotizacion_id|fecha_entrega_estimada|starken_codigo|stock_descontado|column .* does not exist/i.test(
      err.message || ""
    );
  };

  const updateConfig = async (next: Partial<LaluConfig>) => {
    const updated = { ...config, ...next };
    setConfig(updated);
    if (isCloud && supabase) {
      const res = await supabase
        .from("lalu_config")
        .upsert({ ...updated, id: 1, updated_at: new Date().toISOString() });
      if (res.error && isMissingSchemaColumn(res.error)) {
        const classicConfig = { ...updated };
        delete classicConfig.receta_web;
        await supabase
          .from("lalu_config")
          .upsert({ ...classicConfig, id: 1, updated_at: new Date().toISOString() });
        setError(
          "Para guardar la receta web en Supabase, ejecuta el SQL de migración en Configuración → Conexión WordPress."
        );
        return;
      }
      checkErr(res);
    } else {
      persistLocal({ config: updated });
    }
  };

  const addComponente = async (item: Omit<Componente, "id">) => {
    if (isCloud && supabase) {
      const res = await supabase.from("componentes").insert(item).select().single();
      if (!checkErr(res) && res.data) {
        setComponentes((prev) => [...prev, res.data as Componente]);
      }
    } else {
      const created: Componente = { ...item, id: crypto.randomUUID() };
      const next = [...componentes, created];
      setComponentes(next);
      persistLocal({ componentes: next });
    }
  };

  const updateComponente = async (id: string, patch: Partial<Componente>) => {
    const next = componentes.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setComponentes(next);
    if (isCloud && supabase) {
      const res = await supabase.from("componentes").update(patch).eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ componentes: next });
    }
  };

  const deleteComponente = async (id: string) => {
    const next = componentes.filter((c) => c.id !== id);
    setComponentes(next);
    if (isCloud && supabase) {
      const res = await supabase.from("componentes").delete().eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ componentes: next });
    }
  };

  const addLampara = async (item: Omit<Lampara, "id">): Promise<Lampara | null> => {
    if (isCloud && supabase) {
      const res = await supabase.from("lamparas").insert(item).select().single();
      if (checkErr(res) || !res.data) return null;
      const created = res.data as Lampara;
      setLamparas((prev) => [created, ...prev]);
      return created;
    } else {
      const created: Lampara = {
        ...item,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      const next = [created, ...lamparas];
      setLamparas(next);
      persistLocal({ lamparas: next });
      return created;
    }
  };

  const updateLampara = async (id: string, patch: Partial<Lampara>) => {
    const next = lamparas.map((l) => (l.id === id ? { ...l, ...patch } : l));
    setLamparas(next);
    if (isCloud && supabase) {
      const res = await supabase.from("lamparas").update(patch).eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ lamparas: next });
    }
  };

  const deleteLampara = async (id: string) => {
    const next = lamparas.filter((l) => l.id !== id);
    setLamparas(next);
    if (isCloud && supabase) {
      const res = await supabase.from("lamparas").delete().eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ lamparas: next });
    }
  };

  const addCotizacion = async (item: Omit<Cotizacion, "id">) => {
    const maxNum = cotizaciones.reduce(
      (max, c, idx) => Math.max(max, c.numero_cotizacion ?? idx + 1),
      0
    );
    const nextNum = item.numero_cotizacion ?? maxNum + 1;
    const withNum: Omit<Cotizacion, "id"> = {
      ...item,
      numero_cotizacion: nextNum,
      origen: item.origen ?? "manual",
      estado_revision: item.estado_revision ?? "lista",
      estado_comercial: item.estado_comercial ?? "pendiente",
      cantidad: item.cantidad ?? 1,
      descuento_pct: item.descuento_pct ?? 0,
      extra_wifi: item.extra_wifi ?? false,
      extra_cct: item.extra_cct ?? false,
      costo_envio_embalaje: item.costo_envio_embalaje ?? 0,
      cliente_perfil: item.cliente_perfil ?? "",
      desglose_calculo: item.desglose_calculo ?? null,
    };

    if (isCloud && supabase) {
      const res = await supabase.from("cotizaciones").insert(withNum).select().single();
      if (res.error && isMissingSchemaColumn(res.error)) {
        const classicPayload = { ...withNum };
        delete classicPayload.origen;
        delete classicPayload.estado_revision;
        delete classicPayload.estado_comercial;
        delete classicPayload.enviada_en;
        delete classicPayload.cantidad;
        delete classicPayload.descuento_pct;
        delete classicPayload.extra_wifi;
        delete classicPayload.extra_cct;
        delete classicPayload.costo_envio_embalaje;
        delete classicPayload.cliente_perfil;
        delete classicPayload.desglose_calculo;
        const fallbackRes = await supabase
          .from("cotizaciones")
          .insert(classicPayload)
          .select()
          .single();
        if (!checkErr(fallbackRes) && fallbackRes.data) {
          setCotizaciones((prev) => [fallbackRes.data as Cotizacion, ...prev]);
        }
        return;
      }
      if (!checkErr(res) && res.data) {
        setCotizaciones((prev) => [res.data as Cotizacion, ...prev]);
      }
    } else {
      const created: Cotizacion = {
        ...withNum,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      const next = [created, ...cotizaciones];
      setCotizaciones(next);
      persistLocal({ cotizaciones: next });
    }
  };

  const updateCotizacion = async (id: string, patch: Partial<Cotizacion>) => {
    const next = cotizaciones.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setCotizaciones(next);
    if (isCloud && supabase) {
      const res = await supabase.from("cotizaciones").update(patch).eq("id", id);
      if (res.error && isMissingSchemaColumn(res.error)) {
        const classicPatch = { ...patch };
        delete classicPatch.origen;
        delete classicPatch.estado_revision;
        delete classicPatch.estado_comercial;
        delete classicPatch.enviada_en;
        delete classicPatch.cantidad;
        delete classicPatch.descuento_pct;
        delete classicPatch.extra_wifi;
        delete classicPatch.extra_cct;
        delete classicPatch.costo_envio_embalaje;
        delete classicPatch.cliente_perfil;
        delete classicPatch.desglose_calculo;
        if (Object.keys(classicPatch).length > 0) {
          const fallbackRes = await supabase
            .from("cotizaciones")
            .update(classicPatch)
            .eq("id", id);
          checkErr(fallbackRes);
        }
        return;
      }
      checkErr(res);
    } else {
      persistLocal({ cotizaciones: next });
    }
  };

  const deleteCotizacion = async (id: string) => {
    const next = cotizaciones.filter((c) => c.id !== id);
    setCotizaciones(next);
    if (isCloud && supabase) {
      const res = await supabase.from("cotizaciones").delete().eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ cotizaciones: next });
    }
  };

  const addClienteMadera = async (item: Omit<ClienteMadera, "id">) => {
    if (isCloud && supabase) {
      const res = await supabase.from("clientes_madera").insert(item).select().single();
      if (res.error && isMissingSchemaColumn(res.error)) {
        const classicItem = { ...item };
        delete classicItem.correo;
        delete classicItem.ciudad;
        delete classicItem.cotizacion_id;
        delete classicItem.fecha_entrega_estimada;
        delete classicItem.starken_codigo;
        delete classicItem.stock_descontado;
        const fallbackRes = await supabase
          .from("clientes_madera")
          .insert(classicItem)
          .select()
          .single();
        if (!checkErr(fallbackRes) && fallbackRes.data) {
          setClientesMadera((prev) => [fallbackRes.data as ClienteMadera, ...prev]);
        }
        return;
      }
      if (!checkErr(res) && res.data) {
        setClientesMadera((prev) => [res.data as ClienteMadera, ...prev]);
      }
    } else {
      const created: ClienteMadera = {
        ...item,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      const next = [created, ...clientesMadera];
      setClientesMadera(next);
      persistLocal({ clientesMadera: next });
    }
  };

  const updateClienteMadera = async (id: string, patch: Partial<ClienteMadera>) => {
    const next = clientesMadera.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setClientesMadera(next);
    if (isCloud && supabase) {
      const res = await supabase.from("clientes_madera").update(patch).eq("id", id);
      if (res.error && isMissingSchemaColumn(res.error)) {
        const classicPatch = { ...patch };
        delete classicPatch.correo;
        delete classicPatch.ciudad;
        delete classicPatch.cotizacion_id;
        delete classicPatch.fecha_entrega_estimada;
        delete classicPatch.starken_codigo;
        delete classicPatch.stock_descontado;
        if (Object.keys(classicPatch).length > 0) {
          const fallbackRes = await supabase
            .from("clientes_madera")
            .update(classicPatch)
            .eq("id", id);
          checkErr(fallbackRes);
        }
        return;
      }
      checkErr(res);
    } else {
      persistLocal({ clientesMadera: next });
    }
  };

  const deleteClienteMadera = async (id: string) => {
    const next = clientesMadera.filter((c) => c.id !== id);
    setClientesMadera(next);
    if (isCloud && supabase) {
      const res = await supabase.from("clientes_madera").delete().eq("id", id);
      checkErr(res);
    } else {
      persistLocal({ clientesMadera: next });
    }
  };

  return (
    <StoreContext.Provider
      value={{
        loading,
        syncing,
        error,
        clearError,
        refreshCloud,
        isCloud,
        user,
        signIn,
        signOut,
        importExcelSeed,
        config,
        updateConfig,
        componentes,
        addComponente,
        updateComponente,
        deleteComponente,
        lamparas,
        addLampara,
        updateLampara,
        deleteLampara,
        cotizaciones,
        addCotizacion,
        updateCotizacion,
        deleteCotizacion,
        clientesMadera,
        addClienteMadera,
        updateClienteMadera,
        deleteClienteMadera,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
