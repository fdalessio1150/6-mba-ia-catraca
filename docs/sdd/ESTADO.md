# Estado

- **Fluxo:** completo
- **Fase:** implementação
- **Feature atual:** F04
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔, F01 ✔, F02 ✔, F03 ✔ (PR #3 mesclado); spec e contrato da F04 aprovados (com RN-05 no PRD e duas regras novas na arquitetura: `not_found` fora das três rotas e o prazo do pedido desfazendo a transação); plano da F04 aprovado em nove etapas, mais a T10 de correção
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** `/sdd avaliar F04`, na branch `feat/F04-venda-api-parceiros`, com um subagente novo (quem implementou não avalia); T01 a T10 feitas e gates passando. A T10 corrigiu C28 e C29, achados da contraprova do relatório `2026-12-15-125742-31d63b4.md`; antes de avaliar, o smoke no modo do avaliador (`npm run up`, caminho feliz pela borda, `npm run down`)
- **Pendências:**
  - organização das skills: guardar as de terceiros também em `docs/referencias/` com link em `.claude/skills/`; genéricas × específicas fica para depois da entrega
  - specs da F02 em diante: a pasta de cada feature usa o nome que já está no mapa do `README.md`

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | concluída | `feat/F01-ambiente-harness`, PR #1 | `docs/sdd/features/F01-ambiente-harness/avaliacoes/2026-12-14-123530-c7137bd.md` |
| F02 Contas e acesso | 2 | concluída | `feat/F02-contas-acesso`, PR #2 | `docs/sdd/features/F02-contas-acesso/avaliacoes/2026-12-14-164825-b4117d7.md` |
| F03 Eventos do organizador | 3 | concluída | `feat/F03-eventos-organizador`, PR #3 | `docs/sdd/features/F03-eventos-organizador/avaliacoes/2026-12-15-084043-161fc08.md` |
| F04 Venda pela API de parceiros | 4 | avaliando | `feat/F04-venda-api-parceiros` | `docs/sdd/features/F04-venda-api-parceiros/avaliacoes/2026-12-15-125742-31d63b4.md` (aprovado; achados corrigidos na T10, falta nova avaliação) |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
