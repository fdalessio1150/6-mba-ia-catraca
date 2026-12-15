# F04 — Venda pela API de parceiros

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-17 a CA-23, CA-35, CX-01, CX-04 e CX-05 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F04 pode começar.

## Em aberto

## Assumido

**Chave e erros da API**
- A1: A chave de parceiro vem da variável `PARTNER_API_KEY`, com o valor fixo no `compose.yaml` (`catraca-parceiro-local`), sem ler a variável do host. Assim, o valor do README sempre vale. A chave é a mesma para todo parceiro (rascunho). Não é segredo: é a chave local que o rascunho manda documentar. A comparação leva o mesmo tempo, acerte ou erre (`timingSafeEqual`). Cabeçalho ausente, vazio, repetido ou com outro valor recebe 401.
- A2: A chave é conferida no primeiro hook `onRequest` do escopo da API, antes de ler o corpo (CA-18). Por isso, JSON quebrado sem chave dá 401, e não 422.
- A3: Corpo que não vira o pedido do contrato dá 422 `invalid_request`: JSON quebrado ou vazio, `Content-Type` que não é JSON, corpo acima do limite do Fastify (1 MiB), JSON que não é objeto, campo ausente ou de outro tipo (cartão como número), e-mail mal formado e cartão que não tem exatamente 16 dígitos seguidos (espaço ou traço no meio também recusa). O Fastify daria 400, 413 ou 415, e o contrato tem um código só para corpo inválido (PRD A10). Campo a mais é ignorado.
- A4: O e-mail do comprador é conferido como veio, sem tirar espaços nem mudar maiúsculas, com até 254 caracteres. Ele é gravado, mas nenhuma rota o devolve. O cartão não tem conferência de dígito (Luhn): `4000000000000002` precisa valer.
- A5: Na API, qualquer falha fora dos códigos do contrato dá 500 `internal_error` (arquitetura, "Erros"). Isso vale para a disputa pela trava (A16 da arquitetura) e para o prazo de 15 s do pedido: no GET o Fastify manda `FST_ERR_HANDLER_TIMEOUT` ao tratador de erros da rota, que sairia como 503; no POST o erro é o `TimeoutError` da Unit of Work (regras desta feature, "Prazo do pedido"). O da API responde 500 nos dois.
- A6: Id de evento ou de ingresso fora do formato (`evt_` ou `tkt_` com 16 caracteres) não chega ao banco. O de evento dá 404 `event_not_available`, depois de conferir o corpo; o de ingresso, 404 `ticket_not_found`.

**Respostas**
- A7: As respostas têm exatamente os campos do contrato, nem um a mais. `startsAt` sai como `2026-12-05T21:00:00-03:00`, com segundos e sem milissegundos (arquitetura, A5). O `Content-Type` é `application/json; charset=utf-8`.
- A8: A listagem vem do início mais próximo para o mais distante, e depois pelo id, como a vitrine (PRD A17). Traz os eventos de todos os organizadores. Evento esgotado continua na lista, com `availableSeats` 0.
- A9: O código do ingresso tem 8 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (arquitetura, A3), sorteados com `crypto`, e é único por restrição do banco. Uma colisão desfaz a compra e responde 500. A chance é de cerca de 1 em 10¹² por compra, e por isso não há nova tentativa.

