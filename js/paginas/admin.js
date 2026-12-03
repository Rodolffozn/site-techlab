// Etapa 13 | Administração: perfis, convites, auditoria e parametrização.
import { h, botao, campo, cabecalho, cartao, tabela, aviso, abas, lerFormulario, mostrarErros, comBotao, avisar, falha, modal, listaDados } from '../ui.js';
import { formatarData, PAPEIS } from '../regras/utilidades.js';

export async function pagina(ctx) {
  const { api } = ctx;
  const ehAdmin = ctx.pode('administrar');
  const [perfis, auditoria, fluxo] = await Promise.all([api.listarPerfis(), ehAdmin ? api.listarAuditoria(150) : Promise.resolve([]), api.estadosOS()]);
  const recarregar = (aba = 0) => ctx.navegar(`/admin?aba=${aba}`, { substituir: true });
  const nomes = Object.fromEntries(perfis.map((p) => [p.id, p.nome]));

  const usuarios = () => h('div', {},
    tabela([
      { titulo: 'Nome', valor: (p) => p.nome },
      { titulo: 'E-mail', valor: (p) => p.email || '—' },
      { titulo: 'Papel', valor: (p) => PAPEIS[p.papel] },
      { titulo: 'Situação', valor: (p) => (p.ativo ? 'Ativo' : 'Desativado') },
      ...(ehAdmin ? [{ titulo: 'Ação', valor: (p) => botao('Alterar', () => alterar(p), { pequeno: true, rotulo: `Alterar ${p.nome}` }) }] : [])
    ], perfis),
    ehAdmin ? h('div', { class: 'espaco' }) : null,
    ehAdmin ? convite() : aviso('info', 'Somente o administrador altera papéis e convida pessoas.'),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Matriz de permissões'), tabela([
      { titulo: 'Perfil', valor: (l) => l[0] }, { titulo: 'Pode', valor: (l) => l[1] }
    ], [
      ['Administrador', 'Tudo, inclusive papéis, auditoria, estados da OS e exclusões.'],
      ['Professor / gestor', 'Ver e editar todas as OS e equipamentos, atribuir técnicos, aprovar orçamentos, cadastrar materiais e ajustar inventário.'],
      ['Técnico / aluno', 'Criar equipamentos e OS; ver e editar só as OS atribuídas a ele ou criadas por ele; registrar testes, peças e anexos nelas.'],
      ['Consulta', 'Somente leitura.']
    ])));

  async function alterar(p) {
    const form = h('form', {},
      campo({ nome: 'papel', rotulo: 'Papel', tipo: 'select', opcoes: Object.entries(PAPEIS), valor: p.papel }),
      campo({ nome: 'ativo', rotulo: 'Acesso ativo', tipo: 'checkbox', valor: p.ativo }));
    await modal(`Alterar ${p.nome}`, form, { acoes: [{ texto: 'Salvar', tipo: 'primario', aoClicar: async () => {
      const v = lerFormulario(form);
      try { await api.definirPapel(p.id, v.papel, v.ativo); avisar('Perfil atualizado.'); recarregar(0); return true; } catch (erro) { falha(erro, 'A alteração'); return false; }
    } }] });
  }

  function convite() {
    if (api.modo === 'demo') return aviso('info', 'No modo demonstração não há convites: use os perfis fictícios da tela de entrada.');
    if (!ctx.config.convitesAtivos) {
      return cartao(h('h2', {}, 'Convidar pessoas'),
        aviso('info', 'Convite pelo site desligado (falta a variável SUPABASE_SERVICE_ROLE_KEY na Vercel). Convide pelo painel do Supabase: Authentication → Users → Invite user. A pessoa entra como "Consulta" e você ajusta o papel aqui.'));
    }
    const form = h('form', { novalidate: true },
      h('div', { class: 'linha' }, campo({ nome: 'nome', rotulo: 'Nome', obrigatorio: true }), campo({ nome: 'email', rotulo: 'E-mail', tipo: 'email', obrigatorio: true })),
      botao('Enviar convite', null, { submit: true, tipo: 'primario' }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = lerFormulario(form);
      const erros = {};
      if (v.nome.trim().length < 2) erros.nome = 'Informe o nome.';
      if (!/^\S+@\S+\.\S+$/.test(v.email)) erros.email = 'E-mail inválido.';
      if (!mostrarErros(form, erros)) return;
      await comBotao(form.querySelector('button[type=submit]'), async () => {
        try { await api.convidar(v.email.trim(), v.nome.trim()); avisar('Convite enviado. A pessoa entra como "Consulta".'); form.reset(); } catch (erro) { falha(erro, 'O convite'); }
      });
    });
    return cartao(h('h2', {}, 'Convidar pessoas'), form);
  }

  const trilha = () => (ehAdmin ? tabela([
    { titulo: 'Data', valor: (a) => formatarData(a.data, true) },
    { titulo: 'Tabela', valor: (a) => a.tabela },
    { titulo: 'Ação', valor: (a) => ({ INSERT: 'Criação', UPDATE: 'Alteração', DELETE: 'Exclusão' }[a.acao] || a.acao) },
    { titulo: 'Registro', valor: (a) => String(a.registro_id || '').slice(0, 8) },
    { titulo: 'Usuário', valor: (a) => nomes[a.usuario] || (a.usuario ? String(a.usuario).slice(0, 8) : 'Sistema') }
  ], auditoria, { vazioTexto: 'Sem registros de auditoria.' }) : aviso('info', 'A auditoria é visível só para o administrador.'));

  const estados = () => h('div', {},
    aviso('info', 'Os estados e as transições são parâmetros do banco (tabelas os_estados e os_transicoes). O administrador pode alterá-los no Supabase em Table Editor. As regras de aprovação e conclusão continuam valendo.'),
    tabela([
      { titulo: 'Ordem', valor: (e) => String(e.ordem) }, { titulo: 'Estado', valor: (e) => e.nome },
      { titulo: 'Final', valor: (e) => (e.final ? 'Sim' : 'Não') }, { titulo: 'Significado', valor: (e) => e.descricao },
      { titulo: 'Pode ir para', valor: (e) => fluxo.transicoes.filter((t) => t.de === e.nome).map((t) => `${t.para}${t.exige_motivo ? ' (motivo)' : ''}`).join(', ') }
    ], fluxo.estados));

  const privacidade = () => cartao(h('h2', {}, 'Retenção e privacidade (LGPD)'), listaDados([
    ['Finalidade', 'Registrar atendimentos técnicos da oficina-escola e o histórico dos equipamentos.'],
    ['Dados pessoais', 'Nome do solicitante, setor e contato institucional. Nunca senhas, CPF ou dados de navegação.'],
    ['Quem vê', 'Conforme a matriz de permissões; anexos só por link temporário.'],
    ['Prazo de guarda', 'Defina com a instituição (sugestão: OS por 5 anos; anexos com fotos por 1 ano após a entrega).'],
    ['Correção e remoção', 'Pedidos ao administrador; correções ficam na auditoria.'],
    ['IA', 'Recebe só sintoma, defeito, modelo do equipamento e testes. Nada de nome, patrimônio ou série.']
  ]));

  return h('div', {},
    cabecalho('Segurança e contas', 'Administração', ''),
    cartao(abas([
      { titulo: `Usuários (${perfis.length})`, conteudo: usuarios },
      { titulo: 'Auditoria', conteudo: trilha },
      { titulo: 'Estados da OS', conteudo: estados },
      { titulo: 'Privacidade', conteudo: privacidade }
    ], Number(ctx.query.get('aba') || 0))));
}
