# TECHLAB IA · Checklist final de entrega (Etapa 18)

Legenda: ✅ verificado nos testes automáticos · ☐ você confere no Preview/produção.

| | Item | Evidência já produzida | Você confere |
|---|---|---|---|
| ✅ | **Projeto e backup:** mapa de funções, commit de referência, backup | Auditoria Etapa 01 (14 fluxos, 16 prints); ZIP idêntico ao site; commit 165ffa8 | ☐ Backup também no Drive |
| ☐ | **Preview:** versão separada da produção, banco de teste isolado | Variáveis só em *Preview*; dados fictícios | ☐ Passos 4 e 5 do roteiro |
| ✅ | **Interface:** navegação clara, erros, celular | Teste de navegador 47/47 (menu recolhível, sem rolagem lateral, mensagens) | ☐ Uso real no celular |
| ✅ | **Equipamentos:** cadastro, edição, busca, QR, histórico, sem duplicidade | Patrimônio duplicado recusado; QR decodificado; histórico de OS e peças | ☐ Ler o QR com o celular |
| ✅ | **Ordens de serviço:** etapas, evidências, responsável, conclusão | 9 estados, transições com motivo, conclusão bloqueada sem testes | ☐ Fluxo completo no Preview |
| ✅ | **Catálogo:** origem, licença, cache, filtros, cadastro manual | 30 buscas (comuns, antigas, inexistentes); fonte externa marcada como fictícia | ☐ Decidir se haverá API real (ler licença) |
| ✅ | **Compatibilidade:** evidências e "não foi possível verificar" | 16 casos conhecidos testados | ☐ |
| ✅ | **Diagnóstico IA:** revisão humana, rastreabilidade | Sugestão pendente → aceita/rejeitada com nota; dados mínimos | ☐ Se ligar a IA: testar 5 sintomas |
| ✅ | **Estoque:** movimentos idempotentes, saldo correto, auditoria | Clique duplo = 1 saída; saldo negativo bloqueado; ajuste só gestor | ☐ |
| ✅ | **Relatório:** PDF legível, sem campos inventados | PDF só com o laudo; "Não registrado" quando falta dado | ☐ Imprimir uma via |
| ✅ | **Segurança:** permissões no servidor e no banco, anexos privados | 46/46 testes SQL de acesso cruzado | ☐ Rodar `teste_permissoes.sql` no Supabase |
| ☐ | **PWA:** instalação | Manifesto, ícones e service worker prontos | ☐ Instalar no Android/iPhone |
| ✅ | **Regressão:** build, fluxos principais, acesso cruzado, falhas externas | 71 testes de regras + 47 de navegador + 46 SQL | ☐ Repetir no Preview |
| ☐ | **Publicação:** aprovação, monitoramento, reversão | Plano de reversão pronto | ☐ Aprovação do professor antes do merge |

**Aprovado por:** ____________________ **Data:** ___/___/______