**Gateway e worker**
- A10: Demoras no modo padrão (arquitetura, A7): finais 0001, 0002 e outros, entre 2 e 4 s; 0003 e 0004, entre 30 e 38 s, com sorteio uniforme. O worker varre a cada 500 ms e, a cada varredura, aplica as cobranças vencidas até não sobrar nenhuma. Pior caso de um final rápido: 4 s + 0,5 s.
- A11: Nos gates, `PAYMENT_DELAY_FACTOR` é 0,1 (arquitetura, A8). A demora e o intervalo são multiplicados por ele: finais rápidos entre 0,2 e 0,4 s, lentos entre 3 e 3,8 s (o piso de 3 s), worker a cada 50 ms (o piso). No produto, o fator é 1, fixo no `compose.yaml`, e só o `compose.gates.yaml` o troca.
- A12: Uma varredura de cada vez no processo. Ao derrubar, o worker para de varrer e espera a varredura em andamento terminar, antes de fechar o servidor e o pool. Uma falha ao aplicar a resposta vai para o log, e a cobrança fica de fora até a varredura seguinte, que a tenta de novo (arquitetura, "Reprocessamento"). As outras seguem na mesma varredura, que acaba quando não sobra cobrança vencida além das que falharam nela. Assim, uma cobrança presa não faz o worker girar sem parar nem para as dos outros eventos de vez. Ela só as atrasa, até 5 s por varredura, a espera pela trava.
- A13: Logs: na compra, `ticket purchased` com `ticketId` e `eventId`; no worker, `payment applied` com `ticketId` e o status novo, ou `payment ignored` com `ticketId`, quando o ingresso já tinha saído de `pending` (arquitetura, A20). Nunca e-mail, cartão ou chave.

**Edição com vagas ocupadas (R03)**
- A14: A edição passa para `app/sales/` (arquitetura, "Dependência entre contextos"). Depois da trava, ela confere a lotação contra as vagas ocupadas. A recusa vem depois das do evento e dos campos (spec da F03, A26), e a mensagem vai no campo da lotação: "A lotação não pode ser menor que 2: é o número de ingressos vendidos ou com pagamento em análise." Lotação igual às ocupadas é aceita (PRD J3.4a).
- A15: Disputa pela trava nas páginas (editar, publicar, excluir): o tratador central mostra a página de erro com 503 e "Muita gente comprando este evento agora. Tente de novo em instantes." (arquitetura, "Erros"). O que foi digitado se perde, como em qualquer página de erro. 503 porque a falha é passageira, e não algo que a pessoa corrige no formulário.

**Dados e outros**
- A16: O ingresso guarda o preço do evento no momento da compra, lido com o evento travado (R03, R12). Mudar o preço depois não muda os ingressos já criados.
- A17: Os status `cancelled` e `refunded` e o efeito do cancelamento entram com a F07, por migração própria, como a spec da F03 fez (A18). O "à venda" já exclui o evento cancelado, porque exige `status = 'published'`, e o que já começou, porque exige `starts_at` no futuro (RN-05).
- A18: A mesma compra enviada duas vezes cria dois ingressos (proteção fora de escopo, PRD).
- A19: O README ganha a chave de parceiro em "Credenciais" (PRD A6).
- A20: Cobrança de um evento que começou depois da compra continua sendo aplicada: o worker trava o evento pelo id (`lockForPayment`), sem a regra "à venda" (RN-05).
- A21: Pedido com a chave para um endereço sob `/api` fora das três rotas (inclusive `/api`, `/api/outro` e o id vazio de `/api/partner/tickets/`) recebe 404 `{"error":"not_found"}` com qualquer corpo, e sem a chave, 401: tudo o que é da API responde JSON, e só a tela tem a página de "não encontrado". `/API/...` com maiúsculas não é da API (o Fastify distingue maiúsculas) e segue a página. O Fastify lê o corpo antes do tratador de 404, e o erro de corpo inválido iria para o tratador de erros. Por isso o tratador da API confere `request.is404` antes de traduzir o erro de corpo em 422.
- A22: O teste da arquitetura que percorre os `errors.ts` passa a conferir também a API. A API tem uma tabela com todas as classes de erro: cada uma tem o seu código do contrato ou, de forma explícita, `internal_error`. É o caso de `ContentionError` (A5) e dos erros que não chegam à API, como os da edição. Assim, uma classe nova sem tradução reprova o teste nas duas pontas, sem lista de exceções.
- A23: Sobra uma janela da ordem de milissegundos: se o prazo estoura com o `commit` já enviado ao banco, a compra fica gravada, e a resposta é de erro. Fechá-la exigiria que a resposta do prazo esperasse o banco confirmar e trocasse o 500 por 202, ligando o tratador de erros à transação. O custo não compensa, porque o prazo só estoura com as esperas do banco somando mais de 15 s, e o `commit` leva milissegundos.
- A24: Achados da avaliação aceitos como estão: `a@example` (domínio sem ponto) é e-mail mal formado, 422; `0000000000000000` tem 16 dígitos e vale, e o gateway o recusa pelo final (rascunho, "Qualquer outro final"); campo a mais e `Content-Type` que não é JSON seguem A3.
- A25: Um pedido com o cabeçalho `X-Api-Key` repetido recebe 401, mesmo que as duas cópias tragam a chave certa: o Node junta as cópias num valor só, que não é a chave. O rascunho não trata esse caso, e recusar um cabeçalho de autenticação ambíguo é mais seguro do que escolher uma das cópias.

