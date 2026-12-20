-- Protect the fixed Gato Atomico admin identity in Supabase Auth.
-- The existing catalog RLS identifies this email as the catalog owner/admin.
-- This trigger prevents deletion and changes to email or role/profile metadata.
-- Password changes and normal sign-in/confirmation timestamps remain allowed.

create or replace function public.protect_gato_atomico_admin_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if lower(coalesce(old.email, '')) = 'beancamacedo@gmail.com' then
      raise exception 'The Gato Atômico administrator account cannot be deleted.'
        using errcode = '42501';
    end if;
    return old;
  end if;

  if lower(coalesce(old.email, '')) = 'beancamacedo@gmail.com'
    and (
      new.email is distinct from old.email
      or new.raw_user_meta_data is distinct from old.raw_user_meta_data
      or new.raw_app_meta_data is distinct from old.raw_app_meta_data
    ) then
    raise exception 'The Gato Atômico administrator identity and profile are protected.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_gato_atomico_admin_account() from public;

drop trigger if exists protect_gato_atomico_admin_account on auth.users;
create trigger protect_gato_atomico_admin_account
before update or delete on auth.users
for each row execute function public.protect_gato_atomico_admin_account();
