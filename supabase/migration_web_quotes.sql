-- Lalú Lámparas — Migración incremental para cotizaciones automáticas desde www.lalulamparas.com
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase. Es idempotente y seguro de volver a correr.

alter table public.lalu_config
  add column if not exists receta_web jsonb;

alter table public.cotizaciones
  add column if not exists origen text not null default 'manual',
  add column if not exists estado_revision text not null default 'lista',
  add column if not exists cliente_perfil text not null default '',
  add column if not exists desglose_calculo jsonb;

-- Restricciones opcionales suaves (solo si aún no existen)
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
end $$;

create index if not exists idx_cotizaciones_estado_revision
  on public.cotizaciones (estado_revision, created_at desc);

-- Permisos explícitos para el rol server-side (webhook /api/cotizaciones/web)
grant usage on schema public to service_role;
grant all on table
  public.lalu_config,
  public.componentes,
  public.madera_tablas,
  public.lamparas,
  public.cotizaciones,
  public.clientes_madera
to service_role;