## Contexto
- **Cobre:** RN-05; CA-17, CA-18, CA-19, CA-20, CA-21, CA-22, CA-23, CA-35, CX-01, CX-04, CX-05; R02, R03 (com vagas ocupadas), R05, R06, R07, R08, R09; RNF-02; PRD A9, A10, A26, A28; J3.4a; a mensagem de disputa pela trava (arquitetura, "Erros"; spec da F03, A18).
- **Provê:**
  - compra de ingresso com vaga garantida → `PurchaseTicketUseCase` (`app/sales/`), com o comprador sendo o e-mail ou a conta (regras desta feature) → F05
  - ingresso com código e status → tabela `tickets` e `TicketRepository` (`app/sales/ticket.repository.ts`): status, código, `checked_in_at`, que nasce nulo e que a F06 marca → F05, F06, F07, F08
  - resposta do gateway → tabela `charges`, worker `in/worker/` e `ApplyDuePaymentUseCase`, com `UPDATE … WHERE status = 'pending'` → F07 (a resposta depois do cancelamento não muda nada)
  - vagas disponíveis → `occupiedSeats(eventIds)` do `TicketRepository`, a consulta única de R05, e `ListEventsOnSaleUseCase`, que devolve cada evento à venda com as vagas disponíveis → F05 (vitrine e "Ingressos esgotados"), F08
  - valor pago na compra → `tickets.price_cents` → F08
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - evento publicado → tabela `events` e tipo `Event` (spec da F03); a F04 acrescenta ao `EventRepository` a regra "à venda" (`listOnSale`, `lockOnSale`) e a trava pelo id para o worker (`lockForPayment`)
  - edição de evento → `UpdateEventUseCase` e `lockOwned` (spec da F03), movido para `app/sales/`
- **Jornadas:** J4, J5, J3.4a
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** rascunho, "API de parceiros (contrato fixo)" e "Gateway de pagamento simulado"

## Fluxo

- **Entrada:** pedidos HTTP em `/api/partner/` com `X-Api-Key`; a varredura do worker; o formulário de edição do evento.
- **Saída:** JSON do contrato; ingresso e cobrança gravados; o status do ingresso mudado pela resposta do gateway.

### Chave
1. O primeiro hook do escopo `/api/partner` compara `X-Api-Key` com a chave configurada, antes de ler o corpo.
   1a. Ausente ou diferente: 401 `{"error":"unauthorized"}`, também para endereço fora das três rotas.
2. Com a chave, endereço fora das três rotas: 404 `{"error":"not_found"}` (regras desta feature).

### Listar
1. `GET /api/partner/events` busca os eventos à venda (consulta "à venda" de Eventos), depois as vagas ocupadas deles numa consulta só (Vendas), e calcula as disponíveis em `app` (lotação menos ocupadas).
2. Responde 200 com a lista (A7, A8).
   2a. Nenhum à venda: `[]` (PRD A9).

