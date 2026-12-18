# F07 — Cancelamento de evento

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-29, CA-30, CA-36, CX-01, CX-08, CX-12, CX-14 e CX-16 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F07 pode começar.

## Em aberto

## Assumido

**Cancelar**
- A1: Só o evento publicado se cancela, antes ou depois do início (R11, PRD J3.8e). O rascunho não tem o botão, e o envio direto é recusado com 422 e "Rascunho não se cancela: para tirá-lo da lista, exclua-o." (o rascunho se exclui, RN-04).
- A2: O botão "Cancelar evento" fica no fim da página de gestão, numa seção própria, depois da edição, e aparece também depois do início, quando a edição já não aparece. Ele leva a `GET /organizer/events/{id}/cancellation`, uma página de confirmação com os dados salvos e o aviso "Cancelar é irreversível: o evento sai da vitrine e da API de parceiros, não vende mais e não pode ser editado nem publicado de novo. Os ingressos confirmados serão estornados e os pendentes, cancelados.", com o botão "Sim, cancelar o evento" e o link "Voltar sem cancelar" (PRD A22). Só o envio da confirmação cancela. A confirmação não conta os ingressos que serão afetados: as vendas continuam até o envio, e o número poderia mudar; os números ficam no painel da F08, na mesma página.
- A3: Cancelado, a pessoa volta à página de gestão, com `?notice=cancelled` e o aviso "Evento cancelado. Os ingressos confirmados foram estornados e os pendentes, cancelados." (o padrão de `?notice=` da spec da F03, A8). O aviso só aparece se o evento está mesmo cancelado: um endereço montado à mão num publicado não o mostra (como o `?checked-in=` da spec da F06, A4). O texto é diferente de "Evento cancelado", a mensagem do check-in, para os dois não se confundirem na mesma página.
- A4: Cancelar de novo (clique duplo, aba antiga, dois envios ao mesmo tempo) não muda nada e responde como a primeira vez: 303 para a gestão, com o mesmo aviso (PRD A22; spec da F03, A16). Abrir a confirmação de um evento já cancelado, ou de um rascunho, leva à gestão dele.
- A5: O estorno é só a mudança de status. O gateway simulado não tem estorno, e o real está fora de escopo; com ele, o estorno seria uma chamada do adaptador (D5).
- A6: Nenhuma coluna nova: o evento guarda só o status `cancelled`. Nenhum critério pede a hora do cancelamento, e o log a registra (A14).

