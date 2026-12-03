-- =====================================================================
-- TECHLAB IA | teste_permissoes.sql  (Etapas 06, 11, 13 e 15)
-- Rode no SQL Editor do Supabase de TESTE depois dos arquivos 01 a 04.
-- Tudo acontece dentro de uma transação desfeita no final (ROLLBACK):
-- nenhum dado fica gravado. Resultado esperado: só linhas "OK".
-- =====================================================================
begin;

create temp table resultado (n serial, teste text, situacao text) on commit drop;
grant all on resultado to authenticated;
grant usage on sequence resultado_n_seq to authenticated;

-- usuários fictícios (o primeiro já pode existir; usamos e-mails de teste)
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','admin.teste@exemplo.invalid','{"nome":"Admin Teste"}'),
 ('00000000-0000-0000-0000-0000000000b1','prof.teste@exemplo.invalid','{"nome":"Professor Teste"}'),
 ('00000000-0000-0000-0000-0000000000c1','aluno1.teste@exemplo.invalid','{"nome":"Aluno Um"}'),
 ('00000000-0000-0000-0000-0000000000c2','aluno2.teste@exemplo.invalid','{"nome":"Aluno Dois"}'),
 ('00000000-0000-0000-0000-0000000000d1','consulta.teste@exemplo.invalid','{"nome":"Consulta"}');
update public.perfis set papel = case id
  when '00000000-0000-0000-0000-0000000000a1' then 'admin'
  when '00000000-0000-0000-0000-0000000000b1' then 'professor'
  when '00000000-0000-0000-0000-0000000000c1' then 'tecnico'
  when '00000000-0000-0000-0000-0000000000c2' then 'tecnico'
  else 'consulta' end
where id::text like '00000000-0000-0000-0000-0000000000%';