### Comprar
1. `POST /api/partner/events/{eventId}/purchases` valida o corpo com zod: e-mail e cartão de 16 dígitos (a regra do cartão fica em `app/sales/`, para a F05 usar).
   1a. Inválido: 422, antes de olhar o evento (A3).
2. Numa transação, trava o evento só se ele estiver à venda (`lockOnSale`).
   2a. Id fora do formato, inexistente, rascunho ou que deixou de estar à venda (cancelado na F07, ou começou, RN-05): 404 `event_not_available`.
   2b. Trava não veio em 5 s: 500 `internal_error`, nada gravado (A5).
3. Conta as vagas ocupadas (pendentes e confirmados), já com a trava.
   3a. Ocupadas = lotação: 409 `sold_out`, nada gravado.
4. O gateway simulado decide, pelo final do cartão, o resultado e a hora da resposta (A10, A11), em memória.
5. Grava o ingresso (`pending`, código novo, preço atual, comprador) e a cobrança (resultado, hora da resposta), e fecha a transação.
6. Registra o log (A13) e responde 202 `{ticketId, code, status: "pending"}`, sem esperar o gateway.

### Consultar
1. `GET /api/partner/tickets/{ticketId}` busca o ingresso pelo id, de qualquer canal.
   1a. Fora do formato ou inexistente: 404 `ticket_not_found`.
2. Responde 200 `{ticketId, code, eventId, status, checkedIn}`; `checkedIn` é `checked_in_at` não nulo.

### Responder o pagamento (worker)
1. A cada intervalo (A10, A11), o worker chama `ApplyDuePaymentUseCase` até ele responder "nada a fazer".
2. O caso de uso abre a transação e pega uma cobrança vencida, não processada, com `FOR UPDATE SKIP LOCKED`.
   2a. Nenhuma: "nada a fazer".
3. Trava o evento do ingresso (`lockForPayment`), na ordem cobrança e depois evento (arquitetura, "Concorrência").
4. Muda o ingresso para `confirmed` ou `declined` com `UPDATE … WHERE status = 'pending'` e marca a cobrança como processada.
   4a. 0 linhas: o ingresso já saiu de `pending` (resposta repetida, PRD A26, ou cancelamento, F07). Nada muda, a cobrança fica processada, e o log registra a resposta ignorada.
   4b. Falha: a transação é desfeita, a cobrança continua vencida, e o worker registra o erro e segue na próxima varredura.
5. O recusado deixa de contar nas vagas ocupadas, então a vaga volta sem mais nada (R05, R08).

### Editar com vagas ocupadas
1. `POST /organizer/events/{id}` segue o fluxo da spec da F03 até a transação.
2. Com o evento do dono travado, depois das recusas do evento, conta as vagas ocupadas.
   2a. Lotação nova menor que as ocupadas: 422, a página de gestão com a mensagem de A14 no campo, nada gravado.
3. Grava. O preço novo vale para as compras seguintes (A16).

## Matriz de decisão

