-- Lalú Lámparas — Esquema de Base de Datos en Supabase (PostgreSQL)
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.

-- 1. Configuración rápida (valores precargados desde Excel)
create table if not exists public.lalu_config (
  id integer primary key default 1 check (id = 1),
  valor_hora numeric not null default 7013.45,
  margen_base numeric not null default 0.65,
  recargo_pieza_unica numeric not null default 0.15,
  recargo_madera_rescatada numeric not null default 0.10,
  iva numeric not null default 0.19,
  tasa_usd numeric not null default 950,
  receta_web jsonb,
  updated_at timestamptz not null default now()
);

insert into public.lalu_config (id, valor_hora, margen_base, recargo_pieza_unica, recargo_madera_rescatada, iva, tasa_usd)
values (1, 7013.45, 0.65, 0.15, 0.10, 0.19, 950)
on conflict (id) do nothing;

-- 2. Catálogo de Componentes (Local + Alibaba)
create table if not exists public.componentes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text not null default 'General',
  precio_unitario numeric not null default 0,
  unidad text not null default 'unidad',
  stock numeric not null default 0,
  link text not null default '',
  origen text not null default 'Local' check (origen in ('Local', 'Alibaba')),
  created_at timestamptz not null default now()
);

-- 3. Tablas de Madera (Piezas originales compradas para cálculo por cm3)
create table if not exists public.madera_tablas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  espesor numeric not null default 1,
  espesor_unidad text not null default 'pulgada',
  ancho numeric not null default 6,
  ancho_unidad text not null default 'pulgada',
  largo numeric not null default 6,
  largo_unidad text not null default 'pie',
  precio_neto numeric not null default 12948,
  created_at timestamptz not null default now()
);

-- 4. Armador de Lámparas (recetas / BOM con componentes y piezas de madera)
create table if not exists public.lamparas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  cliente_opcional text not null default '',
  notas text not null default '',
  items jsonb not null default '[]'::jsonb,
  piezas_madera jsonb not null default '[]'::jsonb,
  costo_materiales numeric not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Cotizador
create table if not exists public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  numero_cotizacion integer,
  descripcion text not null,
  cliente_nombre text not null default '',
  cliente_correo text not null default '',
  cliente_telefono text not null default '',
  cliente_ciudad text not null default '',
  cliente_perfil text not null default '',
  lampara_id uuid references public.lamparas(id) on delete set null,
  costo_materiales numeric not null default 0,
  horas numeric not null default 0,
  pieza_unica boolean not null default false,
  madera_rescatada boolean not null default false,
  notas text not null default '',
  origen text not null default 'manual',
  estado_revision text not null default 'lista',
  estado_comercial text not null default 'pendiente',
  enviada_en timestamptz,
  cantidad integer not null default 1,
  descuento_pct numeric not null default 0,
  extra_wifi boolean not null default false,
  extra_cct boolean not null default false,
  costo_envio_embalaje numeric not null default 0,
  desglose_calculo jsonb,
  created_at timestamptz not null default now()
);

-- 6. Lista de Clientes de Madera a Pedido
create table if not exists public.clientes_madera (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null default '',
  correo text not null default '',
  ciudad text not null default '',
  instagram text not null default '',
  tipo_madera text not null default '',
  medidas text not null default '',
  costo_calculado numeric not null default 0,
  precio_cotizado numeric not null default 0,
  abono numeric not null default 0,
  estado text not null default 'Por cotizar' check (estado in ('Por cotizar', 'Aprobado', 'En fabricación', 'Entregado')),
  cotizacion_id uuid references public.cotizaciones(id) on delete set null,
  fecha_entrega_estimada date,
  starken_codigo text not null default '',
  stock_descontado boolean not null default false,
  notas text not null default '',
  created_at timestamptz not null default now()
);

-- Row Level Security (solo usuarios autenticados de Lalú Lámparas)
alter table public.lalu_config enable row level security;
alter table public.componentes enable row level security;
alter table public.madera_tablas enable row level security;
alter table public.lamparas enable row level security;
alter table public.cotizaciones enable row level security;
alter table public.clientes_madera enable row level security;

create policy "Authenticated full access lalu_config" on public.lalu_config
  for all to authenticated using (true) with check (true);
create policy "Authenticated full access componentes" on public.componentes
  for all to authenticated using (true) with check (true);
create policy "Authenticated full access madera_tablas" on public.madera_tablas
  for all to authenticated using (true) with check (true);
create policy "Authenticated full access lamparas" on public.lamparas
  for all to authenticated using (true) with check (true);
create policy "Authenticated full access cotizaciones" on public.cotizaciones
  for all to authenticated using (true) with check (true);
create policy "Authenticated full access clientes_madera" on public.clientes_madera
  for all to authenticated using (true) with check (true);

grant usage on schema public to authenticated, service_role;
grant all on table
  public.lalu_config,
  public.componentes,
  public.madera_tablas,
  public.lamparas,
  public.cotizaciones,
  public.clientes_madera
to authenticated, service_role;