**Depois do cancelamento**
- A7: Evento cancelado não aceita edição, publicação nem exclusão. A recusa usa uma mensagem só, "O evento foi cancelado e não pode mais ser alterado.", e vem antes de todas as outras, inclusive a de evento que já começou (spec da F03, A26): é o estado mais forte. O envio direto dá 422, com a página de gestão e a mensagem no topo. A página de gestão mostra a mesma mensagem no lugar do formulário de edição, sem os botões "Publicar", "Excluir rascunho" e "Cancelar evento". Abrir a confirmação de publicar ou de excluir leva à gestão, como no publicado (spec da F03, A10, A24).
- A8: Rótulos: o evento cancelado aparece como "Cancelado" em "Meus eventos" e na página de gestão (PRD J3.2b); os ingressos, como "Cancelado" e "Estornado" (rascunho, "Status do ingresso"). "Meus eventos" continua mostrando o cancelado, na mesma ordem. Em "Meus ingressos", o ingresso estornado ou cancelado traz também a linha "O evento foi cancelado.", como o aviso do pendente (spec da F05, A4): "Cancelado" sozinho pode parecer cancelamento pelo próprio participante, que não existe (PRD, "Fora de escopo"). O ingresso recusado sempre diz o motivo, "O pagamento foi recusado.", com o evento à venda ou não; se o evento foi cancelado, traz também "O evento foi cancelado.", depois do motivo, para o cancelamento não parecer a causa da recusa. Isso muda a tela da F05, que mostrava só "Recusado" (spec da F05, A13 e M20).
- A9: R05 "em evento cancelado, as vagas disponíveis são zero" entra nesta feature, na regra de `app/sales/` que já calcula as disponíveis, porque é a F07 que cria o status: a regra fica completa num lugar só. Nenhuma tela desta feature mostra as vagas de um cancelado (ele sai da vitrine e da listagem); quem as mostra é o painel da F08 (CX-18), e aqui ela tem teste unitário.
- A10: No evento cancelado, a seção de check-in continua com o campo, e vale a lista de R10 (rascunho, R10: "se o campo continuar disponível, vale a lista"). "Evento cancelado" entra na segunda posição (spec da F06, `checkInOutcome`): o código que não existe ou é de outro evento continua "Ingresso inválido para este evento"; qualquer ingresso do evento cancelado, em qualquer status e com ou sem check-in, dá "Evento cancelado", com 422. O log do check-in ganha o resultado `event_cancelled` (spec da F06, A12).
- A16: Ingresso que passou pelo check-in e foi estornado continua com `checkedIn` `true` na API: o check-in aconteceu, e o rascunho o trata como informação à parte do status. O painel já deixa de contá-lo, porque Check-ins conta só confirmados (R12, PRD J3.8c). Estornado e cancelado são finais: nenhuma operação tira o ingresso deles, e o evento cancelado não vende nem volta a ser publicado. Ir a outro evento é outra compra, com outro ingresso e outro código.
- A17: Na página de gestão do cancelado, `?checked-in=<ticketId>` não mostra "Entrada liberada": a mensagem da spec da F06 (A4) passa a exigir também o ingresso confirmado, e o estornado com check-in é ignorado, sem aviso. Assim, um endereço antigo não diz "Entrada liberada" num evento cancelado.
- A11: A compra de evento cancelado já é recusada pelas features anteriores, sem código novo: a regra "à venda" exige `published` (spec da F04, A17; spec da F05, A5). Pela API, 404 `event_not_available`; pela vitrine, 404 e "Este evento não está mais à venda.". A vitrine não o lista, e a página dele (`/events/{id}`, inclusive pelo link de "Meus ingressos") dá o 404 "Este evento não está à venda." da F05, sem mudança: o motivo aparece em "Meus ingressos" (A8).

**Concorrência**
- A12: O cancelamento trava o evento do dono (D4), confere o status e, na mesma transação, grava o status `cancelled` e muda os ingressos: um `UPDATE` de `confirmed` para `refunded` e um de `pending` para `cancelled` (arquitetura, A21). Assim, a compra que esperava a trava encontra o evento cancelado e dá 404; a que pegou a trava antes termina com o ingresso cancelado ou estornado (PRD A25). A edição, a publicação e o check-in que esperavam a trava também encontram o evento cancelado.
- A13: O cancelamento não toca nas cobranças. A resposta do gateway que vence depois é aplicada pelo worker com `WHERE status = 'pending'`, não muda nada e vai para o log como `payment ignored` (spec da F04, A13). Como o cancelamento não trava cobrança, a ordem das travas da arquitetura ("Concorrência") continua sem deadlock. A disputa pela trava dá 503, com a mensagem da arquitetura ("Erros").

**Outros**
- A14: Log do cancelamento, em `info`: `event cancelled`, com `eventId` e quantos ingressos foram estornados e cancelados. O cancelamento repetido (A4) não registra nada.
- A15: O README ganha, no "Mapa dos artefatos", os links dos PRs da wave paralela: F05, `https://github.com/fdalessio1150/6-mba-ia-catraca/pull/6`, e F06, `https://github.com/fdalessio1150/6-mba-ia-catraca/pull/7` (CA-36, PRD A6).
- A18: O C14 aceita qualquer proporção de compras aceitas e recusadas, então pode passar sem que as compras e o cancelamento se cruzem. Fica assim: a disputa é coberta pelos testes de `tests/feature/cancellation/contention.spec.ts` e, na contraprova de `avaliacoes/2026-12-18-162923-6e35bfc.md`, apareceu em 7 de 20 rodadas, sem nenhum ingresso `confirmed` ou `pending` no fim.

