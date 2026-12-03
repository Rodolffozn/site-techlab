-- =====================================================================
-- TECHLAB IA | BANCO COMPLETO (arquivos 01 a 04 juntos)
-- Cole TUDO no Supabase: SQL Editor > New query > Run.
-- Pode ser executado de novo sem perder dados.
-- =====================================================================

-- >>>>>>>>>> 01_esquema.sql <<<<<<<<<<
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

-- >>>>>>>>>> 02_funcoes.sql <<<<<<<<<<
-- =====================================================================
-- TECHLAB IA | 02_funcoes.sql
-- Regras que NÃO podem depender da tela: estados da OS, aprovação,
-- estoque sem saldo negativo e sem duplicidade, histórico imutável,
-- auditoria. (Etapas 04, 06, 11 e 13)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Estados e transições padrão (podem ser alterados pelo administrador)
-- ---------------------------------------------------------------------
insert into public.os_estados (nome, ordem, final, descricao) values
  ('Recebido', 1, false, 'Equipamento recebido e OS registrada com checklist de entrada.'),
  ('Triagem', 2, false, 'Conferência inicial, prioridade e definição do técnico.'),
  ('Em diagnóstico', 3, false, 'Técnico investigando, com testes e evidências registrados.'),
  ('Aguardando autorização ou peça', 4, false, 'Parado esperando aprovação do orçamento ou chegada de peça.'),
  ('Em reparo', 5, false, 'Serviço autorizado em execução.'),
  ('Em teste', 6, false, 'Reparo feito; validando o resultado.'),
  ('Concluído', 7, false, 'Serviço validado, com testes, resultado e responsável registrados.'),
  ('Entregue', 8, true, 'Equipamento devolvido ao solicitante.'),
  ('Cancelado', 9, true, 'OS cancelada com motivo registrado.')
on conflict (nome) do nothing;

insert into public.os_transicoes (de, para, exige_motivo) values
  ('Recebido','Triagem',false), ('Recebido','Cancelado',true),
  ('Triagem','Em diagnóstico',false), ('Triagem','Cancelado',true),
  ('Em diagnóstico','Aguardando autorização ou peça',false), ('Em diagnóstico','Em reparo',false), ('Em diagnóstico','Cancelado',true),
  ('Aguardando autorização ou peça','Em reparo',false), ('Aguardando autorização ou peça','Em diagnóstico',false), ('Aguardando autorização ou peça','Cancelado',true),
  ('Em reparo','Em teste',false), ('Em reparo','Aguardando autorização ou peça',false), ('Em reparo','Em diagnóstico',true),
  ('Em teste','Concluído',false), ('Em teste','Em reparo',true),
  ('Concluído','Entregue',false), ('Concluído','Em diagnóstico',true),
  ('Entregue','Triagem',true),
  ('Cancelado','Triagem',true)
on conflict (de, para) do nothing;

-- ---------------------------------------------------------------------
-- Funções auxiliares de permissão (usadas pelas políticas RLS)
-- SECURITY DEFINER para poderem ler tabelas protegidas sem recursão.
-- ---------------------------------------------------------------------
create or replace function public.papel_atual()
returns text language sql stable security definer set search_path = public as $$
  select p.papel from public.perfis p where p.id = auth.uid() and p.ativo
$$;

create or replace function public.eh_gestor()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.papel_atual() in ('admin','professor'), false)
$$;

create or replace function public.pode_escrever()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.papel_atual() in ('admin','professor','tecnico'), false)
$$;

