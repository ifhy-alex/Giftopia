-- Christmas Mystery (Amigo Secreto Familiar) - Migración completa e idempotente
-- Ejecutar con Supabase CLI (`supabase db push`) o en el SQL Editor de Supabase.

create extension if not exists pgcrypto;

-- 1. Participantes
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) > 0),
  wish text not null default '' check (char_length(wish) <= 1200),
  wish_updated_at timestamptz null,
  created_at timestamptz not null default now()
);

-- Compatibilidad idempotente si la tabla existía de una versión previa
alter table public.participants drop column if exists token;
alter table public.participants add column if not exists wish_updated_at timestamptz null;

-- 2. Relaciones padres/hijos ('parent' = sangre/directa, 'step' = simbólica punteada)
create table if not exists public.relationships (
  parent_id uuid not null references public.participants(id) on delete cascade,
  child_id uuid not null references public.participants(id) on delete cascade,
  kind text not null default 'parent' check (kind in ('parent', 'step')),
  sort_order int not null default 0,
  primary key (parent_id, child_id),
  check (parent_id <> child_id)
);

-- 3. Parejas (a_id < b_id o par único dirigido para el árbol)
create table if not exists public.couples (
  a_id uuid not null references public.participants(id) on delete cascade,
  b_id uuid not null references public.participants(id) on delete cascade,
  primary key (a_id, b_id),
  check (a_id <> b_id)
);

-- 4. Exclusiones (giver_id no puede regalarle a receiver_id)
create table if not exists public.exclusions (
  giver_id uuid not null references public.participants(id) on delete cascade,
  receiver_id uuid not null references public.participants(id) on delete cascade,
  primary key (giver_id, receiver_id),
  check (giver_id <> receiver_id)
);

-- 5. Ajustes globales (fila única id = 1)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  budget_min int not null default 10000 check (budget_min >= 0),
  budget_max int not null default 15000 check (budget_max >= budget_min),
  currency text not null default 'CRC',
  drawn_at timestamptz null
);

-- 6. Asignaciones del sorteo
create table if not exists public.assignments (
  giver_id uuid primary key references public.participants(id) on delete cascade,
  receiver_id uuid not null unique references public.participants(id) on delete cascade,
  check (giver_id <> receiver_id)
);

-- 7. Reclamos de identidad (lock atómico por clave primaria + hashes SHA-256)
create table if not exists public.claims (
  participant_id uuid primary key references public.participants(id) on delete cascade,
  token_hash text not null,
  recovery_hash text not null,
  session_hashes text[] not null default '{}',
  claimed_at timestamptz not null default now()
);

alter table public.claims add column if not exists session_hashes text[] not null default '{}';

-- 8. Intentos de recuperación (rate limit por persona)
create table if not exists public.recovery_attempts (
  id bigserial primary key,
  participant_id uuid not null references public.participants(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

-- Fila inicial de ajustes
insert into public.settings (id, budget_min, budget_max, currency, drawn_at)
values (1, 10000, 15000, 'CRC', null)
on conflict (id) do nothing;

-- Índices
create index if not exists idx_relationships_child on public.relationships (child_id);
create index if not exists idx_exclusions_receiver on public.exclusions (receiver_id);
create index if not exists idx_assignments_receiver on public.assignments (receiver_id);
create index if not exists idx_claims_token_hash on public.claims (token_hash);
create index if not exists idx_claims_session_hashes on public.claims using gin (session_hashes);
create index if not exists idx_recovery_attempts_lookup
  on public.recovery_attempts (participant_id, attempted_at desc);

-- Seguridad: activar RLS en TODAS las tablas SIN políticas públicas (solo service_role accede)
alter table public.participants enable row level security;
alter table public.relationships enable row level security;
alter table public.couples enable row level security;
alter table public.exclusions enable row level security;
alter table public.settings enable row level security;
alter table public.assignments enable row level security;
alter table public.claims enable row level security;
alter table public.recovery_attempts enable row level security;

-- Funciones transaccionales restringidas a service_role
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
