-- Execute este arquivo no SQL Editor do seu projeto Supabase.
create table if not exists public.app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"settings":{},"filaments":[],"products":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_data enable row level security;

create policy "Each user reads their own app data"
  on public.app_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "Each user inserts their own app data"
  on public.app_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Each user updates their own app data"
  on public.app_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update on public.app_data to authenticated;
