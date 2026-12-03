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
