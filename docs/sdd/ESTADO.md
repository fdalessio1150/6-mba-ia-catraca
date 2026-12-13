# Estado

- **Fluxo:** completo
- **Fase:** spec
- **Feature atual:** F01
- **Feito:** briefing ✔, PRD ✔, arquitetura ✔
- **Arquitetura:** criada (D1–D5), `docs/sdd/arquitetura.md`
- **Próximo:** `/sdd spec F01`
- **Pendências:**
  - spec da F01: o que é "seed carregada" na F01, já que as contas da seed são da F02 (CA-07)
  - spec da F04: a chave é conferida antes de ler o corpo, para o 401 vir antes do 422, inclusive com JSON inválido; o erro de validação e o de JSON inválido do Fastify, que por padrão são 400, viram 422 `invalid_request`
  - spec da F04: RN-04 compara com o valor gravado. No passo 9 do fluxo do avaliador, o formulário reenvia data e local iguais junto com o preço e a lotação novos, com vagas ocupadas, e a edição precisa ser aceita

## Features

| Feature | Wave | Status | Branch / PR | Último relatório |
|---|---|---|---|---|
| F01 Ambiente e harness | 1 | a planejar | — | — |
| F02 Contas e acesso | 2 | a planejar | — | — |
| F03 Eventos do organizador | 3 | a planejar | — | — |
| F04 Venda pela API de parceiros | 4 | a planejar | — | — |
| F05 Vitrine e Meus ingressos | 5 (paralela) | a planejar | — | — |
| F06 Check-in | 5 (paralela) | a planejar | — | — |
| F07 Cancelamento de evento | 6 | a planejar | — | — |
| F08 Painel do evento | 7 | a planejar | — | — |