| # | Situação | Evento | Vagas | Ação | Resultado |
|---|---|---|---|---|---|
| **Chave** | | | | | |
| M1 | `X-Api-Key` ausente, vazia ou errada, em qualquer das três rotas, com qualquer corpo, inclusive JSON quebrado | Qualquer | — | Nada | 401 `{"error":"unauthorized"}`; nenhum ingresso criado |
| **Listar** | | | | | |
| M2 | Lista com a chave | Publicados, de qualquer organizador | Com e sem ingressos | — | 200, cada evento com os cinco campos (A7); `availableSeats` = lotação − pendentes − confirmados; ordem de A8 |
| M3 | Lista | Rascunho; publicado que já começou (RN-05) | — | — | Não aparece |
| M4 | Lista | Nenhum à venda | — | — | 200 `[]` |
| M5 | Lista | Publicado | Esgotado (só pendentes, ou pendentes e confirmados) | — | Aparece com `availableSeats` 0 |
| **Comprar** | | | | | |
| M6 | Corpo válido | À venda | Há vaga | Grava ingresso `pending` com o preço atual e a cobrança | 202 `{ticketId, code, status: "pending"}`; na listagem, `availableSeats` cai 1 na hora |
| M7 | Corpo inválido (A3) | Qualquer, inclusive inexistente ou esgotado | — | Nada | 422 `{"error":"invalid_request"}` |
| M8 | Corpo válido | Id fora do formato, inexistente, rascunho, publicado que já começou (RN-05) | — | Nada | 404 `{"error":"event_not_available"}` |
| M9 | Corpo válido | À venda | Ocupadas = lotação | Nada | 409 `{"error":"sold_out"}` |
| M10 | 30 compras simultâneas | À venda, novo, lotação 5 | 5 | 5 gravam | Exatamente 5 × 202 e 25 × 409, em várias rodadas; ocupadas nunca passam de 5 |
| M11 | Compra depois que um pendente foi recusado | À venda | Estava esgotado | Grava | 202 (a vaga voltou) |
| M12 | A mesma compra duas vezes | À venda | Há 2 vagas | Grava as duas | Dois 202, com `ticketId` e `code` diferentes (A18) |
| M13 | Corpo válido; a trava do evento presa por outra transação além de 5 s | À venda | — | Desfaz | 500 `{"error":"internal_error"}`; nenhum ingresso criado |
| M14 | O pedido passa de 15 s | — | — | Desfaz (regras desta feature, "Prazo do pedido") | 500 `{"error":"internal_error"}` (A5); nenhum ingresso criado |
| **Consultar** | | | | | |
| M15 | Ingresso existente, de qualquer canal | — | — | — | 200 com os cinco campos; `checkedIn` `false` até a F06 |
| M16 | Id fora do formato ou inexistente | — | — | — | 404 `{"error":"ticket_not_found"}` |
| **Responder o pagamento** | | | | | |
| M17 | Final 0001 | — | — | Confirma | `pending` antes de 2 s; `confirmed` em 2 a 4,5 s |
| M18 | Final 0002, ou qualquer final fora da tabela | — | — | Recusa | `pending` antes de 2 s; `declined` em 2 a 4,5 s; a vaga volta |
| M19 | Final 0003 | — | — | Confirma | `pending` até 30 s; `confirmed` em 30 a 38,5 s |
| M20 | Final 0004 | — | — | Recusa | `pending` até 30 s; `declined` em 30 a 38,5 s; a vaga volta |
| M21 | Resposta para um ingresso que já saiu de `pending` | — | — | Nada muda; cobrança processada | Status igual; log `payment ignored` |
| M22 | Aplicar a resposta falha (banco fora, trava presa) | — | — | Desfaz | Cobrança continua vencida; aplicada numa varredura seguinte; log do erro |
| M23 | Cobrança pendente ao derrubar | — | — | Na primeira varredura depois de subir | O ingresso termina com o resultado do final (PRD A28) |
| M24 | Dois workers (dois pods) na mesma varredura | — | — | `SKIP LOCKED` | Cada cobrança aplicada uma vez |
| **Editar com vagas ocupadas** | | | | | |
| M25 | Lotação menor que as ocupadas | Publicado | Com ingressos | Nada | 422, a mensagem de A14 no campo; a listagem não muda |
| M26 | Lotação igual às ocupadas, ou maior | Publicado | Com ingressos | Grava | 303 para a gestão; a listagem mostra as vagas novas |
| M27 | Redução da lotação ao mesmo tempo que uma compra | Publicado | Uma vaga sobrando | Vale o primeiro a pegar a trava | Ou a compra dá 202 e a edição 422, ou a edição grava e a compra dá 409; ocupadas nunca passam da lotação |
| M28 | Mudança de preço | Publicado | Com ingressos | Grava | A listagem mostra o preço novo; os ingressos já criados mantêm o preço deles |
| M29 | Editar, publicar ou excluir com a trava do evento presa além de 5 s | Do dono | — | Desfaz | 503, "Muita gente comprando este evento agora. Tente de novo em instantes." |
| **Outros** | | | | | |
| M30 | Endereço em `/api/partner/` fora das três rotas, inclusive método errado, id vazio de `/api/partner/tickets/` e endereço mal formado, com qualquer corpo (A21) | — | — | Nada | Sem chave, 401; com chave, 404 `{"error":"not_found"}` |
| M31 | `gates` num clone limpo | — | — | Roda também os testes da F04 | Sai 0 |
| M32 | Endereço sob `/api` fora de `/api/partner/` (`/api`, `/api/outro`), com qualquer corpo (A21) | — | — | Nada | Sem chave, 401; com chave, 404 `{"error":"not_found"}`, nunca a página HTML |