create or replace function public.pode_ver_os(p_os uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.papel_atual() in ('admin','professor','consulta') then true
    when public.papel_atual() = 'tecnico' then exists (
      select 1 from public.ordens_servico o
      where o.id = p_os and (o.tecnico_id = auth.uid() or o.criado_por = auth.uid()))
    else false end
$$;

create or replace function public.pode_editar_os(p_os uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.eh_gestor() then exists (select 1 from public.ordens_servico where id = p_os)
    when public.papel_atual() = 'tecnico' then exists (
      select 1 from public.ordens_servico o
      where o.id = p_os and (o.tecnico_id = auth.uid() or o.criado_por = auth.uid()))
    else false end
$$;

create or replace function public.pode_ver_equip(p_eq uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.papel_atual() in ('admin','professor','consulta') then true
    when public.papel_atual() = 'tecnico' then exists (
      select 1 from public.equipamentos e where e.id = p_eq and e.criado_por = auth.uid())
      or exists (select 1 from public.ordens_servico o where o.equipamento_id = p_eq
                 and (o.tecnico_id = auth.uid() or o.criado_por = auth.uid()))
    else false end
$$;

create or replace function public.pode_editar_equip(p_eq uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.eh_gestor() then true
    when public.papel_atual() = 'tecnico' then public.pode_ver_equip(p_eq)
    else false end
$$;

create or replace function public.pode_ver_cliente(p_cli uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.papel_atual() in ('admin','professor','consulta') then true
    when public.papel_atual() = 'tecnico' then exists (
      select 1 from public.clientes c where c.id = p_cli and c.criado_por = auth.uid())
      or exists (select 1 from public.ordens_servico o where o.cliente_id = p_cli
                 and (o.tecnico_id = auth.uid() or o.criado_por = auth.uid()))
    else false end
$$;

-- ---------------------------------------------------------------------
-- Novo usuário -> cria perfil. O PRIMEIRO usuário vira administrador;
-- os demais entram como 'consulta' até o administrador mudar o papel.
-- ---------------------------------------------------------------------
create or replace function public.criar_perfil_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email, nome, papel)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
          case when exists (select 1 from public.perfis where papel = 'admin') then 'consulta' else 'admin' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists tg_novo_usuario on auth.users;
create trigger tg_novo_usuario after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- ---------------------------------------------------------------------
-- Quem alterou e quando (rastreabilidade)
-- ---------------------------------------------------------------------
create or replace function public.marcar_atualizacao()
returns trigger language plpgsql as $$
begin
  new.atualizado_por := auth.uid();
  new.atualizado_em := now();
  new.criado_por := old.criado_por;
  new.criado_em := old.criado_em;
  return new;
end $$;

drop trigger if exists tg_upd_equip on public.equipamentos;
create trigger tg_upd_equip before update on public.equipamentos for each row execute function public.marcar_atualizacao();
drop trigger if exists tg_upd_cli on public.clientes;
create trigger tg_upd_cli before update on public.clientes for each row execute function public.marcar_atualizacao();

-- ---------------------------------------------------------------------
-- OS: campos controlados só mudam pelas funções oficiais
-- ---------------------------------------------------------------------
create or replace function public.proteger_os()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('techlab.via_funcao', true), '') <> 'on' then
    if new.estado is distinct from old.estado
       or new.concluido_por is distinct from old.concluido_por
       or new.concluido_em is distinct from old.concluido_em
       or new.orcamento_status is distinct from old.orcamento_status
       or new.autorizado_por is distinct from old.autorizado_por
       or new.autorizado_em is distinct from old.autorizado_em
       or new.autorizacao_registrada_por is distinct from old.autorizacao_registrada_por then
      raise exception 'Use as ações da OS (mudar situação / registrar autorização) para alterar estado ou aprovação.'
        using errcode = 'P0001';
    end if;
    if old.estado in (select nome from public.os_estados where final) then
      raise exception 'OS em estado final (%). Reabra a OS com motivo antes de editar.', old.estado using errcode = 'P0001';
    end if;
  end if;
  new.numero := old.numero;
  new.criado_por := old.criado_por;
  new.criado_em := old.criado_em;
  new.atualizado_por := auth.uid();
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists tg_proteger_os on public.ordens_servico;
create trigger tg_proteger_os before update on public.ordens_servico for each row execute function public.proteger_os();

create or replace function public.os_nova_padrao()
returns trigger language plpgsql as $$
begin
  new.estado := 'Recebido';
  new.orcamento_status := coalesce(new.orcamento_status, 'Não necessário');
  if new.orcamento_status in ('Aprovado','Recusado') then new.orcamento_status := 'Pendente'; end if;
  new.autorizado_por := null; new.autorizado_em := null; new.autorizacao_registrada_por := null;
  new.concluido_por := null; new.concluido_em := null;
  new.criado_por := auth.uid();
  return new;
end $$;

drop trigger if exists tg_os_nova on public.ordens_servico;
create trigger tg_os_nova before insert on public.ordens_servico for each row execute function public.os_nova_padrao();

-- primeira linha do histórico
create or replace function public.os_registrar_abertura()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.etapas_os (os_id, de, para, motivo, responsavel)
  values (new.id, null, new.estado, 'OS aberta', auth.uid());
  return new;
end $$;

drop trigger if exists tg_os_abertura on public.ordens_servico;
create trigger tg_os_abertura after insert on public.ordens_servico for each row execute function public.os_registrar_abertura();

-- ---------------------------------------------------------------------
-- Registros imutáveis: histórico, testes, movimentos e auditoria
-- ---------------------------------------------------------------------
create or replace function public.bloquear_alteracao()
returns trigger language plpgsql as $$
begin
  raise exception 'Registro de histórico não pode ser alterado nem apagado (tabela %).', tg_table_name using errcode = 'P0001';
end $$;

drop trigger if exists tg_imut_etapas on public.etapas_os;
create trigger tg_imut_etapas before update or delete on public.etapas_os for each row execute function public.bloquear_alteracao();
drop trigger if exists tg_imut_testes on public.testes_diagnostico;
create trigger tg_imut_testes before update or delete on public.testes_diagnostico for each row execute function public.bloquear_alteracao();
drop trigger if exists tg_imut_mov on public.movimentos_estoque;
create trigger tg_imut_mov before update or delete on public.movimentos_estoque for each row execute function public.bloquear_alteracao();
drop trigger if exists tg_imut_aud on public.auditoria;
create trigger tg_imut_aud before update or delete on public.auditoria for each row execute function public.bloquear_alteracao();

-- ---------------------------------------------------------------------
-- Estoque: saldo só muda por registrar_movimento
-- ---------------------------------------------------------------------
create or replace function public.proteger_material()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.quantidade := 0;  -- saldo inicial entra por movimento de 'entrada'
    new.criado_por := auth.uid();
    return new;
  end if;
  if new.quantidade is distinct from old.quantidade
     and coalesce(current_setting('techlab.via_funcao', true), '') <> 'on' then
    raise exception 'O saldo só muda por movimentação de estoque.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists tg_proteger_material on public.materiais;
create trigger tg_proteger_material before insert or update on public.materiais for each row execute function public.proteger_material();

-- ---------------------------------------------------------------------
-- AÇÃO: mudar o estado da OS (Etapa 06)
-- ---------------------------------------------------------------------
create or replace function public.mudar_estado_os(p_os uuid, p_para text, p_motivo text default null)
returns public.ordens_servico
language plpgsql security definer set search_path = public as $$
declare
  v_os public.ordens_servico;
  v_tr public.os_transicoes;
  v_final boolean;
begin
  if not public.pode_editar_os(p_os) then
    raise exception 'Sem permissão para alterar esta OS.' using errcode = '42501';
  end if;

  select * into v_os from public.ordens_servico where id = p_os for update;

  select * into v_tr from public.os_transicoes where de = v_os.estado and para = p_para;
  if not found then
    raise exception 'Mudança de "%" para "%" não é permitida.', v_os.estado, p_para using errcode = 'P0001';
  end if;
  if v_tr.exige_motivo and length(trim(coalesce(p_motivo, ''))) < 10 then
    raise exception 'Esta mudança exige motivo com pelo menos 10 caracteres.' using errcode = 'P0001';
  end if;

  if p_para = 'Em reparo' and v_os.orcamento_status not in ('Não necessário','Aprovado') then
    raise exception 'O reparo só começa com orçamento aprovado ou marcado como não necessário (situação atual: %).', v_os.orcamento_status using errcode = 'P0001';
  end if;

  if p_para = 'Concluído' then
    if v_os.tecnico_id is null then
      raise exception 'Para concluir, defina o técnico responsável.' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.testes_diagnostico t where t.os_id = p_os) then
      raise exception 'Para concluir, registre pelo menos um teste de diagnóstico com resultado.' using errcode = 'P0001';
    end if;
    if length(trim(coalesce(v_os.validacao_final->>'testes_realizados', ''))) < 5
       or length(trim(coalesce(v_os.validacao_final->>'resultado', ''))) < 5 then
      raise exception 'Para concluir, preencha a validação final (testes realizados e resultado).' using errcode = 'P0001';
    end if;
  end if;

  perform set_config('techlab.via_funcao', 'on', true);
  update public.ordens_servico set
    estado = p_para,
    concluido_por = case when p_para = 'Concluído' then auth.uid()
                         when p_para in ('Entregue') then concluido_por else null end,
    concluido_em  = case when p_para = 'Concluído' then now()
                         when p_para in ('Entregue') then concluido_em else null end
  where id = p_os returning * into v_os;
  perform set_config('techlab.via_funcao', 'off', true);

  insert into public.etapas_os (os_id, de, para, motivo, responsavel)
  values (p_os, v_tr.de, p_para, nullif(trim(coalesce(p_motivo, '')), ''), auth.uid());

  -- estado do equipamento acompanha a OS
  select final into v_final from public.os_estados where nome = p_para;
  update public.equipamentos set estado = case
      when p_para = 'Aguardando autorização ou peça' then 'Aguardando peça'
      when v_final or p_para = 'Concluído' then 'Ativo'
      else 'Em manutenção' end
  where id = v_os.equipamento_id and estado <> 'Baixado';

  return v_os;
end $$;

-- ---------------------------------------------------------------------
-- AÇÃO: orçamento e autorização (separa proposta, autorização e execução)
-- Técnico registra a proposta (Pendente); só professor/admin registra
-- Aprovado ou Recusado, informando QUEM autorizou.
-- ---------------------------------------------------------------------
create or replace function public.registrar_orcamento(
  p_os uuid, p_status text, p_descricao text default null, p_valor numeric default null, p_autorizado_por text default null)
returns public.ordens_servico
language plpgsql security definer set search_path = public as $$
declare v_os public.ordens_servico;
begin
  if p_status not in ('Não necessário','Pendente','Aprovado','Recusado') then
    raise exception 'Situação de orçamento inválida.' using errcode = 'P0001';
  end if;
  if not public.pode_editar_os(p_os) then
    raise exception 'Sem permissão para alterar esta OS.' using errcode = '42501';
  end if;
  if p_status in ('Aprovado','Recusado') then
    if not public.eh_gestor() then
      raise exception 'Somente professor ou administrador registra aprovação ou recusa.' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_autorizado_por, ''))) < 3 then
      raise exception 'Informe quem autorizou ou recusou.' using errcode = 'P0001';
    end if;
  end if;
  if p_status = 'Pendente' and length(trim(coalesce(p_descricao, ''))) < 5 then
    raise exception 'Descreva o orçamento proposto.' using errcode = 'P0001';
  end if;

  select * into v_os from public.ordens_servico where id = p_os for update;
  if v_os.estado in ('Entregue','Cancelado') then
    raise exception 'OS em estado final.' using errcode = 'P0001';
  end if;

  perform set_config('techlab.via_funcao', 'on', true);
  update public.ordens_servico set
    orcamento_status = p_status,
    orcamento_descricao = coalesce(nullif(trim(coalesce(p_descricao, '')), ''), orcamento_descricao),
    orcamento_valor = coalesce(p_valor, orcamento_valor),
    autorizado_por = case when p_status in ('Aprovado','Recusado') then trim(p_autorizado_por) else null end,
    autorizado_em = case when p_status in ('Aprovado','Recusado') then now() else null end,
    autorizacao_registrada_por = case when p_status in ('Aprovado','Recusado') then auth.uid() else null end
  where id = p_os returning * into v_os;
  perform set_config('techlab.via_funcao', 'off', true);

  insert into public.etapas_os (os_id, de, para, motivo, responsavel)
  values (p_os, v_os.estado, v_os.estado,
          'Orçamento: ' || p_status || coalesce(' por ' || v_os.autorizado_por, ''), auth.uid());
  return v_os;
