-- Stage 03.4-R3 — Universal AI Integration Hub storage.
-- Nonsecret configuration and encrypted credentials live server-side only.
create table if not exists public.ai_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  provider text not null,
  protocol text not null default 'openai',
  base_url text,
  model text,
  ciphertext text,
  iv text,
  active boolean not null default false,
  last_test jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_configs_user_idx on public.ai_configs(user_id, created_at desc);
alter table public.ai_configs enable row level security;
-- No client policies: only the service role used by the Edge Function reads it.
revoke all on public.ai_configs from anon, authenticated;

notify pgrst, 'reload schema';
delete from auth.users where email like 'sevt.stage034r2.dev+%@example.com';
