// Etapa 12 | Laudo técnico pronto para "Imprimir > Salvar como PDF".
// A folha de impressão esconde menu, rodapé e botões: só o relatório sai no PDF.
import { h, link, botao, avisar, aviso } from '../ui.js';
import { montarRelatorio, relatorioEmTexto } from '../regras/relatorio.js';

export async function pagina(ctx) {
  const d = await ctx.api.obterOS(ctx.params.id);
  const materiais = Object.fromEntries(d.movimentos.filter((m) => m.materiais).map((m) => [m.material_id, m.materiais]));
  const r = montarRelatorio({ ...d, materiais, emitidoPor: ctx.usuario.nome });

  const secao = (s) => h('section', {},
    h('h2', {}, s.titulo),
    s.itens ? h('table', {}, h('tbody', {}, s.itens.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v))))) : null,
    s.tabela ? (s.tabela.linhas.length
      ? h('table', {}, h('thead', {}, h('tr', {}, s.tabela.colunas.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, s.tabela.linhas.map((l) => h('tr', {}, l.map((c) => h('td', {}, c))))))
      : h('p', {}, s.vazio)) : null,
    s.nota ? h('p', { class: 'pequeno' }, h('span', { class: 'ia-marca' }, 'Apoio de IA'), ` ${s.nota}`) : null,
    s.assinaturas ? h('div', { class: 'assinaturas' }, s.assinaturas.map((a) => h('div', {}, a))) : null);

  return h('div', {},
    h('div', { class: 'acoes nao-imprimir' },
      botao('Imprimir / salvar PDF', () => window.print(), { tipo: 'primario' }),
      botao('Copiar como texto', async () => {
        try { await navigator.clipboard.writeText(relatorioEmTexto(r)); avisar('Relatório copiado.'); } catch { avisar('O navegador não permitiu copiar. Selecione o texto manualmente.', 'erro'); }
      }),
      link(`/ordens/${d.os.id}`, 'Voltar à OS', { class: 'botao' })),
    h('div', { class: 'espaco nao-imprimir' }),
    !['Concluído', 'Entregue'].includes(d.os.estado) ? h('div', { class: 'nao-imprimir' }, aviso('alerta', `A OS está "${d.os.estado}": este relatório é parcial.`)) : null,
    h('article', { class: 'relatorio' },
      h('header', {},
        h('div', {}, h('p', { class: 'sobretitulo' }, 'TECHLAB IA · Oficina de montagem e manutenção'), h('h1', {}, r.titulo)),
        h('div', { class: 'pequeno' }, h('div', {}, `Versão: ${r.versao}`), h('div', {}, `Emitido em ${new Date(r.emitido_em).toLocaleString('pt-BR')}`), h('div', {}, `Por: ${r.emitido_por}`))),
      r.secoes.map(secao),
      h('p', { class: 'pequeno suave' }, 'Relatório gerado a partir dos registros da OS. Campos "Não registrado" não foram preenchidos no sistema. Sugestões de IA são apoio e não constituem laudo.')));
}