end $$;

-- ---------------------------------------------------------------------
-- AÇÃO: movimentar estoque (Etapa 11)
-- Atômica (trava a linha do material), sem saldo negativo e idempotente:
-- repetir a mesma chave_idempotencia NÃO gera segundo movimento.
-- ---------------------------------------------------------------------
create or replace function public.registrar_movimento(
  p_material uuid, p_tipo text, p_quantidade numeric, p_chave text,
  p_os uuid default null, p_motivo text default null, p_documento text default null, p_lote text default null)
returns public.movimentos_estoque
language plpgsql security definer set search_path = public as $$
declare
  v_mat public.materiais;
  v_mov public.movimentos_estoque;
  v_delta numeric;
  v_consumido numeric;
begin
  if length(trim(coalesce(p_chave, ''))) < 8 then
    raise exception 'Chave de idempotência ausente.' using errcode = 'P0001';
  end if;
  if p_tipo not in ('entrada','saida','devolucao','ajuste') then
    raise exception 'Tipo de movimento inválido.' using errcode = 'P0001';
  end if;
  if p_tipo = 'ajuste' then
    if not public.eh_gestor() then
      raise exception 'Ajuste de inventário exige professor ou administrador.' using errcode = '42501';
    end if;
  elsif not public.pode_escrever() then
    raise exception 'Sem permissão para movimentar estoque.' using errcode = '42501';
  end if;

  select * into v_mat from public.materiais where id = p_material for update;
  if not found then raise exception 'Material não encontrado.' using errcode = 'P0001'; end if;

  -- idempotência: verificada DEPOIS da trava, então requisições repetidas esperam e encontram o registro
  select * into v_mov from public.movimentos_estoque where chave_idempotencia = p_chave;
  if found then return v_mov; end if;

  if p_tipo <> 'ajuste' and (p_quantidade is null or p_quantidade <= 0) then
    raise exception 'Quantidade deve ser maior que zero.' using errcode = 'P0001';
  end if;
  if p_tipo = 'ajuste' and (p_quantidade is null or p_quantidade = 0) then
    raise exception 'Ajuste precisa de quantidade diferente de zero.' using errcode = 'P0001';
  end if;
  if p_tipo = 'saida' then
    if p_os is null then raise exception 'Saída exige a OS de destino.' using errcode = 'P0001'; end if;
    if not public.pode_editar_os(p_os) then raise exception 'Sem permissão nesta OS.' using errcode = '42501'; end if;
  end if;
  if p_tipo in ('devolucao','ajuste') and length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Informe o motivo (mínimo 5 caracteres).' using errcode = 'P0001';
  end if;
  if p_tipo = 'devolucao' and p_os is not null then
    select coalesce(sum(case when tipo = 'saida' then quantidade when tipo = 'devolucao' then -quantidade end), 0)
      into v_consumido from public.movimentos_estoque where material_id = p_material and os_id = p_os;
    if p_quantidade > v_consumido then
      raise exception 'Devolução (%) maior que o consumido nesta OS (%).', p_quantidade, v_consumido using errcode = 'P0001';
    end if;
  end if;

  v_delta := case p_tipo when 'entrada' then p_quantidade when 'devolucao' then p_quantidade
                         when 'saida' then -p_quantidade else p_quantidade end;
  if v_mat.quantidade + v_delta < 0 then
    raise exception 'Saldo insuficiente: há % %, pedido %.', v_mat.quantidade, v_mat.unidade, abs(v_delta) using errcode = 'P0001';
  end if;

  perform set_config('techlab.via_funcao', 'on', true);
  update public.materiais set quantidade = quantidade + v_delta where id = p_material;
  perform set_config('techlab.via_funcao', 'off', true);

  insert into public.movimentos_estoque
    (material_id, tipo, quantidade, saldo_apos, os_id, motivo, documento, lote, chave_idempotencia, usuario)
  values (p_material, p_tipo, case when p_tipo = 'ajuste' then p_quantidade else abs(p_quantidade) end,
          v_mat.quantidade + v_delta, p_os, nullif(trim(coalesce(p_motivo,'')), ''),
          nullif(trim(coalesce(p_documento,'')), ''), nullif(trim(coalesce(p_lote,'')), ''), p_chave, auth.uid())
  returning * into v_mov;
  return v_mov;
