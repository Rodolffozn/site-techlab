-- =====================================================================
-- TECHLAB IA | 01_esquema.sql
-- Etapa 04 (estrutura de dados), Etapa 05 (equipamentos), Etapa 06 (OS),
-- Etapa 07 (catálogo), Etapa 09 (trilha da IA), Etapa 11 (estoque).
-- Executar PRIMEIRO em um projeto Supabase de TESTE.
-- Todos os IDs são UUID (chave estável). Códigos legíveis (PC-000001,
-- OS-2026-0001) são apenas para exibição.
-- =====================================================================

create extension if not exists pgcrypto;
-- Datas padrão usam o horário de Brasília (o servidor do Supabase trabalha em UTC).

-- ---------------------------------------------------------------------
-- Usuários e perfis (Etapa 13)
-- ---------------------------------------------------------------------
create table if not exists public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null default '',
  email       text,
  papel       text not null default 'consulta'
              check (papel in ('admin','professor','tecnico','consulta')),
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);
comment on table public.perfis is 'Um registro por usuário do Supabase Auth. Papel define as permissões.';

-- ---------------------------------------------------------------------
-- Clientes / solicitantes (dono ou setor do equipamento)
-- ---------------------------------------------------------------------
create sequence if not exists public.seq_cliente;
create table if not exists public.clientes (
  id            uuid primary key default gen_random_uuid(),
  codigo        text not null unique default ('CL-' || lpad(nextval('public.seq_cliente')::text, 4, '0')),
  nome          text not null check (length(trim(nome)) >= 2),
  setor         text,
  contato       text,
  criado_por    uuid default auth.uid() references public.perfis(id),
  criado_em     timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em timestamptz
);

-- ---------------------------------------------------------------------
-- Equipamentos (Etapa 05)
-- ---------------------------------------------------------------------
create sequence if not exists public.seq_equipamento;
create table if not exists public.equipamentos (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null unique default ('PC-' || lpad(nextval('public.seq_equipamento')::text, 6, '0')),
  categoria      text not null check (categoria in ('Notebook','Desktop','All-in-one','Monitor','Servidor','Outro')),
  fabricante     text not null check (length(trim(fabricante)) >= 2),
  modelo         text not null check (length(trim(modelo)) >= 1),
  patrimonio     text unique,
  numero_serie   text,
  localizacao    text,
  responsavel    text,
  cliente_id     uuid references public.clientes(id),
  estado         text not null default 'Ativo'
                 check (estado in ('Ativo','Em manutenção','Aguardando peça','Baixado')),
  data_entrada   date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  observacoes    text,
  arquivado      boolean not null default false,
  criado_por     uuid default auth.uid() references public.perfis(id),
  criado_em      timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id),
  atualizado_em  timestamptz
);
create index if not exists idx_equip_busca on public.equipamentos
  using gin (to_tsvector('simple', coalesce(codigo,'') || ' ' || coalesce(patrimonio,'') || ' ' || fabricante || ' ' || modelo));

-- ---------------------------------------------------------------------
-- Catálogo de componentes (Etapa 07) - formato interno normalizado
-- ---------------------------------------------------------------------
create table if not exists public.catalogo_componentes (
  id                uuid primary key default gen_random_uuid(),
  tipo              text not null check (tipo in ('CPU','Placa-mãe','RAM','GPU','SSD','HD','Fonte','Gabinete','Cooler','Monitor','Rede','Periférico')),
  fabricante        text not null,
  modelo            text not null,
  codigo_fabricante text,
  gtin              text,
  caracteristicas   jsonb not null default '{}'::jsonb,
  imagem_url        text,
  fonte             text not null default 'cadastro_local',
  fonte_ficticia    boolean not null default false,
  atualizado_em     date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  criado_por        uuid default auth.uid() references public.perfis(id),
  criado_em         timestamptz not null default now(),
  unique (tipo, fabricante, modelo)
);
comment on column public.catalogo_componentes.fonte is 'Origem do dado: cadastro_local, fabricante, demonstracao (fictícia) ou nome da API autorizada.';

