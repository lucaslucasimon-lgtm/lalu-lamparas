export type CotizacionOrigen =
  | "manual"
  | "web_whatsapp"
  | "web_correo"
  | "web_prueba";

export type EstadoRevisionCotizacion = "por_revisar" | "lista";

export type EstadoComercialCotizacion =
  | "pendiente"
  | "enviada"
  | "aprobada"
  | "descartada";

export type WebRecipeComponentModo =
  | "fijo"
  | "por_metro_viga"
  | "por_metro_luz"
  | "por_metro_cable"
  | "perfiles_por_viga";

export interface WebRecipeComponentRule {
  id: string;
  nombre: string;
  modo: WebRecipeComponentModo;
  cantidad: number;
  fallback_precio: number;
  unidad?: string;
}

export interface WebQuoteRecipeConfig {
  viga_espesor_cm: number;
  viga_ancho_cm: number;
  margen_punta_cm: number;
  largo_viga_default_cm: number;
  largo_cable_default_cm: number;
  horas_hasta_150: number;
  horas_151_a_199: number;
  horas_desde_200: number;
  activar_pieza_unica: boolean;
  activar_madera_rescatada: boolean;
  componentes: WebRecipeComponentRule[];
}

export interface DesgloseCalculoItem {
  nombre: string;
  cantidad: number;
  unidad: string;
  precio_unitario: number;
  subtotal: number;
  fuente_precio: "catalogo" | "referencia";
}

export interface DesgloseCalculoWeb {
  es_colgante: boolean;
  formato: string;
  canal: "whatsapp" | "correo" | "prueba";
  espacio?: string;
  largo_mesa_cm?: number | null;
  largo_viga_cm?: number | null;
  largo_luz_cm?: number | null;
  largo_cables_cm?: number | null;
  altura_techo_cm?: number | null;
  usando_medidas_default?: boolean;
  madera?: {
    espesor_cm: number;
    ancho_cm: number;
    largo_cm: number;
    volumen_cm3: number;
    costo_neto: number;
    costo_con_iva: number;
  } | null;
  componentes: DesgloseCalculoItem[];
  total_madera: number;
  total_componentes: number;
  horas_aplicadas: number;
  regla_horas: string;
  advertencia?: string;
  detalle_original?: string;
  recibido_en?: string;
}

export interface LaluConfig {
  id: number;
  valor_hora: number;
  margen_base: number; // e.g. 0.65 = 65%
  recargo_pieza_unica: number; // e.g. 0.15 = 15%
  recargo_madera_rescatada: number; // e.g. 0.10 = 10%
  iva: number; // e.g. 0.19 = 19%
  tasa_usd: number; // e.g. 950
  receta_web?: WebQuoteRecipeConfig | null;
}

export interface Componente {
  id: string;
  nombre: string;
  categoria: string;
  precio_unitario: number;
  unidad: string;
  stock: number;
  link: string;
  origen: "Local" | "Alibaba";
  created_at?: string;
}

export type UnidadMedida = "pulgada" | "pie" | "cm" | "m";

export interface MaderaTabla {
  id: string;
  nombre: string;
  espesor: number;
  espesor_unidad: UnidadMedida;
  ancho: number;
  ancho_unidad: UnidadMedida;
  largo: number;
  largo_unidad: UnidadMedida;
  precio_neto: number;
  created_at?: string;
}

export interface PiezaMadera {
  id: string;
  nombre: string;
  cantidad: number;
  espesor_cm: number;
  ancho_cm: number;
  largo_cm: number;
  volumen_cm3: number;
  costo_neto: number;
  costo_con_iva: number;
}

export interface LamparaItem {
  id: string;
  componente_id?: string;
  nombre: string;
  categoria: string;
  precio_unitario: number;
  cantidad: number;
  subtotal: number;
}

export interface Lampara {
  id: string;
  nombre: string;
  cliente_opcional: string;
  notas: string;
  items: LamparaItem[];
  piezas_madera: PiezaMadera[];
  costo_materiales: number;
  created_at?: string;
}

export interface Cotizacion {
  id: string;
  numero_cotizacion?: number | null;
  descripcion: string;
  cliente_nombre: string;
  cliente_correo?: string;
  cliente_telefono?: string;
  cliente_ciudad?: string;
  cliente_perfil?: string;
  lampara_id?: string | null;
  costo_materiales: number;
  horas: number;
  pieza_unica: boolean;
  madera_rescatada: boolean;
  notas: string;
  origen?: CotizacionOrigen;
  estado_revision?: EstadoRevisionCotizacion;
  estado_comercial?: EstadoComercialCotizacion;
  enviada_en?: string | null;
  cantidad?: number;
  descuento_pct?: number;
  extra_wifi?: boolean;
  extra_cct?: boolean;
  costo_envio_embalaje?: number;
  desglose_calculo?: DesgloseCalculoWeb | null;
  created_at?: string;
}

export type EstadoPedidoMadera =
  | "Por cotizar"
  | "Aprobado"
  | "En fabricación"
  | "Entregado";

export interface ClienteMadera {
  id: string;
  nombre: string;
  telefono: string;
  correo?: string;
  ciudad?: string;
  instagram: string;
  tipo_madera: string;
  medidas: string;
  costo_calculado: number;
  precio_cotizado: number;
  abono: number;
  estado: EstadoPedidoMadera;
  cotizacion_id?: string | null;
  fecha_entrega_estimada?: string | null;
  starken_codigo?: string;
  stock_descontado?: boolean;
  notas: string;
  created_at?: string;
}