-- função de apoio: executa um comando como um usuário e diz se deu erro
create or replace function pg_temp.como(p_uid text, p_sql text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claim.sub', p_uid, true);
  perform set_config('role', case when p_uid = '' then 'anon' else 'authenticated' end, true);
  begin
    execute p_sql into r;
    perform set_config('role', 'postgres', true);
    return coalesce(r, 'sem resultado');
  exception when others then
    perform set_config('role', 'postgres', true);
    return 'ERRO: ' || sqlerrm;
  end;
end $$;

create or replace function pg_temp.conferir(p_teste text, p_ok boolean) returns void language sql as $$
  insert into resultado (teste, situacao) values (p_teste, case when p_ok then 'OK' else 'FALHOU' end)
$$;

do $$
declare
  a text := '00000000-0000-0000-0000-0000000000a1';
  p text := '00000000-0000-0000-0000-0000000000b1';
  t1 text := '00000000-0000-0000-0000-0000000000c1';
  t2 text := '00000000-0000-0000-0000-0000000000c2';
  c text := '00000000-0000-0000-0000-0000000000d1';
  eq text; os text; mat text; r text;
begin
  -- aluno 1 cadastra equipamento e OS (precisa conseguir ler o que acabou de criar)
  eq := pg_temp.como(t1, $q$ insert into public.equipamentos (categoria, fabricante, modelo) values ('Desktop','Teste','Modelo A1') returning id::text $q$);
  perform pg_temp.conferir('01 Aluno cria equipamento e recebe o ID de volta', eq not like 'ERRO%');
  os := pg_temp.como(t1, format($q$ insert into public.ordens_servico (equipamento_id, solicitante, defeito_relatado, tecnico_id)
        values (%L, 'Cliente Teste', 'Não liga depois de queda de energia', %L) returning id::text $q$, eq, t1));
  perform pg_temp.conferir('02 Aluno cria OS e recebe o ID de volta', os not like 'ERRO%');

  -- acesso cruzado (Etapa 13, passo 08)
  r := pg_temp.como(t2, format('select count(*)::text from public.ordens_servico where id = %L', os));
  perform pg_temp.conferir('03 Aluno 2 NÃO vê a OS do aluno 1 (busca por ID)', r = '0');
  r := pg_temp.como(t2, format('select count(*)::text from public.equipamentos where id = %L', eq));
  perform pg_temp.conferir('04 Aluno 2 NÃO vê o equipamento do aluno 1', r = '0');
  r := pg_temp.como(t2, format($q$ with u as (update public.ordens_servico set prioridade = 'Alta' where id = %L returning 1) select count(*)::text from u $q$, os));
  perform pg_temp.conferir('05 Aluno 2 NÃO altera a OS do aluno 1', r = '0');
  r := pg_temp.como(t2, format($q$ select (public.mudar_estado_os(%L, 'Triagem')).estado $q$, os));
  perform pg_temp.conferir('06 Aluno 2 NÃO muda o estado da OS do aluno 1', r like 'ERRO%');
  r := pg_temp.como('', 'select count(*)::text from public.ordens_servico');
  perform pg_temp.conferir('07 Visitante sem login não lê nada', r like 'ERRO%' or r = '0');
  r := pg_temp.como(c, format('select count(*)::text from public.ordens_servico where id = %L', os));
  perform pg_temp.conferir('08 Perfil consulta lê a OS', r = '1');
  r := pg_temp.como(c, $q$ insert into public.equipamentos (categoria, fabricante, modelo) values ('Desktop','X','Y') returning id::text $q$);
  perform pg_temp.conferir('09 Perfil consulta NÃO cadastra', r like 'ERRO%');

  -- fluxo da OS (Etapa 06)
  r := pg_temp.como(t1, format($q$ with u as (update public.ordens_servico set estado = 'Concluído' where id = %L returning 1) select count(*)::text from u $q$, os));
  perform pg_temp.conferir('10 Estado NÃO muda por edição direta', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Em reparo')).estado $q$, os));
  perform pg_temp.conferir('11 Transição não permitida é bloqueada (Recebido -> Em reparo)', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Cancelado', 'curto')).estado $q$, os));
  perform pg_temp.conferir('12 Cancelar sem motivo suficiente é bloqueado', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Triagem')).estado || (public.mudar_estado_os(%L, 'Em diagnóstico')).estado $q$, os, os));
  perform pg_temp.conferir('13 Recebido -> Triagem -> Em diagnóstico', r = 'TriagemEm diagnóstico');
  r := pg_temp.como(t1, format($q$ select (public.registrar_orcamento(%L, 'Pendente', 'Troca da fonte', 180)).orcamento_status $q$, os));
  perform pg_temp.conferir('14 Aluno registra orçamento pendente', r = 'Pendente');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Em reparo')).estado $q$, os));
  perform pg_temp.conferir('15 Reparo bloqueado sem autorização', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.registrar_orcamento(%L, 'Aprovado', null, null, 'Cliente Teste')).orcamento_status $q$, os));
  perform pg_temp.conferir('16 Aluno NÃO aprova orçamento', r like 'ERRO%');
  r := pg_temp.como(p, format($q$ select (public.registrar_orcamento(%L, 'Aprovado', null, null, 'Cliente Teste por telefone')).orcamento_status $q$, os));
  perform pg_temp.conferir('17 Professor registra aprovação', r = 'Aprovado');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Em reparo')).estado || (public.mudar_estado_os(%L, 'Em teste')).estado $q$, os, os));
  perform pg_temp.conferir('18 Em reparo -> Em teste após aprovação', r = 'Em reparoEm teste');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Concluído')).estado $q$, os));
  perform pg_temp.conferir('19 Concluir SEM testes e validação é bloqueado', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ insert into public.testes_diagnostico (os_id, hipotese, teste, resultado) values (%L, 'Fonte queimada', 'Fonte testada com testador', 'Sem tensão no 12 V') returning 'ok' $q$, os));
  perform pg_temp.conferir('20 Aluno registra teste de diagnóstico', r = 'ok');
  r := pg_temp.como(t2, format($q$ insert into public.testes_diagnostico (os_id, hipotese, teste, resultado) values (%L, 'x', 'x', 'x') returning 'ok' $q$, os));
  perform pg_temp.conferir('21 Aluno 2 NÃO registra teste na OS do aluno 1', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ with u as (update public.ordens_servico set validacao_final = '{"testes_realizados":"Liga e roda 30 min","resultado":"Funcionando"}' where id = %L returning 1) select count(*)::text from u $q$, os));
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Concluído')).estado $q$, os));
  perform pg_temp.conferir('22 Concluir com teste, validação e técnico', r = 'Concluído');
  r := pg_temp.como(t1, format($q$ with u as (update public.etapas_os set motivo = 'apagado' where os_id = %L returning 1) select count(*)::text from u $q$, os));
  perform pg_temp.conferir('23 Histórico não pode ser alterado', r like 'ERRO%' or r = '0');
  r := pg_temp.como(t1, format($q$ select count(*)::text from public.etapas_os where os_id = %L $q$, os));
  perform pg_temp.conferir('24 Histórico tem todas as mudanças (abertura + 5 estados + 2 orçamentos)', r = '8');
  r := pg_temp.como(t1, format($q$ select (public.mudar_estado_os(%L, 'Em diagnóstico', 'Cliente voltou com o mesmo defeito')).estado $q$, os));
  perform pg_temp.conferir('25 Reabertura com motivo funciona e fica no histórico', r = 'Em diagnóstico');

  -- estoque (Etapa 11)
  mat := pg_temp.como(p, $q$ insert into public.materiais (descricao, categoria, quantidade) values ('Fonte 500 W teste', 'Fonte', 99) returning id::text $q$);
  r := pg_temp.como(p, format('select quantidade::int::text from public.materiais where id = %L', mat));
  perform pg_temp.conferir('26 Material nasce com saldo 0 (ignora quantidade digitada)', r = '0');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'entrada', 2, 'chave-entrada-0001', null, null, 'NF 123')).saldo_apos::int::text $q$, mat));
  perform pg_temp.conferir('27 Entrada de 2 unidades', r = '2');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'saida', 1, 'chave-saida-00001')).saldo_apos::text $q$, mat));
  perform pg_temp.conferir('28 Saída sem OS é bloqueada', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'saida', 1, 'chave-saida-00002', %L)).saldo_apos::int::text $q$, mat, os));
  perform pg_temp.conferir('29 Saída vinculada à OS', r = '1');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'saida', 1, 'chave-saida-00002', %L)).saldo_apos::int::text $q$, mat, os));
  perform pg_temp.conferir('30 Repetir a mesma requisição NÃO duplica a saída', r = '1');
  r := pg_temp.como(t1, format($q$ select count(*)::text from public.movimentos_estoque where material_id = %L and tipo = 'saida' $q$, mat));
  perform pg_temp.conferir('31 Existe exatamente 1 saída', r = '1');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'saida', 5, 'chave-saida-00003', %L)).saldo_apos::text $q$, mat, os));
  perform pg_temp.conferir('32 Saldo negativo é bloqueado', r like 'ERRO%');
  r := pg_temp.como(p, format($q$ with u as (update public.materiais set quantidade = 50 where id = %L returning 1) select count(*)::text from u $q$, mat));
  perform pg_temp.conferir('33 Saldo não muda por edição direta', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'ajuste', -1, 'chave-ajuste-0001', null, 'Diferença no inventário')).saldo_apos::text $q$, mat));
  perform pg_temp.conferir('34 Aluno NÃO faz ajuste de inventário', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'devolucao', 2, 'chave-dev-00001', %L, 'Peça não usada')).saldo_apos::text $q$, mat, os));
  perform pg_temp.conferir('35 Devolução maior que o consumido é bloqueada', r like 'ERRO%');
  r := pg_temp.como(t1, format($q$ select (public.registrar_movimento(%L, 'devolucao', 1, 'chave-dev-00002', %L, 'Peça não usada')).saldo_apos::int::text $q$, mat, os));
  perform pg_temp.conferir('36 Devolução válida volta ao saldo', r = '2');

  -- anexos privados (Etapa 13, passo 05): testa a regra usada pelas políticas do Storage
  r := pg_temp.como(t1, format($q$ select public.pasta_anexo_permitida('os/%s/foto1.jpg', true)::text $q$, os));
  perform pg_temp.conferir('37 Aluno pode enviar anexo na pasta da própria OS', r = 'true');
  r := pg_temp.como(t2, format($q$ select public.pasta_anexo_permitida('os/%s/intruso.jpg', true)::text $q$, os));
  perform pg_temp.conferir('38 Aluno 2 NÃO envia anexo na OS do aluno 1', r = 'false');
  r := pg_temp.como(t2, format($q$ select public.pasta_anexo_permitida('os/%s/foto1.jpg', false)::text $q$, os));
  perform pg_temp.conferir('39 Aluno 2 NÃO lê anexos da OS do aluno 1', r = 'false');
  r := pg_temp.como(t1, $q$ select public.pasta_anexo_permitida('qualquer/coisa.jpg', true)::text $q$);
  perform pg_temp.conferir('40 Caminho fora do padrão é recusado', r = 'false');
  perform pg_temp.conferir('40b Bucket "anexos" é privado', exists (select 1 from storage.buckets where id = 'anexos' and not public));

  -- auditoria e administração
  r := pg_temp.como(t1, 'select count(*)::text from public.auditoria');
  perform pg_temp.conferir('41 Aluno NÃO lê a auditoria', r = '0');
  r := pg_temp.como(a, format('select (count(*) > 0)::text from public.auditoria where registro_id = %L', os));
  perform pg_temp.conferir('42 Admin vê a trilha de auditoria da OS', r = 'true');
  r := pg_temp.como(t1, format($q$ select (public.definir_papel(%L, 'admin')).papel $q$, t1));
  perform pg_temp.conferir('43 Aluno NÃO se promove a admin', r like 'ERRO%');
  r := pg_temp.como(a, format($q$ select (public.definir_papel(%L, 'consulta')).papel $q$, a));
  perform pg_temp.conferir('44 Último admin não pode ser rebaixado', r like 'ERRO%');
  r := pg_temp.como(a, format($q$ select (public.definir_papel(%L, 'tecnico', false)).ativo::text $q$, t1));
  r := pg_temp.como(t1, 'select count(*)::text from public.ordens_servico');
  perform pg_temp.conferir('45 Usuário desativado não vê mais nada', r = '0');
end $$;

-- Mostra o resultado como mensagem e DESFAZ tudo (nada fica gravado).
-- No Supabase a mensagem aparece em vermelho: isso é proposital.
do $$
declare v_ok int; v_total int; v_falhas text;
begin
  select count(*) filter (where situacao = 'OK'), count(*),
         string_agg(case when situacao <> 'OK' then teste end, ' | ' order by n)
    into v_ok, v_total, v_falhas from resultado;
  raise exception 'TESTE CONCLUÍDO (nada foi gravado): % de % OK.%', v_ok, v_total,
    case when v_falhas is null then ' Nenhuma falha.' else ' FALHAS: ' || v_falhas end;
end $$;
