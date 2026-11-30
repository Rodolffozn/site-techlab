// Blocos usados por mais de uma tela.
import { h, botao, campo, tabela, comBotao, avisar, falha, aviso } from '../ui.js';
import { formatarData, ANEXO_TIPOS, validarArquivo } from '../regras/utilidades.js';

/** Anexos privados com envio validado e download por link temporário. */
export function blocoAnexos(ctx, entidade, entidadeId, anexos, podeEditar, aoMudar) {
  const lista = tabela([
    { titulo: 'Arquivo', valor: (a) => a.nome_original },
    { titulo: 'Descrição', valor: (a) => a.descricao || '—' },
    { titulo: 'Tamanho', valor: (a) => `${Math.ceil(a.tamanho / 1024)} KB` },
    { titulo: 'Enviado em', valor: (a) => formatarData(a.criado_em, true) },
    { titulo: 'Abrir', valor: (a) => botao('Abrir', async (e) => {
      await comBotao(e.currentTarget, async () => {
        try {
          const url = await ctx.api.linkAnexo(a.caminho);
          const w = window.open(url, '_blank', 'noopener');
          if (!w) avisar('O navegador bloqueou a nova aba. Permita pop-ups para este site.', 'alerta');
        } catch (erro) { falha(erro, 'Abrir o anexo'); }
      });
    }, { pequeno: true, rotulo: `Abrir ${a.nome_original}` }) }
  ], anexos, { vazioTexto: 'Nenhum anexo.' });

  if (!podeEditar) return h('div', {}, lista);
  const form = h('form', { novalidate: true },
    h('div', { class: 'linha' },
      campo({ nome: 'arquivo', rotulo: 'Arquivo (JPG, PNG, WEBP ou PDF, até 5 MB)', tipo: 'file', attrs: { accept: ANEXO_TIPOS.join(',') } }),
      campo({ nome: 'descricao', rotulo: 'Descrição', ajuda: 'Evite fotos com dados pessoais na tela.' })),
    botao('Enviar anexo', null, { submit: true }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const arquivo = form.elements.arquivo.files[0];
    const problema = validarArquivo(arquivo);
    if (problema) { avisar(problema, 'erro'); return; }
    await comBotao(form.querySelector('button[type=submit]'), async () => {
      try {
        await ctx.api.enviarAnexo(entidade, entidadeId, arquivo, form.elements.descricao.value.trim());
        avisar('Anexo enviado.');
        aoMudar();
      } catch (erro) { falha(erro, 'O envio do anexo'); }
    });
  });
  return h('div', {}, lista, h('div', { class: 'espaco' }), aviso('info', 'Anexos ficam em área privada. O link de abertura vale por 5 minutos.'), form);
}