A matriz passa do sinal de ~15 linhas, e mesmo assim a feature não se divide: a compra grava a cobrança na mesma transação do ingresso (D5), e sem o gateway CA-19 a CA-22 não se provam. As linhas são muitas porque juntam quatro operações (listar, comprar, consultar e responder o pagamento) e a edição com vagas ocupadas.

Cada linha é um caso de teste. Só os gates provam M22, M24, M14 e as rodadas repetidas de M10 e M27. M17 a M20, com os tempos do modo padrão, só o contrato prova; os gates provam a tabela no unitário do gateway e o comportamento com o fator de A11.

## Regras desta feature

- **Comprador:** o ingresso guarda quem comprou de um de dois jeitos: o e-mail informado pelo parceiro ou a conta do participante, sempre um dos dois. A F04 já cria as duas colunas, e a compra já aceita os dois. A F05 só passa a conta, sem migração na tabela de ingressos.
- **Prazo do pedido:** pedido que passa de 15 s responde erro e não grava nada: ou a operação acontece e a resposta diz isso, ou a resposta é de erro e tudo volta ao estado anterior. A Unit of Work recebe o sinal do prazo do pedido (`requestDeadline`, em `in/http/deadline.ts`: um `AbortSignal.timeout` com o prazo da rota) e, se ele já foi abortado, desfaz a transação em vez de confirmá-la. Não é o `request.signal`: o Fastify o aborta assim que o corpo é lido e cancela com ele o timer do `handlerTimeout`, e um POST ficaria sem prazo (verificado no Fastify 5.12.9, com teste em `in/http/deadline.spec.ts`). Por isso, no POST, quem faz a resposta de erro do prazo é a Unit of Work, na hora do `commit`; um pedido preso é limitado pelos tempos-limite do banco (arquitetura, A16). Vale para todos os handlers que usam a Unit of Work, inclusive os das páginas da F02 e da F03, que a F04 passa a ligar ao sinal.
- **Endereço fora das três rotas:** em `/api/partner/`, endereço que não existe, método errado ou endereço mal formado (`/%zz`) recebe 401 sem a chave e, com ela, 404 `{"error":"not_found"}`. É o único código fora do contrato do rascunho e vale só onde o contrato não diz nada: nas três rotas, a regra da arquitetura ("Erros") continua. Endereço mal formado dentro de uma rota do contrato (`/api/partner/tickets/%zz`) também recebe `not_found`, e não `ticket_not_found`, porque o Fastify o recusa antes das rotas.

## Decisões técnicas

### Código
- **`app/sales/`:**
  - `ticket.ts`: o tipo `Ticket`, os status, a regra do cartão (16 dígitos), a do e-mail do comprador, a criação do id e do código, e `availableSeats(capacity, occupied)`, que é R05.
  - Casos de uso: `purchase-ticket`, `get-ticket`, `list-events-on-sale`, `apply-due-payment` e `update-event`, que vem de `app/events/` e ganha a conferência de R03.
  - Portas: `ticket.repository.ts`, `charge.repository.ts`, `payment.gateway.ts`.
  - `errors.ts`: `EventNotAvailableError` e `TicketNotFoundError` (`not-found`), `SoldOutError` (`conflict`), `CapacityBelowOccupiedError` (`rule-violated`, com o número de ocupadas).
