// Ajuda: como a oficina funciona e regras de segurança na bancada.
import { h, cabecalho, cartao, selo, aviso, botao, avisar, link } from '../ui.js';
import { ESTADOS } from '../regras/estados-os.js';

const SEGURANCA = [
  'Antes de abrir qualquer equipamento: desligar, tirar da tomada, esperar alguns minutos e descarregar a estática.',
  'Segurar pentes de memória pelas bordas, sem tocar nos contatos dourados.',
  'Notebook com bateria interna: desconectar o cabo da bateria na placa antes de mexer em memória ou disco.',
  'Consultar o manual do modelo antes de abrir: alguns notebooks têm memória soldada.',
  'Nunca abrir a fonte de alimentação: ela guarda carga perigosa mesmo desligada.',
  'Testes elétricos, baterias estufadas e reparos de risco só com supervisão do professor.',
  'Não usar aspirador comum dentro do gabinete.',
  'Disco com suspeita de falha: backup primeiro.',
  'Só desativar programas ou mudar configurações com autorização do cliente.'
];

export async function pagina(ctx) {
  const passos = [
    ['01', 'Receber', 'Cadastre ou localize o equipamento (busca ou QR) e abra a OS com o checklist de entrada.'],
    ['02', 'Diagnosticar', 'Registre hipóteses, testes e resultados. Use o assistente para organizar ideias; você decide.'],
    ['03', 'Orçar e autorizar', 'Proposta, autorização e execução são separadas. Sem autorização, sem reparo cobrado.'],
    ['04', 'Reparar e testar', 'Vincule as peças usadas (saem do estoque) e faça a validação final.'],
    ['05', 'Concluir e entregar', 'Gere o relatório em PDF a partir dos registros e registre a entrega.']
  ];
  return h('div', {},
    cabecalho('Ajuda', 'Como a oficina', 'funciona'),
    h('div', { class: 'grade grade-3' }, passos.map(([n, t, d]) => cartao(h('p', { class: 'sobretitulo' }, n), h('h2', {}, t), h('p', {}, d)))),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Situações da OS'), h('ul', { class: 'historico' }, ESTADOS.map((e) => h('li', {}, selo(e.nome), ' ', e.descricao)))),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Segurança na bancada'), h('ol', {}, SEGURANCA.map((s) => h('li', {}, s))),
      aviso('alerta', 'Hipótese não é prova. Só vale como prova o que está em "Testes executados".')),
    h('div', { class: 'espaco' }),
    cartao(h('h2', {}, 'Instalar no celular'), h('p', {}, 'No Chrome do Android, abra o menu e toque em "Instalar app" ou "Adicionar à tela inicial". No iPhone (Safari), toque em Compartilhar → "Adicionar à Tela de Início". Os dados continuam exigindo login e internet.')),
    ctx.api && ctx.api.modo === 'demo' && ctx.usuario ? h('div', {}, h('div', { class: 'espaco' }), cartao(h('h2', {}, 'Modo demonstração'),
      h('p', {}, 'Apaga tudo o que foi feito neste navegador e volta aos dados fictícios iniciais.'),
      botao('Voltar aos dados de exemplo', async () => {
        if (!window.confirm('Apagar todas as alterações feitas neste navegador?')) return;
        await ctx.api.reiniciar(); avisar('Dados de exemplo restaurados.'); ctx.navegar('/');
      }, { tipo: 'perigo' }))) : null,
    ctx.usuario ? null : h('p', {}, link('/entrar', 'Entrar no sistema')));
}
