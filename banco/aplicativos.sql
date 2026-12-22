-- =====================================================================
-- Serhum Apps · aplicativos com link cadastrados pelo administrador
-- Rode no projeto Supabase "inventario-serhum":
--   SQL Editor > New query > cole tudo > Run
-- Rode depois do unificar-acessos.sql. Não apaga dados. Pode rodar mais de uma vez.
-- =====================================================================
begin;

do $$
begin
  if to_regprocedure('public.inv_meu_acesso()') is null then
    raise exception 'Rode antes o arquivo unificar-acessos.sql (faltam os acessos por aplicativo).';
  end if;
end $$;

do $$
declare primeira_vez boolean := false;
begin
  if to_regclass('public.app_atalhos') is null then
    create table public.app_atalhos (
      id uuid primary key default gen_random_uuid(),
      titulo text not null check (length(trim(titulo)) between 1 and 40),
      subtitulo text check (length(subtitulo) <= 80),
      url text not null check (url ~* '^https?://[^\s"<>]+$' and length(url) <= 500),
      icone text not null default 'globe' check (icone ~ '^[a-z0-9-]{1,40}$'),
      cor text not null default 'verde' check (cor in ('verde','azul','roxo','ambar','vermelho','cinza')),
      imagem text check (imagem ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and length(imagem) <= 80000),
      created_by text,
      created_at timestamptz not null default now()
    );
    -- os dois atalhos que já existiam na tela inicial
    insert into public.app_atalhos (titulo, subtitulo, url, icone, cor, created_by) values
      ('Portal de Documentos', 'Abre em outra aba · tem login próprio', 'https://docs.serhum.com.br/portal', 'file-text', 'ambar', 'setup'),
      ('Gestão do site', 'Abre em outra aba · tem senha própria', 'https://serhum-teste.onrender.com/admin', 'globe', 'roxo', 'setup');
    primeira_vez := true;
  end if;

  -- A lista de aplicativos de cada pessoa passa a aceitar também os aplicativos com link (pelo id)
  alter table public.inv_admins drop constraint if exists inv_admins_sistemas_ok;
  alter table public.inv_admins add constraint inv_admins_sistemas_ok
    check (array_to_string(sistemas, ',') ~ '^((inventario|estoque|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})(,|$))*$');

  -- O Portal de Documentos aparecia para todos: continua liberado para quem já está na lista.
  -- A Gestão do site era só dos administradores, que sempre veem tudo.
  if primeira_vez then
    update public.inv_admins a set sistemas = a.sistemas || p.id::text
      from public.app_atalhos p where p.titulo = 'Portal de Documentos';
  end if;
end $$;

-- Os aplicativos da pessoa logada (para as regras abaixo)
create or replace function public.inv_meus_sistemas() returns text[]
language sql stable security definer set search_path = '' as $$
  select sistemas from public.inv_admins where email = lower(coalesce(auth.jwt()->>'email',''));
$$;
revoke execute on function public.inv_meus_sistemas() from anon, public;
grant execute on function public.inv_meus_sistemas() to authenticated;

-- Aplicativo excluído sai da lista de todo mundo
create or replace function public.app_atalhos_limpa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.inv_admins set sistemas = array_remove(sistemas, old.id::text) where old.id::text = any(sistemas);
  return old;
end $$;
revoke execute on function public.app_atalhos_limpa() from public, anon, authenticated;
drop trigger if exists app_atalhos_limpa on public.app_atalhos;
create trigger app_atalhos_limpa after delete on public.app_atalhos for each row execute function public.app_atalhos_limpa();

create or replace function public.app_atalhos_autor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_by := coalesce(auth.jwt()->>'email', new.created_by);
  return new;
end $$;
revoke execute on function public.app_atalhos_autor() from public, anon, authenticated;
drop trigger if exists app_atalhos_autor on public.app_atalhos;
create trigger app_atalhos_autor before insert on public.app_atalhos for each row execute function public.app_atalhos_autor();

-- Cada pessoa vê os aplicativos que o administrador liberou para ela. Só o administrador cadastra.
alter table public.app_atalhos enable row level security;
revoke all on public.app_atalhos from public, anon, authenticated;
grant select, insert, update, delete on public.app_atalhos to authenticated;
drop policy if exists "liberados leem" on public.app_atalhos;
drop policy if exists "administrador cadastra" on public.app_atalhos;
drop policy if exists "administrador altera" on public.app_atalhos;
drop policy if exists "administrador remove" on public.app_atalhos;
create policy "liberados leem" on public.app_atalhos for select to authenticated
  using ((select public.inv_is_owner()) or id::text = any((select public.inv_meus_sistemas())::text[]));
create policy "administrador cadastra" on public.app_atalhos for insert to authenticated with check ((select public.inv_is_owner()));
create policy "administrador altera" on public.app_atalhos for update to authenticated using ((select public.inv_is_owner())) with check ((select public.inv_is_owner()));
create policy "administrador remove" on public.app_atalhos for delete to authenticated using ((select public.inv_is_owner()));

commit;
notify pgrst, 'reload schema';

select p.titulo, p.url, (select count(*) from public.inv_admins a where p.id::text = any(a.sistemas)) as pessoas_liberadas
  from public.app_atalhos p order by p.created_at;
