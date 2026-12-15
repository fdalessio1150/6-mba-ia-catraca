# Estado

- **Fluxo:** completo
- **Fase:** F03 concluída, aguardando o PR
- **Feature atual:** F03
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔, F01 ✔, F02 ✔, spec, contrato e plano da F03 ✔; T01 a T08 da F03 ✔; 1ª avaliação da F03 aprovada, com um achado da contraprova (origem do envio), corrigido na T09 ✔; 2ª avaliação aprovada no contrato, com dois achados da contraprova (origem sem `Origin`, `maxlength` × code points) corrigidos na T10 ✔; 3ª avaliação aprovada no contrato, com dois achados da contraprova (espaços na lotação e no preço, confirmação aberta com a data vencida) corrigidos na T11 ✔, com C33 e C34 no contrato; 4ª avaliação aprovada no contrato, com dois achados da contraprova: nome ou local só com caracteres invisíveis é bug, corrigido na T12 ✔, com C35 no contrato; byte inválido em UTF-8 é comportamento aceito (spec A1); 5ª avaliação aprovada, com os três achados da contraprova aceitos pela regra de texto livre, que entrou na arquitetura ("Páginas")
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** PR da F03 para a `main` (push e PR com o usuário); depois do merge, `/sdd spec F04`
- **Pendências:**
  - organização das skills: guardar as de terceiros também em `docs/referencias/` com link em `.claude/skills/`; genéricas × específicas fica para depois da entrega
  - specs da F02 em diante: a pasta de cada feature usa o nome que já está no mapa do `README.md`
  - spec da F04: o erro de validação (zod) e o de JSON inválido do Fastify, que por padrão são 400, viram 422 `invalid_request`; a chave antes do corpo está no CA-18; o prazo de 15 s do app (`handlerTimeout` do Fastify) responde 503 por padrão e na API vira 500 `internal_error`; endereço mal formado na API (spec da F02, A22); o erro de disputa pela trava do evento e a mensagem dele na tela (arquitetura, "Erros"; spec da F03, A18)

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | concluída | `feat/F01-ambiente-harness`, PR #1 | `docs/sdd/features/F01-ambiente-harness/avaliacoes/2026-12-14-123530-c7137bd.md` |
| F02 Contas e acesso | 2 | concluída | `feat/F02-contas-acesso`, PR #2 | `docs/sdd/features/F02-contas-acesso/avaliacoes/2026-12-14-164825-b4117d7.md` |
| F03 Eventos do organizador | 3 | concluída | `feat/F03-eventos-organizador` | `docs/sdd/features/F03-eventos-organizador/avaliacoes/2026-12-15-084043-161fc08.md` |
| F04 Venda pela API de parceiros | 4 | a planejar | — | — |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