-- ---------------------------------------------------------------------
-- Componentes instalados em cada equipamento (Etapa 05, passo 02)
-- ---------------------------------------------------------------------
create table if not exists public.componentes_instalados (
  id              uuid primary key default gen_random_uuid(),
  equipamento_id  uuid not null references public.equipamentos(id) on delete cascade,
  tipo            text not null check (tipo in ('CPU','Placa-mãe','RAM','GPU','SSD','HD','Fonte','Gabinete','Cooler','Monitor','Rede','Periférico')),
  descricao       text not null,
  especificacoes  jsonb not null default '{}'::jsonb,
  catalogo_id     uuid references public.catalogo_componentes(id),
  origem          text not null default 'manual' check (origem in ('manual','inventario_windows','catalogo')),
  criado_por      uuid default auth.uid() references public.perfis(id),
  criado_em       timestamptz not null default now()
);
create index if not exists idx_comp_equip on public.componentes_instalados(equipamento_id);

-- ---------------------------------------------------------------------
-- Estados e transições da OS: PARAMETRIZÁVEIS (Etapa 06)
-- ---------------------------------------------------------------------
create table if not exists public.os_estados (
  nome      text primary key,
  ordem     int not null,
  final     boolean not null default false,
  descricao text not null
);
create table if not exists public.os_transicoes (
  de           text not null references public.os_estados(nome) on update cascade,
  para         text not null references public.os_estados(nome) on update cascade,
  exige_motivo boolean not null default false,
  primary key (de, para)
);

-- ---------------------------------------------------------------------
-- Ordens de serviço (Etapa 06)
-- ---------------------------------------------------------------------
create sequence if not exists public.seq_os;
create table if not exists public.ordens_servico (
  id                    uuid primary key default gen_random_uuid(),
  numero                text not null unique default ('OS-' || to_char(now() at time zone 'America/Sao_Paulo','YYYY') || '-' || lpad(nextval('public.seq_os')::text, 4, '0')),
  equipamento_id        uuid not null references public.equipamentos(id),
  cliente_id            uuid references public.clientes(id),
  solicitante           text not null check (length(trim(solicitante)) >= 2),
  defeito_relatado      text not null check (length(trim(defeito_relatado)) >= 10),
  prioridade            text not null default 'Média' check (prioridade in ('Baixa','Média','Alta','Urgente')),
  tecnico_id            uuid references public.perfis(id),
  estado                text not null default 'Recebido' references public.os_estados(nome) on update cascade,
  data_abertura         date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  -- checklist de recebimento: estado físico, acessórios, tem_senha (SEM registrar a senha), fotos, observações
  checklist_recebimento jsonb not null default '{}'::jsonb,
  -- orçamento e aprovação separados da execução
  orcamento_descricao   text,
  orcamento_valor       numeric(12,2) check (orcamento_valor is null or orcamento_valor >= 0),
  orcamento_status      text not null default 'Não necessário'
                        check (orcamento_status in ('Não necessário','Pendente','Aprovado','Recusado')),
  autorizado_por        text,
  autorizacao_registrada_por uuid references public.perfis(id),
  autorizado_em         timestamptz,
  -- validação final
  validacao_final       jsonb not null default '{}'::jsonb,
  concluido_por         uuid references public.perfis(id),
  concluido_em          timestamptz,
  criado_por            uuid default auth.uid() references public.perfis(id),
  criado_em             timestamptz not null default now(),
  atualizado_por        uuid references public.perfis(id),
  atualizado_em         timestamptz
);
create index if not exists idx_os_equip on public.ordens_servico(equipamento_id);
create index if not exists idx_os_tecnico on public.ordens_servico(tecnico_id);
create index if not exists idx_os_estado on public.ordens_servico(estado);

-- Histórico IMUTÁVEL de mudanças de estado
create table if not exists public.etapas_os (
  id           bigint generated always as identity primary key,
  os_id        uuid not null references public.ordens_servico(id) on delete cascade,
  de           text,
  para         text not null,
  motivo       text,
  responsavel  uuid default auth.uid() references public.perfis(id),
  data         timestamptz not null default now()
);
create index if not exists idx_etapas_os on public.etapas_os(os_id);

