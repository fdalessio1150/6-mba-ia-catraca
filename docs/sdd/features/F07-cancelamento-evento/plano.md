# Plano — F07 Cancelamento de evento

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro.
- A2: Os gates rodam no fim de toda etapa. A M26 e o item "Gates" ficam na T01, onde nascem os testes de `tests/feature/cancellation/`.
- A3: A T01 já escreve as regras puras inteiras (`cancelEvent` com as três saídas, os status novos de `EventStatus` e `TicketStatus`) e a migração, com os unitários: partir `cancelEvent` entre etapas só criaria código provisório. A T02 acrescenta a resposta da borda HTTP ao rascunho e ao repetido; o teste HTTP pode passar de primeira, porque só confirma na borda a regra que a T01 já provou.
- A4: A M15 se divide: o aviso de `?notice=cancelled` nasce na T01 e passa a valer só no cancelado na T02; a T03 entrega a página sem edição nem botões; a T05, a seção de check-in no cancelado e o `?checked-in=` de A17 da spec.
- A5: A M8, a M9 e a M10 não pedem código: a regra "à venda" já exige `published` (A11 da spec). A T04 traz os testes delas, junto com `availableSeats(event)` (A9 da spec), que muda a assinatura e mantém os asserts dos unitários existentes.
- A6: A M13 (resposta do gateway depois do cancelamento) fica com a disputa, na T07: as duas esperam a cobrança processar pelo banco dos gates, e o teste de M14 usa o mesmo utilitário.
- A7: Sem wave paralela: a F07 é a única da wave 6, no checkout principal, com a porta padrão.
- A8: O acesso (T06) é etapa própria: é quase só teste, porque o acesso vem da área do organizador, e separado não se mistura com a correção de comportamento da T02.
- A9: O link dos PRs no README (M25, C26) entra na T02: é uma linha de documentação, e uma etapa só para ela seria cerimônia.
- A10: Autorizados para a F07: o commit deste plano na `main`, a branch e um commit por etapa. Push e PR dependem do usuário.
- A11: O que os verificadores exigem junto com o código, e por isso entra na etapa que cria o status ou o erro: todo status de `TicketStatus` com rótulo em `ticket-status.ts` (senão não compila), todo erro de `app/` com linha em `src/in/http/partner-api/api-errors.ts` (`tests/architecture/error-translations.spec.ts`) e o DTO irmão de cada caso de uso (`tests/architecture/source-conventions.spec.ts`).

## Etapas

