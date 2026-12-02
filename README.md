# TECHLAB IA 3.1

Oficina digital de montagem e manutenção de computadores: equipamentos com
histórico e QR, ordens de serviço com fluxo controlado, diagnóstico assistido
(IA opcional), catálogo de peças com compatibilidade explicável, estoque sem
duplicidade e relatórios em PDF.

Construído seguindo o *Guia Passo a Passo de Melhorias* (22/11/2026).

## Tecnologia (sem etapa de build)

| Parte | O que é |
|---|---|
| Telas | HTML + CSS + JavaScript (módulos ES), sem framework e sem `npm install` |
| Funções de servidor | `api/*.js` (Vercel Functions, Node 20+) |
| Banco, login e arquivos | Supabase (PostgreSQL + RLS, Auth, Storage privado) |
| IA (opcional) | API da Anthropic, chamada só pelo servidor |

Sem as variáveis do Supabase, o site abre em **modo demonstração** (dados
fictícios no navegador), útil para conferir o Preview antes de ligar o banco.

## Pastas

```
techlab-ia/
├── index.html, manifest.webmanifest, sw.js   página base e PWA
├── css/estilo.css                            identidade visual, acessibilidade e impressão
├── js/main.js                                rotas, login e menu
├── js/ui.js                                  componentes reutilizáveis
├── js/qr.js + js/vendor/                     etiqueta QR (biblioteca MIT incluída)
├── js/dados/supabase.js                      motor real (Auth, REST, Storage)
├── js/dados/demo.js                          motor de demonstração
├── js/regras/                                regras testadas (OS, compatibilidade, catálogo, inventário, IA, relatório)
├── js/paginas/                               telas
├── api/                                      config, diagnostico (IA), catalogo, convidar
├── supabase/TECHLAB_banco_completo.sql       colar no SQL Editor (= arquivos 01 a 04)
├── supabase/05_dados_ficticios.sql           opcional, só no banco de teste
├── supabase/testes/teste_permissoes.sql      46 testes de segurança (não grava nada)
├── ferramentas/inventario-windows.ps1        inventário local com consentimento
├── ferramentas/servidor-local.mjs            servidor de teste (npm run dev)
└── testes/                                   npm test (regras) e e2e_navegador.py
```

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Nome | Obrigatória | Onde pegar |
|---|---|---|
| `SUPABASE_URL` | sim | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_ANON_KEY` | sim | Supabase → Project Settings → API Keys → `anon` `public` (ou *publishable*) |
| `ANTHROPIC_API_KEY` | não | console da Anthropic; sem ela o diagnóstico usa roteiro local |
| `SUPABASE_SERVICE_ROLE_KEY` | não | só para convites pelo site; **segredo**, nunca no código |

## Comandos

```bash
npm test        # 71 testes das regras (Node 20+)
npm run dev     # servidor local em http://localhost:3000 (modo demonstração)
```

## Segurança

- Permissões conferidas no banco (RLS) e nas funções, não só na tela.
- Histórico de OS, testes, movimentos de estoque e auditoria são imutáveis.
- Estoque: saída exige OS, saldo nunca negativo, repetição da mesma requisição não duplica.
- Anexos em bucket privado, 5 MB, JPG/PNG/WEBP/PDF, links de 5 minutos.
- IA recebe só dados mínimos e nunca conclui sozinha: o técnico aceita ou rejeita.
- Cabeçalhos de segurança (CSP, X-Frame-Options etc.) em `vercel.json`.


Teste de Preview apos reconectar a Vercel (02/12/2026).