## Contexto
- **Cobre:** CA-29, CA-30, CA-36, CX-01, CX-08, CX-12, CX-14, CX-16; R02, R05 (cancelado tem zero vagas), R10 ("Evento cancelado"), R11, R13; PRD A22, A25; J3.8 (8a a 8e), J7.2d, J5.2a.
- **Provê:**
  - evento cancelado com ingressos estornados e cancelados → `events.status = 'cancelled'`, `tickets.status` `refunded` e `cancelled`, e `availableSeats` dando zero no cancelado (A9) → F08 (CX-18)
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - evento publicado → tabela `events` e tipo `Event` (spec da F03); o tipo ganha o status `cancelled`
  - edição de evento → `UpdateEventUseCase` (`app/sales/`, spec da F04) e as regras puras de `app/events/event.ts` (`editEvent`, `publishEvent`, `deleteDraft`), que passam a recusar o cancelado (A7); `lockOwned` (spec da F03)
  - página de gestão do evento → `GET /organizer/events/{id}`, `sendManageEventPage` e `manage-event.ejs` (spec da F03), com a seção nova de cancelamento, numa parte própria, como a do check-in
  - ingresso com código e status → `TicketRepository` (spec da F04), com um método novo para os ingressos do evento cancelado; a consulta `GET /api/partner/tickets/{ticketId}`, que mostra o status novo sem mudança
  - resposta do gateway → `ApplyDuePaymentUseCase` e o `UPDATE … WHERE status = 'pending'` (spec da F04), sem mudança (A13)
  - vitrine de eventos à venda → `GET /` e `GET /events/{id}` (spec da F05), sem mudança (A11)
  - Meus ingressos → `GET /my-tickets` e `ticket-status.ts` (spec da F05), com os rótulos novos e as linhas de A8
  - check-in de ingresso → `checkInOutcome`, `CheckInTicketUseCase` e o `?checked-in=` da página de gestão (spec da F06), com o resultado novo (A10) e a condição de A17
- **Jornadas:** J3.8, J7.2d, J5.2a
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** o botão e a confirmação do cancelamento, na página de gestão do evento.
- **Saída:** o evento cancelado e os ingressos dele estornados e cancelados; a página de gestão com o aviso.

### Cancelar
1. `GET /organizer/events/{id}` (F03) mostra, no evento publicado, a seção "Cancelar evento", com o link para a confirmação (A2).
2. `GET /organizer/events/{id}/cancellation` busca o evento do dono e mostra os dados salvos, o aviso e o botão.
   2a. Não é dele, inexistente ou mal formado: 404, "Página não encontrada.".
   2b. Rascunho ou já cancelado: 303 para a gestão (A4).
3. `POST /organizer/events/{id}/cancellation` passa pela origem do envio e pela área do organizador.
   3a. Origem de outro site: 403 (arquitetura, A6).
   3b. Visitante, ou sessão vencida: 303 para `/login?next=…`; participante: 403 (spec da F02).
4. Chama `CancelEventUseCase` com o evento, o organizador e o sinal do prazo do pedido. Numa transação, ele trava o evento do dono (`lockOwned`).
   4a. Não achou: `EventNotFoundError`, 404, e nada muda.
   4b. A trava não veio a tempo: `ContentionError`, 503, e nada muda (A13).
5. Aplica `cancelEvent` ao evento travado.
   5a. Rascunho: `DraftCancellationError`, 422 com a página de gestão e a mensagem de A1.
   5b. Já cancelado: nada muda; segue para o passo 8 sem registrar o log (A4).
6. Grava o status `cancelled`.
7. Muda os ingressos do evento: confirmados para `refunded`, pendentes para `cancelled`; recusados ficam como estão. A transação fecha.
8. Registra o log (A14) e responde 303 para `/organizer/events/{id}?notice=cancelled` (A3).

### Depois do cancelamento
1. A página de gestão mostra o status "Cancelado", a mensagem de A7 no lugar da edição, sem os botões de publicar, excluir e cancelar, e a seção de check-in com o campo (A10).
2. Editar, publicar ou excluir, pelo envio direto: depois da trava, a regra pura recusa com `EventCancelledError`, 422 com a mensagem de A7, antes de olhar os campos.
3. Comprar, pela API ou pela vitrine: a regra "à venda" não acha o evento (A11).
4. Fazer o check-in: depois da trava, `checkInOutcome` dá "Evento cancelado" para ingresso do evento (A10).
5. A resposta do gateway vence: o worker não muda o ingresso, que já saiu de `pending` (A13).

## Matriz de decisão

