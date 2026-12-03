-- Contas de cliente, versão de ensaio: só os emails da tabela allowed_emails podem criar conta.
-- O email autorizado é acrescentado à mão no Supabase (nunca neste repositório, que é público).

create or replace function public.so_emails_autorizados()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.allowed_emails a where a.email = lower(new.email)) then
    raise exception 'Email não autorizado durante a versão de ensaio.';
  end if;
  return new;
end;
$$;

drop trigger if exists so_emails_autorizados on auth.users;
create trigger so_emails_autorizados
  before insert on auth.users
  for each row execute function public.so_emails_autorizados();