- **Branch:** `feat/F07-cancelamento-evento` (wave 6)
- **Parte de:** `main` com F01 a F06 concluídas

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Cancelar o publicado: migração `…_event_cancellation.sql` (as duas `check`); `cancelEvent` com `DraftCancellationError` e os status novos, com unitários (A3 deste plano); os rótulos "Cancelado" e "Estornado" em `ticket-status.ts` e o `DraftCancellationError` em `api-errors.ts` como `internal_error` (A11 deste plano); `settleCancelledEvent` no `TicketRepository`, no `ticket.pg.ts` e no falso; `CancelEventUseCase` com `lockOwned`, o `cancel-event.dto.ts` irmão e unitários; `cancel-event.handler.ts` (`GET` e `POST …/cancellation`) e `cancel-event.ejs` com o aviso de A2; `cancel-event-section.ejs` em `manage-event.ejs` no publicado, antes e depois do início; `?notice=cancelled` e o rótulo "Cancelado" na gestão; log de A14; rotas e caso de uso no `main.ts`; primeiros testes em `tests/feature/cancellation/` | M1, M2, M3, M4, M5, M12, M26 | Gates, C01, C02, C03, C04, C06, C07 | — | feita |
| T02 | Repetido e rascunho: o cancelamento repetido com 303 e o aviso, sem log; a confirmação de rascunho ou cancelado com 303 para a gestão; o envio ao rascunho com 422 e a mensagem de A1; `?notice=cancelled` só no cancelado (A3, A4 da spec); README com os PRs #6 e #7 (A15) | M6, M7, M25 | C08, C09, C26 | T01 | feita |
| T03 | Cancelado não se altera: `EventCancelledError` antes de tudo em `editEvent`, `publishEvent` e `deleteDraft`, com unitários da ordem, e em `api-errors.ts` como `internal_error`; `closedForEditing` no cancelado; os handlers de edição, publicação e exclusão com a recusa no topo (422); a gestão com a mensagem de A7 no lugar do formulário e sem os botões; as confirmações de publicar e excluir levando à gestão; "Cancelado" em "Meus eventos" | M15 (sem o check-in), M16, M18 | C15, C16, C17, C18 | T01 | feita |
| T04 | Efeitos na venda e em Meus ingressos: `availableSeats(event)` com zero no cancelado (A9 da spec, A5 deste plano); `my-tickets.ejs` com "O evento foi cancelado." no estornado e no cancelado (A8); os rótulos, que já vêm da T01; testes de listagem, vitrine e compras recusadas | M8, M9, M10, M11 | C10, C11, C12, C13 | T01 | feita |
| T05 | Check-in no cancelado: `checkInOutcome(ticket, event)` com `event_cancelled` na segunda posição, unitários existentes com a chamada nova; "Evento cancelado" em `check-in.model.ts`; o log `event_cancelled`; a seção de check-in também no cancelado; `?checked-in=` só de ingresso confirmado (A10, A17 da spec) | M15 (o check-in), M19, M20 | C19, C20 | T01 | feita |
| T06 | Acesso: outro organizador, id inexistente ou mal formado 404 sem dado; participante 403; visitante para a entrada; origem alheia 403; o evento continua publicado e os ingressos, confirmados; os dois endereços novos em `addressesOf` de `tests/feature/events/access.spec.ts` | M21, M22, M23 | C21, C22, C23, C24, C25 | T01 | feita |
| T07 | Disputa e resposta tardia: final 0003 cancelado antes do piso, esperando `processed_at` pelo banco dos gates (A6); 10 rodadas de compras × cancelamento, nenhum `confirmed` depois da resposta; 10 rodadas de edição × cancelamento; a trava presa por `holdEventLock` dando 503 sem mudar nada | M13, M14, M17, M24 | C05, C14 | T03 | feita |
| T08 | Corrigir o achado 2 de `avaliacoes/2026-12-18-160717-924e2b2.md`: em "Meus ingressos", o recusado mostra "O pagamento foi recusado." sempre e, no evento cancelado, também "O evento foi cancelado.", nessa ordem (`my-tickets.model.ts`, `my-tickets.ejs`), com teste que falha antes; os asserts de `my-tickets.model.spec.ts` e `cancelled-event-sales.spec.ts` que exigem o recusado sem a linha do cancelamento mudam com A8 da spec | M27, M28 | C27 | T04 | a fazer |

## Notas

- `confirmedTicket(eventId)`, em `tests/_shared/partner-api.ts`, compra pela API e espera o confirmado; o final 0003 fica pendente ao menos 3 s nos gates, o bastante para cancelar antes.
- `waitForStatus` só espera `confirmed` e `declined`: depois do cancelamento o status já é o novo na primeira consulta, e basta `ticketStatusOf`.
- `publishedEvent` e `cancelledEvent`, em `tests/_shared/events.ts`, criam o evento já nesse estado.
- No 422 do cancelado, a mensagem de A7 aparece duas vezes: no topo, como recusa, e no lugar do formulário.
- Para provar que algo não foi para o log, o teste espera a linha de uma ação posterior e só então conta: o log do container mantém a ordem (`cancellationLogs`, em `cancel-event.spec.ts`).
- `waitForProcessed` e `workerLogs`, em `tests/_shared/worker.ts`, esperam a cobrança processada e leem o log do worker sobre um ingresso.
