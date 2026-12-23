export interface LaluConfig {
  id: number;
  valor_hora: number;
  margen_base: number; // e.g. 0.65 = 65%
  recargo_pieza_unica: number; // e.g. 0.15 = 15%
  recargo_madera_rescatada: number; // e.g. 0.10 = 10%
  iva: number; // e.g. 0.19 = 19%
  tasa_usd: number; // e.g. 950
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
  lampara_id?: string | null;
  costo_materiales: number;
  horas: number;
  pieza_unica: boolean;
  madera_rescatada: boolean;
  notas: string;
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
  instagram: string;
  tipo_madera: string;
  medidas: string;
  costo_calculado: number;
  precio_cotizado: number;
  abono: number;
  estado: EstadoPedidoMadera;
  notas: string;
  created_at?: string;
}
