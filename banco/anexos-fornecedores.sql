-- =====================================================================
-- Estoque Serhum · caixa d'água, "toda a empresa", documentos e fornecedores
-- Rode no SQL Editor do projeto inventario-serhum, DEPOIS de instalar-estoque.sql.
-- Pode rodar mais de uma vez: nada é duplicado nem apagado.
-- =====================================================================
begin;

do $$ begin
  if to_regclass('public.est_equipamentos') is null then
    raise exception 'Rode antes o arquivo instalar-estoque.sql.';
  end if;
end $$;

-- ---------- Caixa d'água e locais que não são uma sala ----------
alter table public.est_equipamentos drop constraint if exists est_equipamentos_tipo_check;
alter table public.est_equipamentos add constraint est_equipamentos_tipo_check
  check (tipo in ('filtro','extintor','dedetizacao','caixa'));
-- "Toda a empresa", "Caixa d'água": usado quando não há uma sala escolhida
alter table public.est_equipamentos add column if not exists local text;
alter table public.est_equipamentos drop constraint if exists est_equipamentos_local_check;
alter table public.est_equipamentos add constraint est_equipamentos_local_check check (length(local) <= 60);

-- ---------- Fornecedores e avaliação ----------
create table if not exists public.est_fornecedores (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  servico text check (length(servico) <= 80),
  contato text check (length(contato) <= 80),
  email text check (email ~ '^[^@[:space:]<>",;]+@[^@[:space:]<>",;]+\.[^@[:space:]<>",;]+$'),
  telefone text check (length(telefone) <= 30),
  avaliacao text check (avaliacao in ('bom','regular','ruim')),
  avaliacao_obs text check (length(avaliacao_obs) <= 500),
  avaliado_em date,
  observacoes text check (length(observacoes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create unique index if not exists est_forn_nome_idx on public.est_fornecedores (lower(nome));
drop trigger if exists est_forn_touch on public.est_fornecedores;
create trigger est_forn_touch before insert or update on public.est_fornecedores for each row execute function public.est_touch();

-- ---------- Documentos (certificados, contratos) ----------
-- O arquivo fica no Storage, em um espaço fechado; aqui fica só o registro.
create table if not exists public.est_anexos (
  id uuid primary key default gen_random_uuid(),
  alvo text not null check (alvo in ('equipamento','fornecedor')),
  alvo_id uuid not null,
  nome text not null check (length(trim(nome)) between 1 and 120),
  caminho text not null unique check (caminho ~ '^(equipamento|fornecedor)/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'),
  tamanho integer check (tamanho >= 0),
  tipo text check (length(tipo) <= 100),
  created_by text default (auth.jwt()->>'email'),
  created_at timestamptz not null default now()
);
create index if not exists est_anexos_alvo_idx on public.est_anexos (alvo, alvo_id);

alter table public.est_fornecedores enable row level security;
alter table public.est_anexos enable row level security;
revoke all on public.est_fornecedores, public.est_anexos from public, anon, authenticated;
grant select, insert, update, delete on public.est_fornecedores to authenticated;
grant select, delete on public.est_anexos to authenticated;
grant insert (alvo, alvo_id, nome, caminho, tamanho, tipo) on public.est_anexos to authenticated;

do $$
declare t text;
begin
  foreach t in array array['est_fornecedores','est_anexos'] loop
    execute format('drop policy if exists "admins" on public.%I', t);
    execute format('create policy "admins" on public.%I for all to authenticated using ((select public.est_acesso())) with check ((select public.est_acesso()))', t);
  end loop;
end $$;

-- Espaço fechado para os arquivos: só quem tem o Estoque liberado lê, envia ou apaga.
-- Até 10 MB por arquivo; só PDF e imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estoque', 'estoque', false, 10485760, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "estoque ler" on storage.objects;
drop policy if exists "estoque enviar" on storage.objects;
drop policy if exists "estoque apagar" on storage.objects;
create policy "estoque ler" on storage.objects for select to authenticated using (bucket_id = 'estoque' and (select public.est_acesso()));
create policy "estoque enviar" on storage.objects for insert to authenticated with check (bucket_id = 'estoque' and (select public.est_acesso()));
create policy "estoque apagar" on storage.objects for delete to authenticated using (bucket_id = 'estoque' and (select public.est_acesso()));

commit;

notify pgrst, 'reload schema';

select 'Estoque atualizado' as resultado,
       (select count(*) from public.est_fornecedores) as fornecedores,
       (select count(*) from public.est_anexos) as documentos,
       (select public from storage.buckets where id = 'estoque') as arquivos_publicos;
