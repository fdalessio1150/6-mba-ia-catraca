# Estado

- **Fluxo:** completo
- **Fase:** integração da F02
- **Feature atual:** F02
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔, F01 ✔, spec, contrato e plano da F02 ✔
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** PR da F02 para a `main`; depois do merge, `/sdd spec F03`
- **Pendências:**
  - organização das skills: guardar as de terceiros também em `docs/referencias/` com link em `.claude/skills/`; genéricas × específicas fica para depois da entrega
  - specs da F02 em diante: a pasta de cada feature usa o nome que já está no mapa do `README.md`
  - spec da F03: formulário de área recusado (422) fica no endereço do POST; se a sessão vencer ali, a pessoa volta da entrada por um GET nesse endereço, que precisa existir para não dar 404
  - spec da F04: o erro de validação (zod) e o de JSON inválido do Fastify, que por padrão são 400, viram 422 `invalid_request`; a chave antes do corpo está no CA-18; o prazo de 15 s do app (`handlerTimeout` do Fastify) responde 503 por padrão e na API vira 500 `internal_error`; endereço mal formado na API (spec da F02, A22)

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | concluída | `feat/F01-ambiente-harness`, PR #1 | `docs/sdd/features/F01-ambiente-harness/avaliacoes/2026-12-14-123530-c7137bd.md` |
| F02 Contas e acesso | 2 | concluída | `feat/F02-contas-acesso` | `docs/sdd/features/F02-contas-acesso/avaliacoes/2026-12-14-164825-b4117d7.md` |
| F03 Eventos do organizador | 3 | a planejar | — | — |
| F04 Venda pela API de parceiros | 4 | a planejar | — | — |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
