# TECHLAB IA · Plano de reversão (Etapa 02, passo 07)

## Estado aprovado de referência

| Item | Valor |
|---|---|
| Repositório | github.com/Rodolffozn/site-techlab |
| Branch de produção | `main` |
| Commit aprovado | `165ffa804309c03fa15ba3068d222d3a99305cba` ("Add files via upload", 21/11/2026) |
| Conteúdo | um único `index.html` (142.455 bytes), sem banco de dados |
| Backups | `TECHLAB 3.1\01_backup_original` (index.html + ZIP), pasta `site-techlab` e Google Drive |
| Esquema de banco | nenhum (dados só no navegador de cada pessoa) |

## Se o Preview tiver problema

Nada a reverter: a produção não foi alterada. Corrija na branch
`melhoria/techlab-ia` e envie de novo.

## Se a produção quebrar depois do merge

1. **Mais rápido (1 minuto):** Vercel → **Deployments** → encontre o último
   deploy de **Production** anterior ao merge (Source: "Add files via upload") →
   menu **⋯** → **Promote to Production** (ou **Instant Rollback**).
2. **Corrigir o código:** GitHub → Pull request do merge → **Revert** → crie e
   faça o merge do PR de reversão. A `main` volta ao commit `165ffa8`.
3. **Último recurso:** suba o `index.html` de `01_backup_original` na `main`
   pelo GitHub (Add file → Upload files).

## Banco de dados

- O banco novo **não altera** nada do site antigo (que não tinha banco).
- Antes de qualquer migração futura: Supabase → **Database → Backups** (confira o
  que seu plano oferece) e exporte as tabelas importantes em CSV (Table Editor →
  Export).
- Os scripts `01` a `04` podem ser executados de novo sem apagar dados.
- Para descartar um banco de **teste**: Project Settings → General → **Delete
  project** e recrie pelo roteiro.

## Registro

| Data | Responsável | O que aconteceu | Ação | Resultado |
|---|---|---|---|---|
| | | | | |