- **`app/shared/unit-of-work.ts`:** `run(work, { signal })`, com o sinal opcional. Antes do `commit`, se o sinal foi abortado, a implementação em `out/postgres/` desfaz e lança o motivo do cancelamento. Os casos de uso recebem o sinal no DTO de entrada (`AbortSignal` é do Node, sem framework) e o repassam.
- **`app/shared/errors.ts`:** `ContentionError`, numa categoria nova, `contention`. Nas páginas vira 503 com a mensagem de A15; na API, 500. `out/postgres/` o lança para os códigos `55P03` (espera pela trava) e `40P01` (deadlock) (arquitetura, A22).
- **`EventRepository`:**
  - `listOnSale()` e `lockOnSale(id)` são a regra "à venda", escrita uma vez como trecho de SQL em `out/postgres/events/`: `status = 'published'` e `starts_at > now()`, com a hora do banco, na mesma consulta que lista ou trava.
  - `lockForPayment(id)` trava pelo id, sem dono, e só o caso de uso do worker o chama. O nome diz para que serve, para a área do organizador continuar sem busca só pelo id (spec da F03, "Posse").
- **Vagas ocupadas:** `occupiedSeats(eventIds)` devolve as ocupadas de cada evento numa consulta só, e é o único SQL de R05. A compra e a edição o chamam com o evento travado; a listagem, sem trava, porque só informa.
- **Gateway simulado:** `out/gateway/payment.simulated.ts` implementa `PaymentGateway.decide(cardNumber, now)` e devolve `{ approved, respondAt }`. Ele recebe pelo construtor o fator e o sorteio (`random`), para o teste unitário conferir os extremos da tabela sem esperar. O cartão não sai dele (arquitetura, A9).
- **API:** `in/http/partner-api/`, um plugin com prefixo `/api/partner`, sem `fastify-plugin`, registrado fora do escopo das páginas. O hook da chave e o 404 em JSON valem para todo o prefixo `/api` (A21), e o plugin das rotas fica dentro dele.
  - O hook da chave (A2).
  - O próprio `setNotFoundHandler` (M30) e um `setErrorHandler` que traduz por classe: `EventNotAvailableError` → 404 `event_not_available`; `SoldOutError` → 409 `sold_out`; `TicketNotFoundError` → 404 `ticket_not_found`; erro de corpo do Fastify (`FST_ERR_CTP_*`) → 422; qualquer outro → 500 `internal_error`, registrado como erro.
  - Os modelos (`purchase-ticket.model.ts` e os das respostas) e os três handlers.