end $$;

-- ---------------------------------------------------------------------
-- AÇÃO: técnico aceita ou rejeita sugestão (Etapa 09, passo 06)
-- ---------------------------------------------------------------------
create or replace function public.decidir_sugestao(p_id uuid, p_decisao text, p_nota text default null)
returns public.sugestoes_ia
language plpgsql security definer set search_path = public as $$
declare v_s public.sugestoes_ia;
begin
  if p_decisao not in ('aceita','rejeitada') then
    raise exception 'Decisão inválida.' using errcode = 'P0001';
  end if;
  select * into v_s from public.sugestoes_ia where id = p_id for update;
  if not found or not public.pode_editar_os(v_s.os_id) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if v_s.decisao <> 'pendente' then
    raise exception 'Esta sugestão já foi decidida.' using errcode = 'P0001';
  end if;
  update public.sugestoes_ia set decisao = p_decisao, nota_tecnico = nullif(trim(coalesce(p_nota,'')), ''),
    decidido_por = auth.uid(), decidido_em = now()
  where id = p_id returning * into v_s;
  return v_s;
end $$;

-- ---------------------------------------------------------------------
-- AÇÃO: administrador define papel/ativo de um usuário
-- ---------------------------------------------------------------------
create or replace function public.definir_papel(p_usuario uuid, p_papel text, p_ativo boolean default true)
returns public.perfis
language plpgsql security definer set search_path = public as $$
declare v_p public.perfis;
begin
  if public.papel_atual() is distinct from 'admin' then
    raise exception 'Somente administrador altera papéis.' using errcode = '42501';
  end if;
  if p_papel not in ('admin','professor','tecnico','consulta') then
    raise exception 'Papel inválido.' using errcode = 'P0001';
  end if;
  if (p_papel <> 'admin' or not p_ativo)
     and exists (select 1 from public.perfis where id = p_usuario and papel = 'admin')
     and (select count(*) from public.perfis where papel = 'admin' and ativo) <= 1 then
    raise exception 'Não é possível remover o último administrador ativo.' using errcode = 'P0001';
  end if;
  update public.perfis set papel = p_papel, ativo = p_ativo where id = p_usuario returning * into v_p;
  if not found then raise exception 'Usuário não encontrado.' using errcode = 'P0001'; end if;
  return v_p;
