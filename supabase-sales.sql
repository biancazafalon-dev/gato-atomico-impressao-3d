-- Valores em centavos. Cada pedido conserva os itens como estavam na venda.
begin;
create table public.maker_sales (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id),
 sold_on date not null,
 customer varchar(120) not null check (btrim(customer) <> ''),
 phone varchar(40) not null default '',
 items jsonb not null check (jsonb_array_length(items) between 1 and 100),
 discount bigint not null default 0 check (discount >= 0),
 shipping bigint not null default 0 check (shipping >= 0),
 total bigint not null check (total >= shipping),
 cost bigint not null check (cost >= 0),
 received bigint not null check (received between 0 and total),
 method varchar(40) not null,
 stage text not null check (stage in ('Aguardando','Em produção','Pronto para entrega','Entregue','Cancelado')),
 notes varchar(2000) not null default '',
 version integer not null default 1,
 created_at timestamptz not null default now()
);
create index maker_sales_month on public.maker_sales(owner_id,sold_on desc,created_at desc);
alter table public.maker_sales enable row level security;
revoke all on public.maker_sales from public,anon,authenticated;
grant select,insert,update on public.maker_sales to authenticated;
do $$
declare admin_id uuid;
begin
 select id into strict admin_id from auth.users where lower(email)='beancamacedo@gmail.com' and email_confirmed_at is not null;
 execute format('create policy maker_sales_admin on public.maker_sales for all to authenticated using (owner_id = (select auth.uid()) and owner_id = %L::uuid)', admin_id);
end $$;
create function public.maker_sale_totals() returns trigger language plpgsql set search_path='' as $$
declare item jsonb;
begin
 new.total := new.shipping - new.discount;
 new.cost := 0;
 for item in select jsonb_array_elements(new.items) loop
   if coalesce(btrim(item->>'name'),'')='' or coalesce((item->>'qty')::int,0) not between 1 and 100000
     or coalesce((item->>'price')::bigint,-1) not between 0 and 999999999
     or coalesce((item->>'cost')::bigint,-1) not between 0 and 999999999 then
     raise exception 'Item inválido';
   end if;
   new.total := new.total + (item->>'qty')::int * (item->>'price')::bigint;
   new.cost := new.cost + (item->>'qty')::int * (item->>'cost')::bigint;
 end loop;
 if tg_op='UPDATE' then new.version := old.version + 1; end if;
 return new;
end $$;
create trigger calculate_sale before insert or update on public.maker_sales for each row execute function public.maker_sale_totals();
create view public.maker_sales_monthly with (security_invoker=true) as
 select date_trunc('month',sold_on::timestamp)::date as month,
 count(*) as orders,sum(total) as revenue,sum(cost) as costs,sum(received) as paid,sum(shipping) as freight
 from public.maker_sales where stage <> 'Cancelado' group by 1;
revoke all on public.maker_sales_monthly from public,anon,authenticated;
grant select on public.maker_sales_monthly to authenticated;
commit;
