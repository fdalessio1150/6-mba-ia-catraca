# Estado

- **Fluxo:** completo
- **Fase:** avaliação da F01
- **Feature atual:** F01
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔, spec, contrato, plano e implementação da F01 ✔
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** decidir os achados A4 a A7 do relatório mais recente da F01 (bug ou comportamento aceito); os 24 itens do contrato passaram. Sem bug, a F01 fica `concluída`, a spec congela e vem o PR da `feat/F01-ambiente-harness`
- **Pendências:**
  - organização das skills: guardar as de terceiros também em `docs/referencias/` com link em `.claude/skills/`; genéricas × específicas fica para depois da entrega
  - specs da F02 em diante: a pasta de cada feature usa o nome que já está no mapa do `README.md`
  - spec da F02: entram o layout das páginas, a página de "não encontrado" e o erro nas páginas (spec da F01, "Esqueleto do app"); as views em `src/in/http/views/`, o registro do EJS e as views no `Dockerfile` (spec da F01, A22); o `transaction` do `Db` e a Unit of Work (arquitetura, "Organização"), se a F02 for a primeira a abrir transação (spec da F01, A19); a F02 fixa as convenções de contrato das features de produto (`fases/spec.md`)
  - spec da F04: o erro de validação (zod) e o de JSON inválido do Fastify, que por padrão são 400, viram 422 `invalid_request`; a chave antes do corpo está no CA-18; o prazo de 15 s do app (`handlerTimeout` do Fastify) responde 503 por padrão e na API vira 500 `internal_error`

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | avaliando | `feat/F01-ambiente-harness` | `docs/sdd/features/F01-ambiente-harness/avaliacoes/2026-12-14-114442-33e2c4d.md` |
| F02 Contas e acesso | 2 | a planejar | — | — |
| F03 Eventos do organizador | 3 | a planejar | — | — |
| F04 Venda pela API de parceiros | 4 | a planejar | — | — |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
