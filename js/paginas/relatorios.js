// Etapa 12 | Central de relatórios: laudos por OS e situação da oficina.
import { h, link, cabecalho, cartao, tabela, selo, listaDados } from '../ui.js';
import { formatarData } from '../regras/utilidades.js';
import { ESTADOS } from '../regras/estados-os.js';

export async function pagina(ctx) {
  const { api } = ctx;
  const ordens = await api.listarOS({ limite: 300 });
  const contagem = ESTADOS.map((e) => [e.nome, String(ordens.filter((o) => o.estado === e.nome).length)]);
  const prontas = ordens.filter((o) => ['Concluído', 'Entregue'].includes(o.estado));
  return h('div', {},
    cabecalho('Documentação do serviço', 'Relatórios', 'técnicos'),
    h('div', { class: 'grade grade-2' },
      cartao(h('h2', {}, 'OS por situação'), listaDados(contagem), h('p', { class: 'suave pequeno' }, `Base: últimas ${ordens.length} OS que você pode ver.`)),
      cartao(h('h2', {}, 'Como gerar o PDF'), h('ol', {},
        h('li', {}, 'Abra o relatório da OS.'), h('li', {}, 'Clique em "Imprimir / salvar PDF".'),
        h('li', {}, 'No destino, escolha "Salvar como PDF".'), h('li', {}, 'Confira as páginas antes de enviar.')))),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Laudos de OS concluídas ou entregues'),
      tabela([
        { titulo: 'OS', valor: (o) => o.numero },
        { titulo: 'Equipamento', valor: (o) => (o.equipamentos ? `${o.equipamentos.fabricante} ${o.equipamentos.modelo}` : '—') },
        { titulo: 'Solicitante', valor: (o) => o.solicitante },
        { titulo: 'Abertura', valor: (o) => formatarData(o.data_abertura) },
        { titulo: 'Situação', valor: (o) => selo(o.estado) },
        { titulo: 'Relatório', valor: (o) => link(`/ordens/${o.id}/relatorio`, 'Abrir relatório') }
      ], prontas, { vazioTexto: 'Nenhuma OS concluída ainda. Relatórios parciais podem ser abertos dentro de cada OS.' })));
}
