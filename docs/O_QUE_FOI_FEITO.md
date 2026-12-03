# TECHLAB IA 3.1 · O que foi feito em cada etapa do guia

| Etapa | Entrega | Onde está |
|---|---|---|
| 01 Diagnóstico | Inventário de telas, 14 fluxos testados, tecnologia identificada (HTML único, dados no navegador) | `00_documentacao/etapa01_auditoria` |
| 02 Proteção | Backup conferido, commit de referência, branch de testes, plano de reversão | `01_backup_original`, `ENVIAR_PARA_GITHUB.bat`, `plano_de_reversao.pdf` |
| 03 Interface | Painel com 4 números e 4 ações rápidas; menu Painel/Equipamentos/OS/Peças/Estoque/Relatórios/Administração; componentes reutilizáveis; mensagens de erro e sucesso; menu recolhível no celular; identidade visual original preservada | `js/ui.js`, `css/estilo.css`, `js/paginas/painel.js` |
| 04 Dados | 15 tabelas com UUID, rastreabilidade (quem/quando), migrações reexecutáveis | `supabase/01_esquema.sql` |
| 05 Equipamentos | Ficha padronizada, componentes, anexos privados, QR por ID, histórico, busca, editar e arquivar | `js/paginas/equipamentos.js` |
| 06 OS | 9 estados parametrizáveis, motivo para cancelar/reabrir, checklist de recebimento, testes ligados à OS, orçamento separado da execução, peças, validação final, histórico imutável | `js/paginas/ordem.js`, `supabase/02_funcoes.sql` |
| 07 Catálogo | Formato normalizado, cadastro local, adaptador de API no servidor (demonstração fictícia), filtros, vínculo a equipamento | `js/regras/catalogo.js`, `api/catalogo.js` |
| 08 Compatibilidade | 7 verificações com 3 estados e explicação dos dados comparados | `js/regras/compatibilidade.js` |
| 09 IA | Coleta guiada, resposta estruturada validada, dados mínimos, aceite/rejeição do técnico, roteiro local sem IA | `api/diagnostico.js`, `js/regras/diagnostico.js` |
| 10 Inventário | Fase 1 (manual) e fase 2 (script PowerShell + importação com revisão de diferenças) | `ferramentas/inventario-windows.ps1` |
| 11 Estoque | Materiais, entrada/saída/devolução/ajuste, saída exige OS, saldo nunca negativo, sem duplicidade, alerta de mínimo, inventário físico | `js/paginas/estoque.js`, função `registrar_movimento` |
| 12 Relatórios | Laudo em 6 seções a partir dos registros, IA marcada como apoio, versão e assinaturas, impressão só do laudo | `js/regras/relatorio.js`, `js/paginas/relatorio.js` |
| 13 Segurança | 4 perfis, RLS em todas as tabelas, anexos privados, segredos só na Vercel, auditoria, tela de privacidade/LGPD | `supabase/03_seguranca_rls.sql`, `04_armazenamento.sql` |
| 14 PWA e desempenho | Manifesto, ícones, service worker que não guarda dados privados, listas paginadas, foco visível, rótulos | `manifest.webmanifest`, `sw.js` |
| 15 Testes | 71 testes de regras, 46 de banco, 47 de navegador | `testes/`, `supabase/testes/`, `00_documentacao/etapa15_testes` |
| 16 Cronograma e custos | Ver abaixo | este arquivo |
| 17 Prompts | Os prompts do PDF continuam válidos para evoluções futuras no Claude Code | PDF do guia |
| 18 Checklist | Preenchido com evidências | `checklist_final.pdf` |

## Limitações honestas

- O banco foi testado em PostgreSQL 16 com uma imitação do Supabase. A primeira
  execução no Supabase real é o `teste_permissoes.sql` (passo 1 do roteiro).
- As chamadas ao Supabase real, à IA e ao envio de anexos não puderam ser
  executadas daqui (sem acesso à internet); o modo demonstração foi testado de
  ponta a ponta e usa as mesmas telas.
- O script PowerShell não pôde ser executado aqui (não há Windows); teste-o em um
  PC do laboratório antes de distribuir.
- O catálogo externo é só de demonstração. Ligar uma API real (ex.: Open Icecat)
  exige ler a licença, que restringe uso em IA, e obter credenciais.
- Lighthouse deve ser rodado no Preview (passo 6.7 do roteiro).

## Custos a levantar (Etapa 16)

Sem valores estimados (dependem do plano e do uso real):
Vercel (plano, funções), Supabase (plano gratuito tem limites de banco,
armazenamento e pausa por inatividade; backups variam por plano), IA (por uso;
defina limite de gasto no console), domínio próprio (opcional).

## Cronograma sugerido (6 semanas, adaptado)

| Semana | Trabalho | Marco |
|---|---|---|
| 1 | Supabase de teste + Preview (roteiro passos 1 a 5) | Preview com login |
| 2 | Testes de equipamentos e OS com a turma | Fluxo completo aprovado |
| 3 | Relatórios, anexos e estoque | PDF e saldo conferidos |
| 4 | Catálogo: cadastrar 30 peças reais da oficina | Busca com fontes |
| 5 | IA (opcional) e inventário Windows no laboratório | Revisado pelo professor |
| 6 | Segurança, PWA, Lighthouse e publicação | Checklist assinado |