- **Endereço mal formado:** o `frameworkErrors` do `createServer` passa a olhar o caminho. Em `/api`, confere a chave e responde como M30 e M32; no resto, segue a página de 400 (spec da F02, A22).
- **Worker:** `in/worker/payment-worker.ts`, com `start()` e `stop()`, montado no `main.ts`. O `stop()` entra no desligamento antes do `server.close()` (A12). A configuração fica em `in/worker/worker.config.ts`.
- **Configuração:** `env.ts` ganha `PARTNER_API_KEY`, `PAYMENT_DELAY_FACTOR` (número maior que zero) e `PAYMENT_WORKER_INTERVAL_MS`. O `compose.yaml` fixa `catraca-parceiro-local`, `1` e `500`, e o `compose.gates.yaml` troca o fator para `0.1`. O `main.ts` aplica o fator ao intervalo, com o piso de 50 ms (arquitetura, A8).
- **Página de gestão:** o handler da edição passa a importar o caso de uso de `app/sales/` e trata `CapacityBelowOccupiedError` como erro do campo da lotação. Os testes HTTP da F03 continuam sem mudança.
- **Testes:**
  - Pela API: `tests/feature/partner-api/`. Os da edição com ingressos: `tests/feature/events/`.
  - Disputa pela trava (M13, M29): o teste segura a linha do evento por uma conexão própria do banco dos gates.
  - Rajada (M10): 5 rodadas de 30, cada uma num evento novo. Lotação × compra (M27): 10 rodadas.
  - CA-35: em `tests/restart/`, num teste com `CA-35` no nome. Ele compra com 0003 e para só o app, com o banco no ar, antes dos 3 s do piso de A11. Confere no banco que a cobrança seguia pendente, sobe o app pelo mesmo código do `npm run up` e espera o `confirmed`.
  - M14: em `tests/db/`, a Unit of Work com o sinal abortado no meio do trabalho desfaz e não grava nada; e o tratador da API traduz `FST_ERR_HANDLER_TIMEOUT` e o `TimeoutError` em 500 `internal_error`, num teste do próprio tratador. Esperar 15 s de verdade nos gates não prova mais que isso.
  - M22 com a trava presa: também em `tests/restart/`, que roda sozinho. Enquanto a trava está presa, a varredura espera até 5 s por ela e atrasaria as respostas dos outros testes (A12).
  - Gateway com o fator de A11 (M17, M18): o `pending` é conferido na resposta 202 da compra. Numa consulta depois, o final rápido (0,2 a 0,4 s) pode já ter respondido.
  - A limpeza dos testes apaga cobranças, ingressos e eventos, nessa ordem (arquitetura, A14), e o utilitário de `tests/_shared/` ganha a compra pela API.

### Interfaces

| Rota | Quem | Respostas |
|---|---|---|
| `GET /api/partner/events` | Parceiro com a chave | 200 (M2 a M5); 401 |
| `POST /api/partner/events/{eventId}/purchases` | Parceiro com a chave | 202, 422, 404, 409 (M6 a M13); 401; 500 |
| `GET /api/partner/tickets/{ticketId}` | Parceiro com a chave | 200, 404 (M15, M16); 401 |
| Outro endereço sob `/api` | — | M30, M32 |
| `POST /organizer/events/{id}` | Organizador dono (spec da F03) | Mais M25 a M29 |

- Corpo da compra: `{"buyerEmail": "...", "cardNumber": "..."}`; as respostas, como no rascunho ("API de parceiros").
- Erros sempre como `{"error":"<código>"}`.
- Casos de uso para as próximas features:
  - `PurchaseTicketUseCase.execute({ eventId, cardNumber, buyer })`, com `buyer` sendo `{ email }` ou `{ accountId }` (regras desta feature, "Comprador"). Devolve `{ ticketId, code, status }`, ou lança `EventNotAvailableError` ou `SoldOutError`.
  - `ListEventsOnSaleUseCase.execute()` devolve `{ event, availableSeats }[]`, na ordem de A8.
  - `GetTicketUseCase.execute({ ticketId })`.

### Dados

Uma migração, `…_tickets_and_charges.sql`; nenhuma coluna aceita nulo, salvo onde diz:
- `tickets`:
  - `id text` (chave; `tkt_` e 16 caracteres aleatórios)
  - `event_id text` (referência a `events`, com índice)
  - `code text` (`unique`, `check` do alfabeto e do tamanho de A9)
  - `status text` (`pending`, `confirmed` ou `declined`, por `check`)
  - `price_cents integer` (`check` > 0)
  - `buyer_email text` e `account_id text` (referência a `accounts`), exatamente um dos dois preenchido, por `check` (regras desta feature, "Comprador")
  - `checked_in_at timestamptz`, nulo até o check-in
  - `created_at timestamptz`
- `charges`:
  - `ticket_id text` (chave e referência a `tickets`; uma cobrança por ingresso)
  - `approved boolean`
  - `respond_at timestamptz`
  - `processed_at timestamptz`, nulo até a resposta ser aplicada
  - índice parcial em `respond_at` onde `processed_at` é nulo, para a varredura
