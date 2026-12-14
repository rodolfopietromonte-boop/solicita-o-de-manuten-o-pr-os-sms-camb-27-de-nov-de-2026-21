-- Solicitação de Manutenção – SMS Cambé · Fases 2+3
-- =====================================================================
-- RODAR MANUALMENTE no SQL Editor do Supabase (Dashboard > SQL Editor).
-- Seguro reexecutar: idempotente (create table/index if not exists) e
-- NÃO destrutivo: não apaga, não altera e não migra nenhum dado existente.
-- As tabelas abaixo já existem em produção; este script apenas garante o
-- schema esperado pela API e cria a tabela de auditoria, se faltar.
--
-- Exclusão lógica: OS e C.I. excluídas guardam deletedAt / deletedBy /
-- deletionReason dentro do payload (jsonb) — nunca há DELETE físico.
-- A API (service role) filtra os excluídos das listagens e da consulta
-- pública; o registro permanece no banco para auditoria/rastreabilidade.
-- =====================================================================

create table if not exists public.maintenance_orders (
  protocol text primary key,
  payload jsonb not null,
  created_at timestamptz default now()
);

create table if not exists public.maintenance_cis (
  id text primary key,
  numero_ci text,
  saved_at timestamptz,
  payload jsonb
);

create table if not exists public.maintenance_staff (
  email text primary key,
  name text,
  role text,
  active boolean default true,
  added_at timestamptz default now()
);

-- Auditoria server-side (order_created, order_progress, order_deleted,
-- ci_saved, ci_deleted, staff_added, staff_removed, pdf_uploaded).
create table if not exists public.maintenance_audit (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  action text,
  actor text,
  entity text,
  entity_id text,
  detail jsonb
);

create index if not exists maintenance_orders_created_at_idx
  on public.maintenance_orders (created_at desc);

create index if not exists maintenance_cis_numero_ci_idx
  on public.maintenance_cis (numero_ci);

create index if not exists maintenance_cis_saved_at_idx
  on public.maintenance_cis (saved_at desc);

create index if not exists maintenance_audit_created_at_idx
  on public.maintenance_audit (created_at desc);

create index if not exists maintenance_audit_entity_idx
  on public.maintenance_audit (entity, entity_id);

-- RLS ligado SEM policies públicas: anon/authenticated não leem nem
-- escrevem direto nas tabelas. A API da Vercel usa a service role key
-- (que ignora RLS) e é a única porta de entrada; o frontend público só
-- enxerga os fluxos mínimos expostos pela API.
alter table public.maintenance_orders enable row level security;
alter table public.maintenance_cis enable row level security;
alter table public.maintenance_staff enable row level security;
alter table public.maintenance_audit enable row level security;

comment on table public.maintenance_orders is
  'Ordens de serviço (payload jsonb completo). Exclusão lógica via payload.deletedAt/deletedBy/deletionReason; nunca apagar fisicamente.';
comment on table public.maintenance_cis is
  'Histórico de C.I.s (payload jsonb). Exclusão lógica via payload.deletedAt/deletedBy/deletionReason; nunca apagar fisicamente.';
comment on table public.maintenance_staff is
  'Equipe autorizada (staff). Login via Supabase Auth; master definido por MASTER_ADMIN_EMAIL na Vercel.';
comment on table public.maintenance_audit is
  'Auditoria server-side das ações da API (criação/progresso/exclusão de OS, C.I.s, equipe e uploads de PDF).';