-- Testes de diagnóstico: cada evidência pertence a uma OS (imutável)
create table if not exists public.testes_diagnostico (
  id         uuid primary key default gen_random_uuid(),
  os_id      uuid not null references public.ordens_servico(id) on delete cascade,
  hipotese   text not null,
  teste      text not null,
  resultado  text not null,
  evidencia  text,
  autor      uuid default auth.uid() references public.perfis(id),
  criado_em  timestamptz not null default now()
);
create index if not exists idx_testes_os on public.testes_diagnostico(os_id);

-- Trilha de decisão da IA (Etapa 09, passo 07)
create table if not exists public.sugestoes_ia (
  id            uuid primary key default gen_random_uuid(),
  os_id         uuid not null references public.ordens_servico(id) on delete cascade,
  sintoma       text not null,
  dados_enviados jsonb not null default '{}'::jsonb,
  resposta      jsonb not null,
  origem        text not null check (origem in ('ia','roteiro_local')),
  decisao       text not null default 'pendente' check (decisao in ('pendente','aceita','rejeitada')),
  nota_tecnico  text,
  decidido_por  uuid references public.perfis(id),
  decidido_em   timestamptz,
  criado_por    uuid default auth.uid() references public.perfis(id),
  criado_em     timestamptz not null default now()
);
create index if not exists idx_sugestoes_os on public.sugestoes_ia(os_id);

-- ---------------------------------------------------------------------
-- Estoque (Etapa 11)
-- ---------------------------------------------------------------------
create sequence if not exists public.seq_material;
create table if not exists public.materiais (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null unique default ('MAT-' || lpad(nextval('public.seq_material')::text, 4, '0')),
  descricao      text not null check (length(trim(descricao)) >= 3),
  categoria      text not null,
  fabricante     text,
  unidade        text not null default 'un',
  quantidade     numeric(12,3) not null default 0 check (quantidade >= 0),
  estoque_minimo numeric(12,3) not null default 0 check (estoque_minimo >= 0),
  local          text,
  custo          numeric(12,2) check (custo is null or custo >= 0),
  catalogo_id    uuid references public.catalogo_componentes(id),
  ativo          boolean not null default true,
  criado_por     uuid default auth.uid() references public.perfis(id),
  criado_em      timestamptz not null default now()
);
comment on column public.materiais.quantidade is 'Saldo. Só muda pela função registrar_movimento (nunca editar direto).';

create table if not exists public.movimentos_estoque (
  id                 uuid primary key default gen_random_uuid(),
  material_id        uuid not null references public.materiais(id),
  tipo               text not null check (tipo in ('entrada','saida','devolucao','ajuste')),
  quantidade         numeric(12,3) not null check (quantidade <> 0),
  saldo_apos         numeric(12,3) not null,
  os_id              uuid references public.ordens_servico(id),
  motivo             text,
  documento          text,
  lote               text,
  chave_idempotencia text not null unique,
  usuario            uuid default auth.uid() references public.perfis(id),
  criado_em          timestamptz not null default now()
);
create index if not exists idx_mov_material on public.movimentos_estoque(material_id);
create index if not exists idx_mov_os on public.movimentos_estoque(os_id);

-- ---------------------------------------------------------------------
-- Anexos privados (Etapa 05 passo 03, Etapa 13 passo 05)
-- ---------------------------------------------------------------------
create table if not exists public.anexos (
  id            uuid primary key default gen_random_uuid(),
  entidade      text not null check (entidade in ('equipamento','os')),
  entidade_id   uuid not null,
  caminho       text not null unique,
  nome_original text not null,
  tipo_mime     text not null check (tipo_mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  tamanho       bigint not null check (tamanho > 0 and tamanho <= 5242880),
  descricao     text,
  criado_por    uuid default auth.uid() references public.perfis(id),
  criado_em     timestamptz not null default now()
);
create index if not exists idx_anexos_ent on public.anexos(entidade, entidade_id);

-- ---------------------------------------------------------------------
-- Auditoria (Etapa 04 passo 05, Etapa 13)
-- ---------------------------------------------------------------------
create table if not exists public.auditoria (
  id          bigint generated always as identity primary key,
  tabela      text not null,
  registro_id text,
  acao        text not null,
  antes       jsonb,
  depois      jsonb,
  usuario     uuid,
  data        timestamptz not null default now()
);
create index if not exists idx_auditoria_data on public.auditoria(data desc);