| # | Situação | Quem | Evento | Ingressos do evento | Ação | Resultado |
|---|---|---|---|---|---|---|
| **Cancelar** | | | | | | |
| M1 | Abre a gestão | Dono | Publicado, antes ou depois do início | — | — | 200, com a seção "Cancelar evento" e o link para a confirmação |
| M2 | Abre a confirmação | Dono | Publicado | — | Nada | 200, os dados salvos, o aviso de A2 e o formulário; o evento continua publicado, na vitrine e na API |
| M3 | Confirma | Dono | Publicado que não começou | Confirmados, com e sem check-in; pendentes; recusados | Grava `cancelled`; confirmados → `refunded`, pendentes → `cancelled`, na mesma transação | 303 para a gestão com o aviso de A3; na API, os novos status já na primeira consulta, bem dentro dos 10 s; recusados continuam `declined` |
| M4 | Confirma | Dono | Publicado que já começou (PRD J3.8e) | Confirmados | Como M3 | Como M3 |
| M5 | Confirma, sem ingressos | Dono | Publicado | Nenhum | Grava `cancelled` | Como M3 |
| M6 | Confirma de novo, ou dois envios ao mesmo tempo; ou abre a confirmação | Dono | Cancelado | Já mudados | Nada | Envio: 303 para a gestão, com o aviso; abrir: 303 para a gestão. Nenhum status muda; um log só (A4) |
| M7 | Envia a confirmação direto; ou abre a confirmação | Dono | Rascunho | — | Nada | Envio: 422, a mensagem de A1; abrir: 303 para a gestão. O rascunho continua rascunho |
| **Efeitos fora da gestão** | | | | | | |
| M8 | Lista pela API; abre a vitrine | Parceiro; qualquer um | Cancelado | — | — | Não aparece |
| M9 | Compra pela API | Parceiro | Cancelado | — | Nada | 404 `{"error":"event_not_available"}` (A11) |
| M10 | Abre a página do evento; compra pela vitrine | Qualquer um; participante | Cancelado | — | Nada | Abrir: 404, "Este evento não está à venda.", sem nenhum dado; comprar: 404, "Este evento não está mais à venda." (A11) |
| M11 | Abre "Meus ingressos" | Participante que comprou | Cancelado | Um confirmado e um pendente, comprados pela vitrine | — | "Estornado" e "Cancelado", com os códigos, e nos dois "O evento foi cancelado." (A8) |
| M27 | Abre "Meus ingressos" | Participante que comprou | Cancelado | Um recusado, comprado pela vitrine | — | "Recusado", com o código, "O pagamento foi recusado." e, depois, "O evento foi cancelado." (A8) |
| M28 | Abre "Meus ingressos" | Participante que comprou | Publicado | Um recusado, comprado pela vitrine | — | "Recusado", com o código, e "O pagamento foi recusado.", sem "O evento foi cancelado." (A8) |
| M12 | Consulta pela API | Parceiro | Cancelado | Estornado que passou pelo check-in | — | `refunded`, `checkedIn` `true` (A16) |
| M13 | A resposta do gateway vence depois do cancelamento (final 0003) | Worker | Cancelado | Cancelado | Nada; cobrança processada | Continua `cancelled`; log `payment ignored` |
| M14 | Compras ao mesmo tempo que o cancelamento | Parceiro, participante; dono | Publicado, com vagas | — | Vale a ordem da trava (A12) | Cada compra dá 202 ou 303, ou 404; nenhum ingresso termina `confirmed`: cada um aceito fica `cancelled` ou `refunded`, também depois da resposta do gateway |
| **Depois do cancelamento** | | | | | | |
| M15 | Abre a gestão | Dono | Cancelado | — | — | 200, "Cancelado", a mensagem de A7 no lugar do formulário, sem os links de publicar, excluir e cancelar; a seção de check-in com o campo `code` (A10); `?notice=cancelled` mostra o aviso de A3, e `?checked-in=` não mostra resultado (A17) |
| M16 | Edita, publica ou exclui pelo envio direto, com campos válidos ou não | Dono | Cancelado, antes ou depois do início | — | Nada | 422, a mensagem de A7, sem mensagem de campo; o evento continua cancelado e com os mesmos dados |
| M17 | Edita ao mesmo tempo que o cancelamento | Dono, em duas abas | Publicado | — | Vale o primeiro a pegar a trava | A edição grava e o cancelamento vem depois, ou a edição dá 422 com a mensagem de A7; nunca um evento cancelado com os dados mudados depois |
| M18 | Abre "Meus eventos" | Dono | Cancelado | — | — | O evento com "Cancelado" |
| **Check-in (R10)** | | | | | | |
| M19 | Código de ingresso do evento | Dono | Cancelado | Estornado, com ou sem check-in; cancelado; recusado | Nada | 422, "Evento cancelado" (A10) |
| M20 | Código de outro evento, ou que não existe (`ZZZZZZZZ`) | Dono | Cancelado | — | Nada | 422, "Ingresso inválido para este evento" |
| **Acesso** | | | | | | |
| M21 | Abre a confirmação ou envia o cancelamento | Outro organizador; id inexistente ou mal formado | Publicado | Confirmados | Nada | 404, "Página não encontrada.", sem nenhum dado; o evento continua publicado e os ingressos, confirmados |
| M22 | Os mesmos | Participante; visitante | Publicado | — | Nada | Participante: 403, "Esta área é só para organizadores."; visitante: 303 para `/login?next=…`; o evento continua publicado |
| M23 | O envio com `Origin` de outro site | Qualquer um | Publicado | — | Nada | 403, "Envio recusado: o formulário não veio de uma página da Catraca." |
| M24 | O envio com a trava do evento presa além de 5 s | Dono | Publicado | Confirmados | Desfaz | 503, a mensagem de disputa; o evento continua publicado e os ingressos, confirmados |
| **Entrega e harness** | | | | | | |
| M25 | Abre o `README.md` | — | — | — | — | O "Mapa dos artefatos" tem os links dos PRs #6 (F05) e #7 (F06) (A15) |
| M26 | `gates` num clone limpo | — | — | — | Roda também os testes da F07 | Sai 0 |

