-- Public catalog contains only fields customers may see. Internal costs and margins stay in app_data.
create table if not exists public.catalog_products (
  product_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  printer text not null default '',
  materials jsonb not null default '[]'::jsonb,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.catalog_products enable row level security;

-- Only the store owner can publish or manage catalog entries, even if visitors create accounts.
create or replace function public.is_catalog_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and lower(email) = 'beancamacedo@gmail.com'
  );
$$;
revoke all on function public.is_catalog_owner() from public;
grant execute on function public.is_catalog_owner() to authenticated;

revoke all on public.catalog_products from anon, authenticated;
grant select (product_id, name, printer, materials, published, updated_at) on public.catalog_products to anon;
grant select, insert, update, delete on public.catalog_products to authenticated;

-- Authenticated store owner needs to read its unpublished items; visitors get only published rows.

drop policy if exists "Public can view published catalog products" on public.catalog_products;
create policy "Public can view published catalog products"
  on public.catalog_products for select to anon, authenticated
  using (published or (public.is_catalog_owner() and (select auth.uid()) = owner_id));

drop policy if exists "Owners can publish their own products" on public.catalog_products;
create policy "Owners can publish their own products"
  on public.catalog_products for insert to authenticated
  with check (public.is_catalog_owner() and (select auth.uid()) = owner_id);

drop policy if exists "Owners can update their own products" on public.catalog_products;
create policy "Owners can update their own products"
  on public.catalog_products for update to authenticated
  using (public.is_catalog_owner() and (select auth.uid()) = owner_id)
  with check (public.is_catalog_owner() and (select auth.uid()) = owner_id);

drop policy if exists "Owners can remove their own products" on public.catalog_products;
create policy "Owners can remove their own products"
  on public.catalog_products for delete to authenticated
  using (public.is_catalog_owner() and (select auth.uid()) = owner_id);
