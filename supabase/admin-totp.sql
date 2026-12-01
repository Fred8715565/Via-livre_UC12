-- Autenticador TOTP exclusivo do painel de gestão do Via Livre.
-- Execute no SQL Editor do projeto Supabase de produção.
-- A chave secreta é criptografada pela API antes de ser gravada nesta tabela.

create table if not exists public.admin_totp (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret_encrypted text,
  pending_secret_encrypted text,
  pending_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_totp_has_active_or_pending check (
    secret_encrypted is not null or pending_secret_encrypted is not null
  )
);

alter table public.admin_totp enable row level security;

-- Nenhuma policy para anon/authenticated: somente a API com service_role acessa a tabela.
revoke all on table public.admin_totp from anon, authenticated;
grant all on table public.admin_totp to service_role;
