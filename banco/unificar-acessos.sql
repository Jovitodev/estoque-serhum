-- =====================================================================
-- Serhum · acessos por sistema (Inventário e Estoque com um login só)
-- Rode no projeto Supabase "inventario-serhum":
--   SQL Editor > New query > cole tudo > Run
--
-- O que muda:
--   * cada pessoa da lista de acessos (inv_admins) passa a ter os sistemas
--     que pode abrir: 'inventario', 'estoque' ou os dois;
--   * quem já tem acesso hoje continua com os dois, como está;
--   * o administrador principal sempre abre os dois e é quem libera pessoas.
-- Não apaga dados. Pode rodar mais de uma vez.
-- =====================================================================
begin;

do $$
begin
  if to_regclass('public.inv_admins') is null or to_regclass('public.est_itens') is null then
    raise exception 'Faltam as tabelas do Inventário (inv_) ou do Estoque (est_). Confira o projeto selecionado e se o instalar-estoque.sql já foi rodado.';
  end if;
end $$;

-- ---------- Sistemas de cada pessoa ----------
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'inv_admins' and column_name = 'sistemas') then
    alter table public.inv_admins add column sistemas text[] not null default '{inventario}';
    update public.inv_admins set sistemas = '{inventario,estoque}'; -- hoje todos abrem os dois
  end if;
end $$;
alter table public.inv_admins drop constraint if exists inv_admins_sistemas_ok;
alter table public.inv_admins add constraint inv_admins_sistemas_ok
  check (array_to_string(sistemas, ',') ~ '^((inventario|estoque|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})(,|$))*$'); -- os códigos longos são aplicativos com link (aplicativos.sql)

-- Administrador principal dos dois sistemas
insert into public.inv_admins(email, nome, role, sistemas, added_by)
values ('joao.oliveira@serhum.com.br', 'João Victor Oliveira', 'owner', '{inventario,estoque}', 'setup')
on conflict (email) do update set role = 'owner', sistemas = '{inventario,estoque}';

-- ---------- Quem pode o quê ----------
create or replace function public.inv_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.inv_admins
                  where email = lower(coalesce(auth.jwt()->>'email',''))
                    and (role = 'owner' or 'inventario' = any(sistemas)));
$$;
create or replace function public.est_acesso() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.inv_admins
                  where email = lower(coalesce(auth.jwt()->>'email',''))
                    and (role = 'owner' or 'estoque' = any(sistemas)));
$$;
-- O que a pessoa que está logada pode abrir (ou nulo, se não foi liberada)
create or replace function public.inv_meu_acesso() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', email, 'nome', nome, 'role', role,
           'sistemas', case when role = 'owner' then array['inventario','estoque'] else sistemas end)
    from public.inv_admins where email = lower(coalesce(auth.jwt()->>'email',''));
$$;
revoke execute on function public.inv_is_admin(), public.est_acesso(), public.inv_meu_acesso() from anon, public;
grant execute on function public.inv_is_admin(), public.est_acesso(), public.inv_meu_acesso() to authenticated;

-- ---------- Estoque: passa a exigir o acesso "estoque" ----------
do $$
declare t text; def text;
begin
  foreach t in array array['est_itens','est_movimentos','est_equipamentos','est_servicos'] loop
    execute format('drop policy if exists "admins" on public.%I', t);
    execute format('create policy "admins" on public.%I for all to authenticated using ((select public.est_acesso())) with check ((select public.est_acesso()))', t);
  end loop;
  -- a função que muda o saldo troca só a checagem de permissão
  def := pg_get_functiondef('public.est_movimentar(uuid,text,numeric,text,text)'::regprocedure);
  if position('public.inv_is_admin()' in def) > 0 then
    execute replace(def, 'public.inv_is_admin()', 'public.est_acesso()');
  end if;
end $$;

-- ---------- Ar-condicionado e salas: usados pelos dois sistemas ----------
do $$
declare t text; quem text := '((select public.inv_is_admin()) or (select public.est_acesso()))';
begin
  foreach t in array array['inv_ar','inv_ar_manutencoes'] loop
    execute format('drop policy if exists "admins select" on public.%I', t);
    execute format('drop policy if exists "admins insert" on public.%I', t);
    execute format('drop policy if exists "admins update" on public.%I', t);
    execute format('drop policy if exists "admins delete" on public.%I', t);
    execute format('create policy "admins select" on public.%I for select to authenticated using (%s)', t, quem);
    execute format('create policy "admins insert" on public.%I for insert to authenticated with check (%s)', t, quem);
    execute format('create policy "admins update" on public.%I for update to authenticated using (%s) with check (%s)', t, quem, quem);
    execute format('create policy "admins delete" on public.%I for delete to authenticated using (%s)', t, quem);
  end loop;
  -- salas: quem só tem o Estoque apenas lê
  drop policy if exists "admins select" on public.inv_salas;
  execute format('create policy "admins select" on public.inv_salas for select to authenticated using (%s)', quem);
end $$;

commit;
notify pgrst, 'reload schema';

select email, nome, case when role = 'owner' then 'administrador' else 'usuário' end as papel, sistemas
  from public.inv_admins order by role desc, email;