end $$;

-- ---------------------------------------------------------------------
-- Auditoria genérica
-- ---------------------------------------------------------------------
create or replace function public.auditar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.auditoria (tabela, registro_id, acao, antes, depois, usuario)
  values (tg_table_name,
          coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id', ''),
          tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
          auth.uid());
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['perfis','clientes','equipamentos','componentes_instalados','catalogo_componentes',
                           'ordens_servico','testes_diagnostico','sugestoes_ia','materiais','movimentos_estoque',
                           'anexos','os_estados','os_transicoes']
  loop
    execute format('drop trigger if exists tg_auditar on public.%I', t);
    execute format('create trigger tg_auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Apoio às telas
-- ---------------------------------------------------------------------
-- Nomes de usuários para exibir no histórico (só nome; nada de e-mail)
create or replace function public.nomes_perfis(p_ids uuid[])
returns table (id uuid, nome text, papel text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.papel from public.perfis p
  where public.papel_atual() is not null and p.id = any(p_ids)
$$;

-- Lista de quem pode ser técnico responsável (para gestores atribuírem OS)
create or replace function public.listar_tecnicos()
returns table (id uuid, nome text, papel text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.papel from public.perfis p
  where public.papel_atual() is not null and p.ativo and p.papel in ('admin','professor','tecnico')
    and (public.eh_gestor() or p.id = auth.uid())
  order by p.nome
$$;

-- Resumo do painel: respeita o RLS de quem pergunta (SECURITY INVOKER)
create or replace function public.resumo_painel()
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'equipamentos', (select count(*) from public.equipamentos where not arquivado),
    'os_abertas', (select count(*) from public.ordens_servico where estado not in ('Concluído','Entregue','Cancelado')),
    'em_diagnostico', (select count(*) from public.ordens_servico where estado = 'Em diagnóstico'),
    'concluidas', (select count(*) from public.ordens_servico where estado in ('Concluído','Entregue')),
    'estoque_baixo', (select count(*) from public.materiais where ativo and quantidade < estoque_minimo)
  )
$$;

-- >>>>>>>>>> 03_seguranca_rls.sql <<<<<<<<<<
-- =====================================================================
-- TECHLAB IA | 03_seguranca_rls.sql  (Etapa 13)
-- Row Level Security em TODAS as tabelas. O banco confere cada ação,
-- mesmo que alguém chame a API direto ou troque o ID na URL.
--
-- Matriz de permissões
--  Recurso          | admin | professor | tecnico (aluno)                  | consulta
--  Equipamentos     | tudo  | ler/criar/editar | ler/editar os seus ou de OS atribuída; criar | ler
--  Ordens (OS)      | tudo  | ler/criar/editar/aprovar | ler/editar as atribuídas ou criadas; criar | ler
--  Testes/IA        | ler/criar nas OS que pode editar; nunca alterar depois de gravado
--  Estoque          | tudo  | cadastrar material, ajustar | entrada/saída/devolução (saída só em OS sua) | ler
--  Usuários         | definir papéis | ver lista | ver o próprio perfil | ver o próprio perfil
--  Auditoria        | ler   | -         | -                                 | -
--  Excluir          | somente admin (equipamento, OS, catálogo); preferir arquivar/cancelar
-- =====================================================================

-- O papel 'anon' (visitante sem login) não acessa nenhuma tabela.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function
  public.papel_atual(), public.eh_gestor(), public.pode_escrever(),
  public.pode_ver_os(uuid), public.pode_editar_os(uuid),
  public.pode_ver_equip(uuid), public.pode_editar_equip(uuid), public.pode_ver_cliente(uuid),
  public.mudar_estado_os(uuid, text, text),
  public.registrar_orcamento(uuid, text, text, numeric, text),
  public.registrar_movimento(uuid, text, numeric, text, uuid, text, text, text),
  public.decidir_sugestao(uuid, text, text),
  public.definir_papel(uuid, text, boolean),
  public.nomes_perfis(uuid[]), public.listar_tecnicos(), public.resumo_painel()
to authenticated;

alter table public.perfis                 enable row level security;
alter table public.clientes               enable row level security;
alter table public.equipamentos           enable row level security;
alter table public.catalogo_componentes   enable row level security;
alter table public.componentes_instalados enable row level security;
alter table public.os_estados             enable row level security;
alter table public.os_transicoes          enable row level security;
alter table public.ordens_servico         enable row level security;
alter table public.etapas_os              enable row level security;
alter table public.testes_diagnostico     enable row level security;
alter table public.sugestoes_ia           enable row level security;
alter table public.materiais              enable row level security;
alter table public.movimentos_estoque     enable row level security;
alter table public.anexos                 enable row level security;
alter table public.auditoria              enable row level security;

-- Remove políticas antigas deste script (permite executar de novo com segurança)
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and policyname like 'tl_%'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- perfis: cada um vê o próprio; gestores veem todos. Alteração só via definir_papel().
create policy tl_perfis_sel on public.perfis for select to authenticated
  using (id = auth.uid() or public.eh_gestor());

-- clientes
create policy tl_cli_sel on public.clientes for select to authenticated
  using ((public.papel_atual() is not null and criado_por = auth.uid()) or public.pode_ver_cliente(id));
create policy tl_cli_ins on public.clientes for insert to authenticated with check (public.pode_escrever());
create policy tl_cli_upd on public.clientes for update to authenticated
  using (public.eh_gestor() or (public.pode_escrever() and criado_por = auth.uid()))
  with check (public.eh_gestor() or (public.pode_escrever() and criado_por = auth.uid()));
create policy tl_cli_del on public.clientes for delete to authenticated using (public.papel_atual() = 'admin');

-- equipamentos
-- a condição direta em criado_por permite ler a linha recém-criada (INSERT ... RETURNING)
create policy tl_eq_sel on public.equipamentos for select to authenticated
  using ((public.papel_atual() is not null and criado_por = auth.uid()) or public.pode_ver_equip(id));
create policy tl_eq_ins on public.equipamentos for insert to authenticated
  with check (public.pode_escrever() and criado_por = auth.uid());
create policy tl_eq_upd on public.equipamentos for update to authenticated
  using (public.pode_editar_equip(id)) with check (public.pode_editar_equip(id));
create policy tl_eq_del on public.equipamentos for delete to authenticated using (public.papel_atual() = 'admin');

-- componentes instalados
create policy tl_comp_sel on public.componentes_instalados for select to authenticated using (public.pode_ver_equip(equipamento_id));
create policy tl_comp_ins on public.componentes_instalados for insert to authenticated with check (public.pode_editar_equip(equipamento_id));
create policy tl_comp_upd on public.componentes_instalados for update to authenticated
  using (public.pode_editar_equip(equipamento_id)) with check (public.pode_editar_equip(equipamento_id));
create policy tl_comp_del on public.componentes_instalados for delete to authenticated using (public.pode_editar_equip(equipamento_id));

-- catálogo: qualquer usuário ativo lê; quem trabalha cadastra; só admin exclui
create policy tl_cat_sel on public.catalogo_componentes for select to authenticated using (public.papel_atual() is not null);
create policy tl_cat_ins on public.catalogo_componentes for insert to authenticated with check (public.pode_escrever());
create policy tl_cat_upd on public.catalogo_componentes for update to authenticated
  using (public.pode_escrever()) with check (public.pode_escrever());
create policy tl_cat_del on public.catalogo_componentes for delete to authenticated using (public.papel_atual() = 'admin');

-- estados e transições: todos leem; só admin parametriza
create policy tl_est_sel on public.os_estados for select to authenticated using (public.papel_atual() is not null);
create policy tl_est_all on public.os_estados for all to authenticated
  using (public.papel_atual() = 'admin') with check (public.papel_atual() = 'admin');
create policy tl_tr_sel on public.os_transicoes for select to authenticated using (public.papel_atual() is not null);
create policy tl_tr_all on public.os_transicoes for all to authenticated
  using (public.papel_atual() = 'admin') with check (public.papel_atual() = 'admin');

-- ordens de serviço
create policy tl_os_sel on public.ordens_servico for select to authenticated
  using ((public.papel_atual() is not null and (criado_por = auth.uid() or tecnico_id = auth.uid())) or public.pode_ver_os(id));
create policy tl_os_ins on public.ordens_servico for insert to authenticated
  with check (public.pode_escrever() and public.pode_ver_equip(equipamento_id));
create policy tl_os_upd on public.ordens_servico for update to authenticated
  using (public.pode_editar_os(id)) with check (public.pode_editar_os(id));
create policy tl_os_del on public.ordens_servico for delete to authenticated using (public.papel_atual() = 'admin');

-- histórico: só leitura (gravado pelas funções)
create policy tl_etapas_sel on public.etapas_os for select to authenticated using (public.pode_ver_os(os_id));

-- testes de diagnóstico: grava quem edita a OS; ninguém altera depois
create policy tl_testes_sel on public.testes_diagnostico for select to authenticated using (public.pode_ver_os(os_id));
create policy tl_testes_ins on public.testes_diagnostico for insert to authenticated
  with check (public.pode_editar_os(os_id) and autor = auth.uid());

-- sugestões da IA
create policy tl_sug_sel on public.sugestoes_ia for select to authenticated using (public.pode_ver_os(os_id));
create policy tl_sug_ins on public.sugestoes_ia for insert to authenticated
  with check (public.pode_editar_os(os_id) and criado_por = auth.uid() and decisao = 'pendente');

-- estoque
create policy tl_mat_sel on public.materiais for select to authenticated using (public.papel_atual() is not null);
create policy tl_mat_ins on public.materiais for insert to authenticated with check (public.eh_gestor());
create policy tl_mat_upd on public.materiais for update to authenticated using (public.eh_gestor()) with check (public.eh_gestor());
create policy tl_mov_sel on public.movimentos_estoque for select to authenticated using (public.papel_atual() is not null);

-- anexos (metadados)
create policy tl_anx_sel on public.anexos for select to authenticated using (
  case entidade when 'os' then public.pode_ver_os(entidade_id) else public.pode_ver_equip(entidade_id) end);
create policy tl_anx_ins on public.anexos for insert to authenticated with check (
  criado_por = auth.uid() and
  case entidade when 'os' then public.pode_editar_os(entidade_id) else public.pode_editar_equip(entidade_id) end
  and caminho like entidade || '/' || entidade_id::text || '/%');
create policy tl_anx_del on public.anexos for delete to authenticated using (public.eh_gestor() or criado_por = auth.uid());

-- auditoria: somente administrador
create policy tl_aud_sel on public.auditoria for select to authenticated using (public.papel_atual() = 'admin');

-- >>>>>>>>>> 04_armazenamento.sql <<<<<<<<<<
-- =====================================================================
-- TECHLAB IA | 04_armazenamento.sql  (Etapa 05 passo 03, Etapa 13 passo 05)
-- Bucket PRIVADO para fotos e documentos. Limite: 5 MB; tipos: JPG, PNG,
-- WEBP e PDF. Caminho obrigatório: {entidade}/{id}/{nome-aleatório}.{ext}
-- Downloads só por link assinado de curta duração.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anexos', 'anexos', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Verifica se a pasta {entidade}/{id} pertence a algo que o usuário pode ver/editar
create or replace function public.pasta_anexo_permitida(p_nome text, p_editar boolean)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_partes text[] := string_to_array(p_nome, '/');
  v_id uuid;
begin
  if array_length(v_partes, 1) <> 3 then return false; end if;
  begin
    v_id := v_partes[2]::uuid;
  exception when others then
    return false;
  end;
  if v_partes[1] = 'os' then
    return case when p_editar then public.pode_editar_os(v_id) else public.pode_ver_os(v_id) end;
  elsif v_partes[1] = 'equipamento' then
    return case when p_editar then public.pode_editar_equip(v_id) else public.pode_ver_equip(v_id) end;
  end if;
  return false;
end $$;
grant execute on function public.pasta_anexo_permitida(text, boolean) to authenticated;

drop policy if exists tl_anexos_ler on storage.objects;
drop policy if exists tl_anexos_enviar on storage.objects;
drop policy if exists tl_anexos_apagar on storage.objects;

create policy tl_anexos_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.pasta_anexo_permitida(name, false));

create policy tl_anexos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and public.pasta_anexo_permitida(name, true));

create policy tl_anexos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and public.eh_gestor());
