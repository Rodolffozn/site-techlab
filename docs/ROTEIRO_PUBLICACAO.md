# TECHLAB IA 3.1 · Roteiro de publicação

Siga na ordem. Cada parte termina com **"Como saber que deu certo"**. Se algo
falhar, pare e não avance (regra do guia).

**Sua pasta mãe:** `TECHLAB 3.1`

```
TECHLAB 3.1
├── 00_documentacao        guia, auditoria, backup, este roteiro e evidências de teste
├── 01_backup_original     cópia intocável do site antigo (index.html + ZIP)
├── techlab-ia             O CÓDIGO NOVO (é só esta pasta que vai para o GitHub/Vercel)
└── ENVIAR_PARA_GITHUB.bat envia o código para uma branch de testes
```

> Regra de ouro: a versão que está no ar (branch `main`) **não é tocada** até o
> passo 7. Tudo antes disso acontece numa cópia de testes (Preview).

---

## Passo 1 · Criar o banco no Supabase (10 min)

1. Entre em **supabase.com** → **New project**. Nome: `techlab-teste`.
   Região: **South America (São Paulo)**. Crie uma senha forte para o banco e
   guarde-a no seu gerenciador de senhas (você quase nunca vai usá-la).
2. Espere o projeto ficar pronto (1 a 2 minutos).
3. Menu lateral → **SQL Editor** → **New query**.
4. No computador, abra `techlab-ia\supabase\TECHLAB_banco_completo.sql` com o
   Bloco de Notas → **Ctrl+A**, **Ctrl+C** → cole no editor → **Run**.
5. Nova query: cole `techlab-ia\supabase\05_dados_ficticios.sql` → **Run**
   (dados de exemplo; só no banco de teste).
6. Nova query: cole `techlab-ia\supabase\testes\teste_permissoes.sql` → **Run**.

**Como saber que deu certo:** o passo 4 termina com "Success". O passo 6 mostra
uma mensagem **vermelha de propósito** dizendo
`TESTE CONCLUÍDO (nada foi gravado): 46 de 46 OK. Nenhuma falha.`
Se aparecer "FALHAS: ...", tire um print e não avance.

## Passo 2 · Configurar o login no Supabase (3 min)

1. **Authentication → Sign In / Providers → Email**: deixe ativo.
2. Ainda em Authentication, procure **"Allow new users to sign up"** e
   **desligue** (as contas serão criadas por convite).
3. **Authentication → URL Configuration**:
   - Site URL: `https://site-techlab-rv.vercel.app`
   - Redirect URLs: adicione `https://*.vercel.app/**`
4. **Authentication → Users → Add user → Create new user**: seu e-mail e uma
   senha; marque **Auto Confirm User**.

**Como saber que deu certo:** o usuário aparece na lista. Por ser o **primeiro**,
ele vira **Administrador** automaticamente.

## Passo 3 · Pegar o endereço e a chave pública (2 min)

| Valor | Onde achar |
|---|---|
| `SUPABASE_URL` | botão **Connect** no topo do projeto, ou ⚙ **Project Settings → Data API**. Alternativa infalível: o código depois de `/project/` na barra do navegador vira `https://CODIGO.supabase.co` |
| `SUPABASE_ANON_KEY` | **Connect** ou ⚙ **Project Settings → API Keys** → chave `anon` `public` (começa com `eyJ`) ou `publishable` (começa com `sb_publishable_`) |

⚠️ **Nunca** use a chave `service_role` / `secret` neste passo.

## Passo 4 · Variáveis na Vercel, só para o Preview (3 min)

1. **vercel.com** → projeto **site-techlab** → **Settings → Environment Variables**.
2. Adicione `SUPABASE_URL` com o valor do passo 3. Em *Environments*, marque
   **somente Preview** (desmarque Production e Development). **Save**.
3. Repita para `SUPABASE_ANON_KEY`.

**Como saber que deu certo:** as duas variáveis aparecem com a etiqueta *Preview*.
A produção continua sem elas e, portanto, intacta.

## Passo 5 · Enviar o código para a branch de testes (5 min)

1. Na pasta `TECHLAB 3.1`, dê dois cliques em **ENVIAR_PARA_GITHUB.bat**.
2. Leia a explicação e confirme. Se o Git pedir login, entre na sua conta do GitHub
   na janela que abrir.
3. Ao final aparece `PRONTO`. No GitHub, o seletor de branches mostra
   `melhoria/techlab-ia`.
4. Na Vercel → **Deployments**: surge um deploy **Preview** da branch
   `melhoria/techlab-ia`. Espere ficar **Ready** e clique em **Visit**.

**Como saber que deu certo:** o Preview abre a tela **Entrar no TECHLAB** (sem a
faixa amarela de "modo demonstração"). Entre com o usuário do passo 2.

## Passo 6 · Testar o Preview (Etapa 15)

Use só dados fictícios. Marque no `checklist_final.pdf`:

1. Painel abre e mostra os números.
2. Cadastre um equipamento, adicione componente, veja a etiqueta QR.
3. Abra uma OS → Triagem → Em diagnóstico → registre um teste → orçamento
   pendente (o reparo deve ser bloqueado) → aprove → Em reparo → aplique uma peça
   → Em teste → validação final → Concluído → Relatório PDF.
4. Envie um anexo (foto pequena) e abra-o.
5. Em **Administração**, convide ou crie (no Supabase) um aluno; dê papel
   **Técnico**; entre como ele em outra janela anônima e confirme que ele **não**
   vê OS que não são dele.
6. No celular, abra o Preview, teste o menu e use **Adicionar à tela inicial**.
7. Chrome do computador → F12 → **Lighthouse** → *Analyze page load*. Salve o
   relatório em `00_documentacao\etapa14_desempenho`.

## Passo 7 · Publicar em produção (só com tudo aprovado)

1. Vercel → Settings → Environment Variables: edite as duas variáveis e marque
   também **Production** (ou crie um projeto Supabase separado para produção,
   repita os passos 1 e 2 **sem** o arquivo 05, e use os valores dele).
2. GitHub → **Pull requests → New** → base `main` ← compare `melhoria/techlab-ia`
   → **Create** → **Merge**.
3. A Vercel publica sozinha. Abra o site e repita o teste rápido do passo 6.

**Se algo der errado:** veja `plano_de_reversao.pdf` (volta em 1 minuto).

## Opcionais

- **IA de diagnóstico:** crie uma chave em console.anthropic.com, defina limite
  de gasto e cadastre `ANTHROPIC_API_KEY` na Vercel (Preview primeiro). Sem ela,
  o site usa os roteiros locais da oficina.
- **Convites pelo site:** cadastre `SUPABASE_SERVICE_ROLE_KEY` (Supabase → API
  Keys → *service_role*/*secret*) **somente** na Vercel. Sem ela, convide pelo
  Supabase em Authentication → Users → Invite user.
- **Inventário do Windows:** em um PC do laboratório, botão direito em
  `ferramentas\inventario-windows.ps1` → *Executar com o PowerShell*.