Cada linha é um caso de teste. A matriz passa das ~15 linhas porque o cancelamento muda o comportamento de quatro features (venda, vitrine, check-in e edição), e cada uma precisa da própria linha; dividir separaria o cancelamento do efeito que o define (R11). Só os gates provam M17, M24 e as rodadas repetidas de M14. M13 com a demora do modo padrão, só o contrato prova; os gates usam o fator de A11 da spec da F04.

## Regras desta feature

## Decisões técnicas

### Código
- **`app/events/event.ts`:** `EventStatus` ganha `cancelled`. A regra pura `cancelEvent(event)`: do publicado, devolve o evento cancelado; do cancelado, devolve `undefined` ("nada a fazer", A4); do rascunho, lança `DraftCancellationError`. `editEvent`, `publishEvent` e `deleteDraft` lançam `EventCancelledError` antes de tudo (A7). `closedForEditing` passa a valer também para o cancelado, que a página usa para esconder o formulário.
- **`app/events/errors.ts`:** `EventCancelledError` e `DraftCancellationError`, as duas `rule-violated`.
- **`app/sales/cancel-event.usecase.ts`:** `CancelEventUseCase.execute({ eventId, organizerId, signal })` → `{ cancelled: boolean, refunded: number, cancelledTickets: number }`; `cancelled` é `false` no cancelamento repetido. É de Vendas porque cruza os dois contextos (arquitetura, "Dependência entre contextos"). Lança `EventNotFoundError`, `DraftCancellationError` e o que vier da trava.
- **`TicketRepository.settleCancelledEvent(eventId)`:** os dois `UPDATE` de A12, na transação aberta; devolve quantos mudaram em cada um. O falso em memória faz o mesmo.
- **`app/sales/ticket.ts`:** `TicketStatus` ganha `cancelled` e `refunded`; `availableSeats` passa a receber o evento, e dá zero no cancelado (A9).
- **`app/sales/check-in.ts`:** `CheckInOutcome` ganha `event_cancelled`, e `checkInOutcome(ticket, event)` o devolve na segunda posição (A10); o caso de uso já tem o evento travado e o passa.
- **`in/http/pages/events/`:** `cancel-event.handler.ts` (`GET` e `POST …/cancellation`), com a view `cancel-event.ejs`; o aviso `cancelled` no mapa de `?notice=`; o rótulo "Cancelado" no mapa de status. Os handlers da edição, da publicação e da exclusão tratam `EventCancelledError` como recusa no topo da página.
- **Página de gestão:** a seção "Cancelar evento" numa parte própria, `cancel-event-section.ejs`, incluída no fim de `manage-event.ejs`, só no publicado. A seção de check-in aparece também no cancelado (A10). O `show` de `ManageEventHandler` só aceita `?notice=cancelled` no cancelado (A3) e só mostra o `?checked-in=` de ingresso confirmado (A17).
- **`in/http/pages/sales/`:** `ticket-status.ts` com "Cancelado" e "Estornado"; `check-in.model.ts` com "Evento cancelado"; `my-tickets.ejs` com a linha "O evento foi cancelado." no estornado e no cancelado (A8).
- **`main.ts`:** o caso de uso no bloco de Vendas e as duas rotas na área do organizador.
- **Testes:**
  - Por HTTP em `tests/feature/cancellation/`, com ingressos da API (`tests/_shared/partner-api.ts`) e da vitrine (`tests/_shared/showcase.ts`).
  - Resposta depois do cancelamento (M13): final 0003, cancelado antes do piso de 3 s dos gates (spec da F04, A11; arquitetura, A8). O teste espera, pelo banco dos gates, a cobrança ficar processada (`processed_at` preenchido) e só então confere que o ingresso continua `cancelled`: consultar só depois de um tempo passaria mesmo que a resposta ainda não tivesse chegado.
  - `availableSeats` e `checkInOutcome` mudam de assinatura: os testes unitários existentes passam a chamada nova, com os mesmos asserts.
  - Compra × cancelamento (M14): 10 rodadas, cada uma num evento novo de lotação 10, com 10 compras pela API e o cancelamento ao mesmo tempo; nenhum ingresso `confirmed` depois da resposta do gateway.
  - Edição × cancelamento (M17): 10 rodadas.
  - Disputa pela trava (M24): o utilitário de `tests/_shared/event-lock.ts`.
  - Unitários: `cancelEvent`, a ordem das recusas de `editEvent`, `publishEvent` e `deleteDraft`, `availableSeats` do cancelado, `checkInOutcome` com o cancelado e o caso de uso com os falsos.

