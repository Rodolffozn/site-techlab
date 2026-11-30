// Etapa 13 | Entrada no sistema (Supabase Auth) ou escolha de usuário fictício (demonstração).
import { h, campo, botao, aviso, cartao, cabecalho, lerFormulario, mostrarErros, comBotao, avisar } from '../ui.js';
import { PAPEIS } from '../regras/utilidades.js';

function destino(ctx) {
  const v = ctx.query.get('voltar') || '/';
  return v.startsWith('/') && !v.startsWith('//') ? v : '/';
}

export async function pagina(ctx) {
  const { api } = ctx;
  const erroLink = sessionStorage.getItem('techlab-erro-link');
  sessionStorage.removeItem('techlab-erro-link');

  if (api.modo === 'demo') {
    const lista = api.usuariosDemo();
    return h('div', {},
      cabecalho('Modo demonstração', 'Escolha um', 'perfil'),
      aviso('info', 'O Supabase ainda não foi ligado a este site, então ele roda com dados fictícios guardados só neste navegador. Escolha um perfil para testar as permissões.'),
      h('div', { class: 'grade grade-3' }, lista.map((u) => cartao(
        h('h2', {}, u.nome), h('p', { class: 'suave' }, PAPEIS[u.papel]),
        botao(`Entrar como ${u.nome}`, async (e) => {
          await comBotao(e.currentTarget, async () => {
            ctx.aoEntrar(await api.entrar(u.id));
            ctx.navegar(destino(ctx));
          });
        }, { tipo: 'primario' })))));
  }

  // Definir senha após convite ou recuperação
  if (ctx.query.get('definir_senha')) {
    const form = h('form', { novalidate: true },
      campo({ nome: 'senha', rotulo: 'Nova senha', tipo: 'password', obrigatorio: true, ajuda: 'Mínimo de 8 caracteres.', attrs: { autocomplete: 'new-password' } }),
      campo({ nome: 'confirmar', rotulo: 'Repita a senha', tipo: 'password', obrigatorio: true, attrs: { autocomplete: 'new-password' } }),
      botao('Salvar senha', null, { tipo: 'primario', submit: true }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = lerFormulario(form);
      const erros = {};
      if (d.senha.length < 8) erros.senha = 'Use pelo menos 8 caracteres.';
      if (d.senha !== d.confirmar) erros.confirmar = 'As senhas não são iguais.';
      if (!mostrarErros(form, erros)) return;
      await comBotao(form.querySelector('button[type=submit]'), async () => {
        try {
          await api.definirSenha(d.senha);
          ctx.aoEntrar(await api.usuarioAtual(true));
          avisar('Senha salva.');
          ctx.navegar('/');
        } catch (erro) {
          mostrarErros(form, { senha: erro.message });
        }
      });
    });
    return h('div', {}, cabecalho('Acesso', 'Definir', 'senha'), cartao(form));
  }

  const msg = h('div', { 'aria-live': 'polite' }, erroLink ? aviso('erro', erroLink) : null);
  const form = h('form', { novalidate: true },
    campo({ nome: 'email', rotulo: 'E-mail', tipo: 'email', obrigatorio: true, attrs: { autocomplete: 'username' } }),
    campo({ nome: 'senha', rotulo: 'Senha', tipo: 'password', obrigatorio: true, attrs: { autocomplete: 'current-password' } }),
    h('div', { class: 'acoes' },
      botao('Entrar', null, { tipo: 'primario', submit: true }),
      botao('Esqueci a senha', async (e) => {
        const email = form.elements.email.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) { mostrarErros(form, { email: 'Digite seu e-mail para receber o link.' }); return; }
        await comBotao(e.currentTarget, async () => {
          try {
            await api.recuperarSenha(email);
            msg.replaceChildren(aviso('ok', 'Se o e-mail estiver cadastrado, chegará um link para criar nova senha.'));
          } catch (erro) { msg.replaceChildren(aviso('erro', erro.message)); }
        });
      })));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = lerFormulario(form);
    const erros = {};
    if (!/^\S+@\S+\.\S+$/.test(d.email)) erros.email = 'Digite um e-mail válido.';
    if (!d.senha) erros.senha = 'Digite a senha.';
    if (!mostrarErros(form, erros)) return;
    await comBotao(form.querySelector('button[type=submit]'), async () => {
      try {
        const u = await api.entrar(d.email.trim(), d.senha);
        if (!u) throw new Error('Não foi possível carregar seu perfil.');
        ctx.aoEntrar(u);
        ctx.navegar(destino(ctx));
      } catch (erro) {
        msg.replaceChildren(aviso('erro', erro.message));
        form.elements.senha.value = '';
        form.elements.senha.focus();
      }
    });
  });
  return h('div', {},
    cabecalho('Acesso restrito', 'Entrar no', 'TECHLAB'),
    h('div', { class: 'grade grade-2' },
      cartao(msg, form),
      cartao(h('h2', {}, 'Ainda não tem acesso?'),
        h('p', {}, 'As contas são criadas por convite do administrador ou do professor. Peça o convite informando seu e-mail.'),
        h('p', { class: 'suave pequeno' }, 'Use apenas contas autorizadas. Nunca compartilhe sua senha.'))));
}
