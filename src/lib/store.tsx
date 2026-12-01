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
  MaderaTabla,
} from "./types";

interface StoreContextValue {
  loading: boolean;
  error: string | null;
  clearError: () => void;
  isCloud: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  importExcelSeed: () => Promise<void>;

  config: LaluConfig;
  updateConfig: (next: Partial<LaluConfig>) => Promise<void>;

  componentes: Componente[];
  addComponente: (item: Omit<Componente, "id">) => Promise<void>;
  updateComponente: (id: string, patch: Partial<Componente>) => Promise<void>;
  deleteComponente: (id: string) => Promise<void>;

  tablas: MaderaTabla[];
  addTabla: (item: Omit<MaderaTabla, "id">) => Promise<void>;
  updateTabla: (id: string, patch: Partial<MaderaTabla>) => Promise<void>;
  deleteTabla: (id: string) => Promise<void>;

  lamparas: Lampara[];
  addLampara: (item: Omit<Lampara, "id">) => Promise<Lampara>;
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

const DEFAULT_TABLA: MaderaTabla = {
  id: "tabla-default-1",
  nombre: "Tabla Original 1x6x6 (Base)",
  espesor: 1,
  espesor_unidad: "pulgada",
  ancho: 6,
  ancho_unidad: "pulgada",
  largo: 6,
  largo_unidad: "pie",
  precio_neto: 12948,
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
    tablas: [DEFAULT_TABLA],
    lamparas: [] as Lampara[],
    cotizaciones: seedData.quotes.map((q, idx) => ({
      id: `quote-${idx + 1}`,
      descripcion: q.descripcion,
      cliente_nombre: "",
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
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const clearError = () => setError(null);
  const checkErr = (res: { error: { message: string } | null }) => {
    if (res.error) setError(res.error.message);
    return Boolean(res.error);
  };

  const [config, setConfig] = useState<LaluConfig>(DEFAULT_CONFIG);
  const [componentes, setComponentes] = useState<Componente[]>([]);
  const [tablas, setTablas] = useState<MaderaTabla[]>([DEFAULT_TABLA]);
  const [lamparas, setLamparas] = useState<Lampara[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [clientesMadera, setClientesMadera] = useState<ClienteMadera[]>([]);

  const persistLocal = useCallback(
    (next: {
      config?: LaluConfig;
      componentes?: Componente[];
      tablas?: MaderaTabla[];
      lamparas?: Lampara[];
      cotizaciones?: Cotizacion[];
      clientesMadera?: ClienteMadera[];
    }) => {
      if (isCloud) return;
      try {
        const current = {
          config: next.config ?? config,
          componentes: next.componentes ?? componentes,
          tablas: next.tablas ?? tablas,
          lamparas: next.lamparas ?? lamparas,
          cotizaciones: next.cotizaciones ?? cotizaciones,
          clientesMadera: next.clientesMadera ?? clientesMadera,
        };
        localStorage.setItem(LS_KEY, JSON.stringify(current));
      } catch {
        // ignore storage quota errors
      }
    },
    [isCloud, config, componentes, tablas, lamparas, cotizaciones, clientesMadera]
  );

  const loadCloudData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [cfgRes, compRes, tabRes, lampRes, cotRes, cliRes] = await Promise.all([
        supabase.from("lalu_config").select("*").eq("id", 1).maybeSingle(),
        supabase.from("componentes").select("*").order("created_at", { ascending: true }),
        supabase.from("madera_tablas").select("*").order("created_at", { ascending: true }),
        supabase.from("lamparas").select("*").order("created_at", { ascending: false }),
        supabase.from("cotizaciones").select("*").order("created_at", { ascending: false }),
        supabase.from("clientes_madera").select("*").order("created_at", { ascending: false }),
      ]);

      if (cfgRes.error || compRes.error || tabRes.error || lampRes.error || cotRes.error || cliRes.error) {
        setError(
          cfgRes.error?.message ||
            compRes.error?.message ||
            tabRes.error?.message ||
            lampRes.error?.message ||
            cotRes.error?.message ||
            cliRes.error?.message ||
            "Error al cargar datos de Supabase"
        );
      }
      if (cfgRes.data) setConfig(cfgRes.data as LaluConfig);
      if (compRes.data) setComponentes(compRes.data as Componente[]);
      if (tabRes.data && tabRes.data.length > 0) setTablas(tabRes.data as MaderaTabla[]);
      if (lampRes.data) setLamparas(lampRes.data as Lampara[]);
      if (cotRes.data) setCotizaciones(cotRes.data as Cotizacion[]);
      if (cliRes.data) setClientesMadera(cliRes.data as ClienteMadera[]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (!isCloud || !supabase) {
      try {
        const raw = localStorage.getItem(LS_KEY);
        const parsed = raw ? JSON.parse(raw) : buildLocalSeed();
        if (!raw) localStorage.setItem(LS_KEY, JSON.stringify(parsed));
        setConfig(parsed.config ?? DEFAULT_CONFIG);
        setComponentes(parsed.componentes ?? []);
        setTablas(parsed.tablas?.length ? parsed.tablas : [DEFAULT_TABLA]);
        setLamparas(parsed.lamparas ?? []);
        setCotizaciones(parsed.cotizaciones ?? []);
        setClientesMadera(parsed.clientesMadera ?? []);
      } catch {
        const seed = buildLocalSeed();
        setConfig(seed.config);
        setComponentes(seed.componentes);
        setTablas(seed.tablas);
        setCotizaciones(seed.cotizaciones);
      }
      setLoading(false);
      return;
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
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  };

  const signUp = async (email: string, password: string) => {
    if (!supabase) return "Supabase no configurado";
    const { error } = await supabase.auth.signUp({ email, password });
    return error ? error.message : null;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const importExcelSeed = async () => {
    const seed = buildLocalSeed();
    if (!isCloud || !supabase) {
      setConfig(seed.config);
      setComponentes(seed.componentes);
      setTablas(seed.tablas);
      setCotizaciones(seed.cotizaciones);
      persistLocal(seed);
      return;
    }

    await supabase.from("lalu_config").upsert(DEFAULT_CONFIG);
    await supabase.from("madera_tablas").insert({
      nombre: DEFAULT_TABLA.nombre,
      espesor: DEFAULT_TABLA.espesor,
      espesor_unidad: DEFAULT_TABLA.espesor_unidad,
      ancho: DEFAULT_TABLA.ancho,
      ancho_unidad: DEFAULT_TABLA.ancho_unidad,
      largo: DEFAULT_TABLA.largo,
      largo_unidad: DEFAULT_TABLA.largo_unidad,
      precio_neto: DEFAULT_TABLA.precio_neto,
    });
    await supabase.from("componentes").insert(
      seed.componentes.map(({ id: _id, ...rest }) => rest)
    );
    await supabase.from("cotizaciones").insert(
      seed.cotizaciones.map(({ id: _id, ...rest }) => rest)
    );
    await loadCloudData();
  };

  const updateConfig = async (next: Partial<LaluConfig>) => {
    const updated = { ...config, ...next };
    setConfig(updated);
    if (isCloud && supabase) {
      await supabase.from("lalu_config").upsert({ ...updated, id: 1, updated_at: new Date().toISOString() });
    } else {
      persistLocal({ config: updated });
    }
  };

  const addComponente = async (item: Omit<Componente, "id">) => {
    if (isCloud && supabase) {
      const { data } = await supabase.from("componentes").insert(item).select().single();
      if (data) setComponentes((prev) => [...prev, data as Componente]);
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
      await supabase.from("componentes").update(patch).eq("id", id);
    } else {
      persistLocal({ componentes: next });
    }
  };

  const deleteComponente = async (id: string) => {
    const next = componentes.filter((c) => c.id !== id);
    setComponentes(next);
    if (isCloud && supabase) {
      await supabase.from("componentes").delete().eq("id", id);
    } else {
      persistLocal({ componentes: next });
    }
  };

  const addTabla = async (item: Omit<MaderaTabla, "id">) => {
    if (isCloud && supabase) {
      const { data } = await supabase.from("madera_tablas").insert(item).select().single();
      if (data) setTablas((prev) => [...prev, data as MaderaTabla]);
    } else {
      const created: MaderaTabla = { ...item, id: crypto.randomUUID() };
      const next = [...tablas, created];
      setTablas(next);
      persistLocal({ tablas: next });
    }
  };

  const updateTabla = async (id: string, patch: Partial<MaderaTabla>) => {
    const next = tablas.map((t) => (t.id === id ? { ...t, ...patch } : t));
    setTablas(next);
    if (isCloud && supabase) {
      await supabase.from("madera_tablas").update(patch).eq("id", id);
    } else {
      persistLocal({ tablas: next });
    }
  };

  const deleteTabla = async (id: string) => {
    const next = tablas.filter((t) => t.id !== id);
    setTablas(next);
    if (isCloud && supabase) {
      await supabase.from("madera_tablas").delete().eq("id", id);
    } else {
      persistLocal({ tablas: next });
    }
  };

  const addLampara = async (item: Omit<Lampara, "id">): Promise<Lampara> => {
    if (isCloud && supabase) {
      const { data } = await supabase.from("lamparas").insert(item).select().single();
      const created = data as Lampara;
      if (created) setLamparas((prev) => [created, ...prev]);
      return created;
    } else {
      const created: Lampara = { ...item, id: crypto.randomUUID(), created_at: new Date().toISOString() };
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
      await supabase.from("lamparas").update(patch).eq("id", id);
    } else {
      persistLocal({ lamparas: next });
    }
  };

  const deleteLampara = async (id: string) => {
    const next = lamparas.filter((l) => l.id !== id);
    setLamparas(next);
    if (isCloud && supabase) {
      await supabase.from("lamparas").delete().eq("id", id);
    } else {
      persistLocal({ lamparas: next });
    }
  };

  const addCotizacion = async (item: Omit<Cotizacion, "id">) => {
    if (isCloud && supabase) {
      const { data } = await supabase.from("cotizaciones").insert(item).select().single();
      if (data) setCotizaciones((prev) => [data as Cotizacion, ...prev]);
    } else {
      const created: Cotizacion = { ...item, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      const next = [created, ...cotizaciones];
      setCotizaciones(next);
      persistLocal({ cotizaciones: next });
    }
  };

  const updateCotizacion = async (id: string, patch: Partial<Cotizacion>) => {
    const next = cotizaciones.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setCotizaciones(next);
    if (isCloud && supabase) {
      await supabase.from("cotizaciones").update(patch).eq("id", id);
    } else {
      persistLocal({ cotizaciones: next });
    }
  };

  const deleteCotizacion = async (id: string) => {
    const next = cotizaciones.filter((c) => c.id !== id);
    setCotizaciones(next);
    if (isCloud && supabase) {
      await supabase.from("cotizaciones").delete().eq("id", id);
    } else {
      persistLocal({ cotizaciones: next });
    }
  };

  const addClienteMadera = async (item: Omit<ClienteMadera, "id">) => {
    if (isCloud && supabase) {
      const { data } = await supabase.from("clientes_madera").insert(item).select().single();
      if (data) setClientesMadera((prev) => [data as ClienteMadera, ...prev]);
    } else {
      const created: ClienteMadera = { ...item, id: crypto.randomUUID(), created_at: new Date().toISOString() };
      const next = [created, ...clientesMadera];
      setClientesMadera(next);
      persistLocal({ clientesMadera: next });
    }
  };

  const updateClienteMadera = async (id: string, patch: Partial<ClienteMadera>) => {
    const next = clientesMadera.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setClientesMadera(next);
    if (isCloud && supabase) {
      await supabase.from("clientes_madera").update(patch).eq("id", id);
    } else {
      persistLocal({ clientesMadera: next });
    }
  };

  const deleteClienteMadera = async (id: string) => {
    const next = clientesMadera.filter((c) => c.id !== id);
    setClientesMadera(next);
    if (isCloud && supabase) {
      await supabase.from("clientes_madera").delete().eq("id", id);
    } else {
      persistLocal({ clientesMadera: next });
    }
  };

  return (
    <StoreContext.Provider
      value={{
        loading,
        error,
        clearError,
        isCloud,
        user,
        signIn,
        signUp,
        signOut,
        importExcelSeed,
        config,
        updateConfig,
        componentes,
        addComponente,
        updateComponente,
        deleteComponente,
        tablas,
        addTabla,
        updateTabla,
        deleteTabla,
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
