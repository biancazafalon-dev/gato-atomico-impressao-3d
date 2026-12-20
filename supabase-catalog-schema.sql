-- Public catalog contains only fields customers may see. Internal costs and margins stay in app_data.
create table if not exists public.catalog_products (
  product_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  printer text not null default '',
  materials jsonb not null default '[]'::jsonb,
  image_url text,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.catalog_products add column if not exists image_url text;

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
grant select (product_id, name, printer, materials, image_url, published, updated_at) on public.catalog_products to anon;
grant select, insert, update, delete on public.catalog_products to authenticated;

-- Authenticated store owner needs to read its unpublished items; visitors get only published rows.

drop policy if exists "Public can view published catalog products" on public.catalog_products;
drop policy if exists "Anyone can view published products" on public.catalog_products;
drop policy if exists "Owners can view published products and drafts" on public.catalog_products;
create policy "Anyone can view published products"
  on public.catalog_products for select to anon
  using (published);
create policy "Owners can view published products and drafts"
  on public.catalog_products for select to authenticated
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

-- Public product photos: anyone can view, but only the store owner can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-product-images', 'catalog-product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can view catalog product images" on storage.objects;
create policy "Public can view catalog product images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'catalog-product-images');

drop policy if exists "Store owner can upload catalog product images" on storage.objects;
create policy "Store owner can upload catalog product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'catalog-product-images'
    and public.is_catalog_owner()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Store owner can update catalog product images" on storage.objects;
create policy "Store owner can update catalog product images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'catalog-product-images'
    and public.is_catalog_owner()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'catalog-product-images'
    and public.is_catalog_owner()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Store owner can delete catalog product images" on storage.objects;
create policy "Store owner can delete catalog product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'catalog-product-images'
    and public.is_catalog_owner()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
