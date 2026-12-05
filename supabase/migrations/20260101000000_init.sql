-- Amigo Secreto (Giftopia) - Migración inicial
-- Ejecutar con Supabase CLI (`supabase db push`) o desde el SQL Editor de Supabase.

create extension if not exists pgcrypto;

-- 1. Participantes
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) > 0),
  token text not null unique check (char_length(token) >= 16),
  wish text not null default '' check (char_length(wish) <= 300),
  created_at timestamptz not null default now()
);

-- 2. Exclusiones (giver_id no puede regalarle a receiver_id)
create table if not exists public.exclusions (
  giver_id uuid not null references public.participants(id) on delete cascade,
  receiver_id uuid not null references public.participants(id) on delete cascade,
  primary key (giver_id, receiver_id),
  check (giver_id <> receiver_id)
);

-- 3. Ajustes globales (fila única id = 1)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  budget_min int not null default 10000 check (budget_min >= 0),
  budget_max int not null default 15000 check (budget_max >= budget_min),
  currency text not null default 'CRC',
  drawn_at timestamptz null
);

-- 4. Asignaciones del sorteo
create table if not exists public.assignments (
  giver_id uuid primary key references public.participants(id) on delete cascade,
  receiver_id uuid not null unique references public.participants(id) on delete cascade,
  check (giver_id <> receiver_id)
);

-- Fila inicial de ajustes
insert into public.settings (id, budget_min, budget_max, currency, drawn_at)
values (1, 10000, 15000, 'CRC', null)
on conflict (id) do nothing;

-- Índices útiles
create index if not exists idx_exclusions_receiver on public.exclusions (receiver_id);
create index if not exists idx_assignments_receiver on public.assignments (receiver_id);

-- Seguridad: activar RLS en TODAS las tablas SIN políticas públicas.
-- Solo el service_role (usado únicamente en /api) puede leer o escribir.
alter table public.participants enable row level security;
alter table public.exclusions enable row level security;
alter table public.settings enable row level security;
alter table public.assignments enable row level security;

-- Funciones transaccionales (solo ejecutables por service_role)
create or replace function public.save_draw_assignments(p_pairs jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
begin
  delete from public.assignments;

  insert into public.assignments (giver_id, receiver_id)
  select (elem->>'giver_id')::uuid, (elem->>'receiver_id')::uuid
  from jsonb_array_elements(p_pairs) as elem;

  update public.settings
  set drawn_at = v_now
  where id = 1;

  return v_now;
end;
$$;

create or replace function public.invalidate_draw()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.assignments;

  update public.settings
  set drawn_at = null
  where id = 1;
end;
$$;

revoke all on function public.save_draw_assignments(jsonb) from public, anon, authenticated;
grant execute on function public.save_draw_assignments(jsonb) to service_role;

revoke all on function public.invalidate_draw() from public, anon, authenticated;
grant execute on function public.invalidate_draw() to service_role;
