-- =====================================================================
-- Estoque Serhum · instalação
-- Rode no projeto Supabase "inventario-serhum":
--   SQL Editor > New query > cole tudo > Run
--
-- Só cria tabelas novas (est_*). Não altera nem apaga nada do Inventário:
-- as tabelas inv_salas, inv_ar e inv_ar_manutencoes são usadas como estão.
-- Pode rodar mais de uma vez sem perder dados.
-- =====================================================================
begin;

do $$
begin
  if to_regprocedure('public.inv_is_admin()') is null or to_regclass('public.inv_ar') is null then
    raise exception 'Este não parece ser o projeto do Inventário Serhum (faltam as tabelas inv_). Confira o projeto selecionado.';
  end if;
end $$;

-- Quem pode usar o Estoque. Até rodar o unificar-acessos.sql, é quem acessa o Inventário.
do $$
begin
  if to_regprocedure('public.est_acesso()') is null then
    create function public.est_acesso() returns boolean language sql stable security definer set search_path = '' as 'select public.inv_is_admin()';
    revoke execute on function public.est_acesso() from anon, public;
    grant execute on function public.est_acesso() to authenticated;
  end if;
end $$;

-- ---------- Itens de estoque ----------
create table if not exists public.est_itens (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  categoria text not null check (categoria in ('limpeza','expediente','cozinha','manutencao','outros')),
  unidade text not null default 'un',
  quantidade numeric(12,2) not null default 0 check (quantidade >= 0),
  minimo numeric(12,2) not null default 0 check (minimo >= 0),
  local text,
  validade date,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create unique index if not exists est_itens_nome_idx on public.est_itens (categoria, lower(nome));

-- Toda entrada, saída e contagem. Ninguém edita nem apaga: é o histórico oficial.
create table if not exists public.est_movimentos (
  id bigint generated always as identity primary key,
  item_id uuid references public.est_itens(id) on delete set null,
  item_nome text not null,
  categoria text not null,
  unidade text not null,
  tipo text not null check (tipo in ('entrada','saida','ajuste')),
  quantidade numeric(12,2) not null,
  saldo_antes numeric(12,2) not null,
  saldo_depois numeric(12,2) not null,
  destino text,
  motivo text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists est_mov_data_idx on public.est_movimentos (created_at desc);
create index if not exists est_mov_item_idx on public.est_movimentos (item_id, created_at desc);

-- ---------- Filtros, extintores e áreas de dedetização ----------
create table if not exists public.est_equipamentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('filtro','extintor','dedetizacao')),
  codigo text not null check (length(trim(codigo)) > 0),
  sala_id uuid references public.inv_salas(id) on delete set null,
  marca text,
  modelo text,
  capacidade text,
  status text not null default 'funcionando' check (status in ('funcionando','manutencao','defeito','desativado')),
  periodicidade_meses integer not null default 6 check (periodicidade_meses between 1 and 60),
  ultima_manutencao date,
  teste_hidrostatico date,            -- só extintor: vencimento do teste do cilindro
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create unique index if not exists est_equip_codigo_idx on public.est_equipamentos (tipo, lower(codigo));
create index if not exists est_equip_sala_idx on public.est_equipamentos (sala_id);

create table if not exists public.est_servicos (
  id uuid primary key default gen_random_uuid(),
  equipamento_id uuid references public.est_equipamentos(id) on delete set null,
  equipamento_tipo text not null,
  equipamento_codigo text not null,
  data date not null,
  tipo text not null check (tipo in ('preventiva','corretiva','limpeza','instalacao','troca_refil','recarga','inspecao','aplicacao')),
  situacao text not null default 'realizado' check (situacao in ('realizado','previsto')),
  empresa text,
  responsavel text,
  descricao text,
  custo numeric(12,2) check (custo >= 0),
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists est_serv_equip_idx on public.est_servicos (equipamento_id, data desc);

-- ---------- Funções ----------
create or replace function public.est_touch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.jwt()->>'email', new.updated_by);
  return new;
end $$;

-- Preenche os dados do equipamento e atualiza a data da última manutenção.
-- Corretiva e inspeção não reiniciam o prazo (mesma regra dos ar-condicionados).
create or replace function public.est_servico_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.jwt()->>'email';
    select tipo, codigo into new.equipamento_tipo, new.equipamento_codigo
      from public.est_equipamentos where id = new.equipamento_id;
    if not found then raise exception 'Equipamento não encontrado.'; end if;
  end if;
  if new.situacao = 'realizado' and new.equipamento_id is not null and new.tipo not in ('corretiva','inspecao') then
    update public.est_equipamentos
       set ultima_manutencao = greatest(coalesce(ultima_manutencao, new.data), new.data)
     where id = new.equipamento_id;
  end if;
  return new;
end $$;

-- Único caminho para mudar a quantidade de um item.
-- Trava a linha: duas pessoas dando baixa ao mesmo tempo não erram o saldo.
-- Em 'ajuste', p_quantidade é o total contado na prateleira.
create or replace function public.est_movimentar(
  p_item uuid, p_tipo text, p_quantidade numeric, p_destino text default null, p_motivo text default null
) returns public.est_itens
language plpgsql security definer set search_path = '' as $$
declare it public.est_itens; novo numeric(12,2); qtd numeric(12,2) := round(p_quantidade, 2);
begin
  if not public.est_acesso() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_tipo is null or p_tipo not in ('entrada','saida','ajuste') then raise exception 'Tipo de movimentação inválido.'; end if;
  if qtd is null or qtd = 'NaN' or qtd < 0 or (qtd = 0 and p_tipo <> 'ajuste') then raise exception 'Informe uma quantidade maior que zero.'; end if;

  select * into it from public.est_itens where id = p_item for update;
  if not found then raise exception 'Item não encontrado.'; end if;

  novo := case p_tipo when 'entrada' then it.quantidade + qtd when 'saida' then it.quantidade - qtd else qtd end;
  if novo < 0 then
    raise exception 'Saldo insuficiente: há apenas % % de %.', trim_scale(it.quantidade), it.unidade, it.nome;
  end if;

  insert into public.est_movimentos (item_id, item_nome, categoria, unidade, tipo, quantidade, saldo_antes, saldo_depois, destino, motivo, created_by)
  values (it.id, it.nome, it.categoria, it.unidade, p_tipo, qtd, it.quantidade, novo,
          nullif(trim(p_destino), ''), nullif(trim(p_motivo), ''), auth.jwt()->>'email');
  update public.est_itens set quantidade = novo where id = it.id returning * into it;
  return it;
end $$;

revoke execute on function public.est_touch(), public.est_servico_sync() from public, anon, authenticated;
revoke execute on function public.est_movimentar(uuid, text, numeric, text, text) from public, anon;
grant execute on function public.est_movimentar(uuid, text, numeric, text, text) to authenticated;

drop trigger if exists est_itens_touch on public.est_itens;
create trigger est_itens_touch before insert or update on public.est_itens for each row execute function public.est_touch();
drop trigger if exists est_equip_touch on public.est_equipamentos;
create trigger est_equip_touch before insert or update on public.est_equipamentos for each row execute function public.est_touch();
drop trigger if exists est_servico_sync on public.est_servicos;
create trigger est_servico_sync before insert or update of situacao, data, tipo on public.est_servicos for each row execute function public.est_servico_sync();

-- ---------- Segurança: só quem é administrador do Inventário ----------
alter table public.est_itens enable row level security;
alter table public.est_movimentos enable row level security;
alter table public.est_equipamentos enable row level security;
alter table public.est_servicos enable row level security;

revoke all on public.est_itens, public.est_movimentos, public.est_equipamentos, public.est_servicos from public, anon, authenticated;
grant select, delete on public.est_itens to authenticated;
-- sem a coluna "quantidade": o saldo só muda por est_movimentar()
grant insert (nome, categoria, unidade, minimo, local, validade, observacoes) on public.est_itens to authenticated;
grant update (nome, categoria, unidade, minimo, local, validade, observacoes) on public.est_itens to authenticated;
grant select on public.est_movimentos to authenticated;
grant select, insert, update, delete on public.est_equipamentos, public.est_servicos to authenticated;

do $$
declare t text;
begin
  foreach t in array array['est_itens','est_movimentos','est_equipamentos','est_servicos'] loop
    execute format('drop policy if exists "admins" on public.%I', t);
    execute format('create policy "admins" on public.%I for all to authenticated using ((select public.est_acesso())) with check ((select public.est_acesso()))', t);
  end loop;
end $$;

commit;

-- Avisa a API que há tabelas novas
notify pgrst, 'reload schema';

select 'Estoque instalado' as resultado,
       (select count(*) from public.inv_ar) as ar_condicionados,
       (select count(*) from public.inv_salas) as salas;
