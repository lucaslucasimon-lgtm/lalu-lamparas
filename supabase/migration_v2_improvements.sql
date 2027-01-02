-- Lalú Lámparas — Migración v2: Blindaje, Flujo Comercial y Taller/Starken/Stock
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase. Es idempotente y seguro de volver a correr.

-- 1. Config web recipe (si no existía)
alter table public.lalu_config
  add column if not exists receta_web jsonb;

-- 2. Cotizaciones: origen web + ciclo comercial + cantidad/extras/descuento/envío
alter table public.cotizaciones
  add column if not exists origen text not null default 'manual',
  add column if not exists estado_revision text not null default 'lista',
  add column if not exists cliente_perfil text not null default '',
  add column if not exists desglose_calculo jsonb,
  add column if not exists estado_comercial text not null default 'pendiente',
  add column if not exists enviada_en timestamptz,
  add column if not exists cantidad integer not null default 1,
  add column if not exists descuento_pct numeric not null default 0,
  add column if not exists extra_wifi boolean not null default false,
  add column if not exists extra_cct boolean not null default false,
  add column if not exists costo_envio_embalaje numeric not null default 0;

-- 3. Lista de Espera / Pedidos: correo, ciudad, vínculo a cotización, entrega, Starken y stock
alter table public.clientes_madera
  add column if not exists correo text not null default '',
  add column if not exists ciudad text not null default '',
  add column if not exists cotizacion_id uuid references public.cotizaciones(id) on delete set null,
  add column if not exists fecha_entrega_estimada date,
  add column if not exists starken_codigo text not null default '',
  add column if not exists stock_descontado boolean not null default false;

-- 4. Constraints suaves (idempotentes)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cotizaciones_origen_check'
  ) then
    alter table public.cotizaciones
      add constraint cotizaciones_origen_check
      check (origen in ('manual', 'web_whatsapp', 'web_correo', 'web_prueba'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'cotizaciones_estado_revision_check'
  ) then
    alter table public.cotizaciones
      add constraint cotizaciones_estado_revision_check
      check (estado_revision in ('por_revisar', 'lista'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'cotizaciones_estado_comercial_check'
  ) then
    alter table public.cotizaciones
      add constraint cotizaciones_estado_comercial_check
      check (estado_comercial in ('pendiente', 'enviada', 'aprobada', 'descartada'));
  end if;
end $$;

create index if not exists idx_cotizaciones_estado_revision
  on public.cotizaciones (estado_revision, created_at desc);

create index if not exists idx_cotizaciones_estado_comercial
  on public.cotizaciones (estado_comercial, enviada_en desc);

create index if not exists idx_cotizaciones_origen_created
  on public.cotizaciones (origen, created_at desc);

-- 5. Permisos explícitos para authenticated y service_role (webhook server-side)
grant usage on schema public to authenticated, service_role;
grant all on table
  public.lalu_config,
  public.componentes,
  public.madera_tablas,
  public.lamparas,
  public.cotizaciones,
  public.clientes_madera
to authenticated, service_role;
