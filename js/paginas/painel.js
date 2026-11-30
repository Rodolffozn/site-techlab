// Etapa 03 | Painel: resumo e ações prioritárias logo no início.
import { h, link, cabecalho, cartao, tabela, selo, aviso } from '../ui.js';
import { formatarData } from '../regras/utilidades.js';

export async function pagina(ctx) {
  const { api, usuario } = ctx;
  const [r, abertas] = await Promise.all([api.resumo(), api.listarOS({ abertas: true, limite: 8 })]);
  const numero = (valor, texto, href) => h('a', { class: 'cartao numero', href, 'data-link': true }, h('b', {}, String(valor).padStart(2, '0')), h('span', {}, texto));
  const acao = (href, titulo, texto) => h('a', { class: 'acao-rapida', href, 'data-link': true }, h('b', {}, titulo), h('span', {}, texto));
  const escreve = ctx.pode('escrever');

  return h('div', {},
    cabecalho(`Painel técnico | ${usuario.nome}`, 'Bem-vindo ao', 'laboratório'),
    h('p', { class: 'suave' }, 'Resumo do trabalho e tarefas que precisam de atenção.'),
    h('div', { class: 'grade grade-4' },
      numero(r.equipamentos, 'Equipamentos', '/equipamentos'),
      numero(r.os_abertas, 'OS abertas', '/ordens'),
      numero(r.em_diagnostico, 'Em diagnóstico', '/ordens?estado=Em%20diagn%C3%B3stico'),
      numero(r.concluidas, 'Concluídas', '/ordens?estado=Conclu%C3%ADdo')),
    r.estoque_baixo > 0 ? h('div', { class: 'espaco' }) : null,
    r.estoque_baixo > 0 ? aviso('alerta', `${r.estoque_baixo} material(is) abaixo do estoque mínimo. `, link('/estoque', 'Ver estoque')) : null,
    h('div', { class: 'espaco' }),
    h('h2', {}, 'Ações rápidas'),
    h('div', { class: 'grade grade-4' },
      escreve ? acao('/ordens/nova', 'Nova OS', 'Registrar atendimento com checklist de entrada') : null,
      escreve ? acao('/equipamentos/novo', 'Cadastrar PC', 'Ficha técnica, componentes e etiqueta QR') : null,
      acao('/pecas', 'Buscar peça', 'Catálogo com filtros e compatibilidade'),
      acao('/relatorios', 'Relatórios', 'Laudos em PDF e situação da oficina')),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Na bancada'),
      tabela([
        { titulo: 'OS', valor: (o) => link(`/ordens/${o.id}`, o.numero) },
        { titulo: 'Equipamento', valor: (o) => (o.equipamentos ? `${o.equipamentos.fabricante} ${o.equipamentos.modelo}` : '—') },
        { titulo: 'Defeito', valor: (o) => o.defeito_relatado },
        { titulo: 'Prioridade', valor: (o) => o.prioridade },
        { titulo: 'Entrada', valor: (o) => formatarData(o.data_abertura) },
        { titulo: 'Situação', valor: (o) => selo(o.estado) }
      ], abertas, { vazioTexto: 'Nenhuma OS aberta para você no momento.', aoClicar: (o) => ctx.navegar(`/ordens/${o.id}`), legenda: 'Ordens abertas' })));
}
