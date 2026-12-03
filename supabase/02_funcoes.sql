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