### Interfaces

| Rota | Quem | Respostas |
|---|---|---|
| `GET /organizer/events/{id}` (F03) | Organizador dono | 200, com a seção de cancelamento no publicado (M1); cancelado, M15; com `?notice=cancelled`, o aviso de A3 |
| `GET /organizer/events/{id}/cancellation` | Organizador dono | 200 (M2); rascunho ou cancelado, 303 para a gestão (M6, M7); outro organizador, id inexistente ou mal formado: 404 (M21) |
| `POST /organizer/events/{id}/cancellation`, sem campos | Organizador dono | 303 (M3 a M6); 422 (M7); 404 (M21); 503 (M24). Participante: 403; visitante: 303 para a entrada (M22); origem alheia: 403 (M23) |
| `POST /organizer/events/{id}`, `…/publication`, `…/deletion` (F03) | Organizador dono | Mais M16 no cancelado |
| `POST /organizer/events/{id}/check-ins` (F06) | Organizador dono | Mais M19 e M20 no cancelado |
| `GET /api/partner/tickets/{ticketId}` (F04) | Parceiro com a chave | `status` também `cancelled` e `refunded` (M12) |
| `GET /my-tickets` (F05) | Participante | Os rótulos novos (M11) e o motivo do recusado (M27, M28) |

- O caso de uso para a F08: nenhum novo. O painel lê o status do evento e conta os ingressos por status; `availableSeats` já dá zero no cancelado (A9).

### Dados

Uma migração, `…_event_cancellation.sql`, que troca duas restrições `check` (no PostgreSQL, a de coluna se chama `<tabela>_<coluna>_check`):
- `events.status`: `draft`, `published` ou `cancelled`.
- `tickets.status`: `pending`, `confirmed`, `declined`, `cancelled` ou `refunded`.

Nenhuma coluna nem índice novo: o `UPDATE` dos ingressos usa o índice de `tickets.event_id` (spec da F04).
