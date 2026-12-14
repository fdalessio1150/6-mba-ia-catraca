# Estado

- **Fluxo:** completo
- **Fase:** F01 concluída; spec da F02 a seguir
- **Feature atual:** F02
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔, F01 ✔
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** mergear o PR da `feat/F01-ambiente-harness` na `main` e, na `main` atualizada, `/clear` e `/sdd spec F02`
- **Pendências:**
  - organização das skills: guardar as de terceiros também em `docs/referencias/` com link em `.claude/skills/`; genéricas × específicas fica para depois da entrega
  - specs da F02 em diante: a pasta de cada feature usa o nome que já está no mapa do `README.md`
  - spec da F02: entram o layout das páginas, a página de "não encontrado" e o erro nas páginas (spec da F01, "Esqueleto do app"); as views em `src/in/http/views/`, o registro do EJS e as views no `Dockerfile` (spec da F01, A22); o `transaction` do `Db` e a Unit of Work (arquitetura, "Organização"), se a F02 for a primeira a abrir transação (spec da F01, A19); a F02 fixa as convenções de contrato das features de produto (`fases/spec.md`)
  - primeira etapa da F02: corrigir os achados da avaliação da F01 (`avaliacoes/2026-12-14-123530-c7137bd.md`), com linha na matriz e item no contrato da F02. A4: a queda do banco grava no log o objeto inteiro da conexão, com a `secretKey`, e talvez os dados da consulta em andamento. A5: migração com `begin`/`commit` próprios deixa mudança pela metade. A1 e A2: opção engolida pelo npm (`npm run down --wipe`) ou argumento desconhecido em `up` e `gates` passam sem aviso. O A3 é a página de "não encontrado", já no item acima
  - spec da F04: o erro de validação (zod) e o de JSON inválido do Fastify, que por padrão são 400, viram 422 `invalid_request`; a chave antes do corpo está no CA-18; o prazo de 15 s do app (`handlerTimeout` do Fastify) responde 503 por padrão e na API vira 500 `internal_error`

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | concluída | `feat/F01-ambiente-harness`, PR #1 | `docs/sdd/features/F01-ambiente-harness/avaliacoes/2026-12-14-123530-c7137bd.md` |
| F02 Contas e acesso | 2 | a planejar | — | — |
| F03 Eventos do organizador | 3 | a planejar | — | — |
| F04 Venda pela API de parceiros | 4 | a planejar | — | — |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
