# Plano — F05 Vitrine e Meus ingressos

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro. O C04, por exemplo, confere a vitrine e a página do evento, e por isso fecha na T02; o C14 e o C16 conferem "Meus ingressos" vazio, e fecham na T04.
- A2: Os gates rodam no fim de toda etapa. A M25 e o item "Gates" ficam na T01, onde nascem os testes de `tests/feature/showcase/`.
- A3: A T02 já mostra ao participante o campo do cartão (A8 da spec) e o botão "Comprar", num formulário que aponta para a rota da T03. Até a T03, o envio dá 404 na branch. O C07 e a M5 conferem a página, e não a compra.
- A4: A T01 apaga `pages/home/` e `home.ejs`, mantendo o título e os links do cabeçalho (spec A17). A T04 troca o conteúdo de `my-tickets.ejs`, mantendo o título e o `<h1>`.
- A5: A migração do índice de `tickets (account_id, created_at)` nasce na T04, com a consulta que a usa.
- A6: Wave paralela com a F06: worktree `../6-mba-ia-catraca-F05`, com `CATRACA_PORT` próprio (AGENTS.md, "Mais de um checkout"). No `TicketRepository`, no falso dele, no `ticket.pg.ts` e no `main.ts`, só acréscimos (spec, "Wave paralela"). Os commits alternam com os da F06 (`fases/implementar.md`, "Wave em paralelo").
- A7: O script da compra (T05) e a disputa (T06) são etapas próprias: a T02 e a T03 já são as maiores, o script tem teste unitário próprio, e a disputa quase não tem código novo, porque a trava e o 503 vêm da F04.
- A8: Autorizados para a F05: o commit deste plano na `main`, a branch na worktree e um commit por etapa. Push e PR dependem do usuário.

## Etapas

- **Branch:** `feat/F05-vitrine-meus-ingressos` (wave 5, paralela à F06)
- **Parte de:** `main` com F01 a F04 concluídas, sem a F06

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Vitrine: `showcase.handler.ts` e `showcase.ejs` em `GET /`, no lugar de `pages/home/` (A4 deste plano), com `ListEventsOnSaleUseCase`; nome com link, data, local e preço na ordem de A2; vazia (A15 da spec, com lista vazia no unitário); esgotado com "Ingressos esgotados"; primeiros testes em `tests/feature/showcase/` | M1, M2, M3, M4 (vitrine), M25 | Gates, C01, C02, C03 | — | feita |
| T02 | Página do evento: `findOnSale` com a regra "à venda" de `listOnSale`, `GetEventOnSaleUseCase` (id fora do formato sem ir ao banco), `show-event.handler.ts` e `event.ejs` com a primeira situação de A3 (esgotado, visitante com `next`, organizador, participante com o campo e o botão, A3 deste plano); 404 de A5 sem dado do evento; `next` nos links do cabeçalho | M4 (página), M5 (sem o script), M6, M7, M8, M9 | C04, C06, C07, C08, C09 | T01 | feita |
| T03 | Comprar: `purchase-ticket.model.ts` com a regra `cardNumber` de `app/sales/`, `purchase-ticket.handler.ts` na área do participante, recusas na ordem de A6 (cartão inválido com a página e o campo vazio; `EventNotAvailableError` 404; `SoldOutError` 422 com "Ingressos esgotados"), `PurchaseTicketUseCase` com `buyer: { accountId }` e `requestDeadline`, log de A11, 303 para `/my-tickets?ticket=`; `tests/_shared/showcase.ts` para a F07 e a F08 | M10, M11, M12, M13, M14, M15 | C10, C15, C17, C18 | T02 | feita |
| T04 | Meus ingressos: `listByAccount` com o `join` em `events` e a ordem de A12, migração do índice (A5 deste plano), `ListMyTicketsUseCase`, `my-tickets.handler.ts` e `my-tickets.ejs` com evento (link), data, rótulo de `ticket-status.ts`, código, aviso do pendente (A4 da spec), lista vazia e destaque de `?ticket=` (A10); pagamento visto na página (pendente pelo final lento, spec "Testes") | M19, M20, M21, M22, M23, M24 | C11, C12, C13, C14, C16, C20, C21 | T03 | feita |
| T05 | Script da compra: `browser/masks/card-mask.ts`, função pura com teste unitário (A8), e `browser/purchase-form.ts`, com a máscara no campo e o botão desabilitado com "Processando…" (A9), servidos em `/assets/` e incluídos na página do participante | M5 (o script) | C05 | T02 | feita |
| T06 | Disputa: rajada mista vitrine × API em 5 rodadas (spec, "Testes"), o mesmo envio duas vezes com 2 vagas, e a trava do evento presa por `holdEventLock` dando 503 sem ingresso | M16, M17, M18 | C19 | T03 | feita |

## Notas

- `pages/sales/event-on-sale.model.ts` tem `eventOnSaleView` (caminho `/events/{id}`, nome, data, local, preço e `soldOut`), para a página do evento usar o mesmo formato da vitrine.
- O knip recusa export sem uso: um auxiliar só é exportado na etapa que o usa de fora (`eventOnSalePath` ainda é interno).
- Nos gates, a vitrine traz os eventos de todos os testes que rodam juntos: o teste confere pelo cartão do evento (o `<li>` com o link dele) e usa nomes com final único.
- A página do evento é `show-event.handler.ts` com `event.ejs`, que recebe `event` (`eventOnSaleView`), `purchase` (`purchaseArea`, de `event-on-sale.model.ts`, na ordem de A3) e `nextQuery`; o formulário do participante já envia para `/events/{id}/purchases`. A T03 acrescenta a ela o erro do campo e os 422.
- O 404 de A5 é o `error.ejs` com `notOnSaleMessage`, mandado pelo handler ao pegar `EventNotAvailableError`; o tratador central daria "Página não encontrada.". A mensagem da compra ("não está mais à venda") é outra.
- `readEventOnSaleId` passa o id como veio, e o `GetEventOnSaleUseCase` recusa o que está fora do formato antes do banco; `findOnSale` está no fim do `EventRepository`, do `event.pg.ts` e do falso (com `foundOnSale`).
- `eventPageView` e `notOnSalePageView` (`event-on-sale.model.ts`) montam o `event.ejs` e o 404 sem dado do evento, para a página e para as recusas da compra; a recusa passa `cardError` ou `soldOut` (forçado, A7), e `purchaseArea` é interno.
- O handler da compra pela vitrine é `PurchaseTicketPageHandler`, porque `PurchaseTicketHandler` é o da API; ele usa o `GetEventOnSaleUseCase` para montar a página da recusa.
- `tests/_shared/showcase.ts`: `purchaseOnShowcase(browser, eventId, card?)` envia com o `Referer` da página (final 0001 por padrão), e `purchaseOnShowcaseOk` devolve o `ticketId` do redirecionamento.
- `TicketRepository.listByAccount` devolve `TicketOfAccount` (`ticket.repository.ts`: o ingresso e `{ id, name, startsAt }` do evento), em `created_at desc, id`; o falso devolve o que o teste põe em `ofAccounts`, filtrado pela conta. O índice é `20261215190000_tickets_account_index.sql`.
- "Meus ingressos" é `my-tickets.model.ts` (`myTicketsView`, `readHighlightedTicket`) com `ticket-status.ts`; cada ingresso é um `<li>` de `.cards`, e o destacado tem `class="highlight"` e "Compra recebida."; `eventOnSalePath` agora é exportado.
- Nos testes, o código do ingresso vem da consulta da API, e o cartão de final 0003 mantém o ingresso pendente enquanto a página é aberta.
- A corrida do log da F04 foi corrigida em `fix/F04-teste-log-worker`, mesclada na branch.
- O script da compra está no `event.ejs`, só no ramo do participante (também na recusa do cartão). `card-mask.ts` tem `maskCard` e `insertIntoCard`: o colado com espaço entra pelo script no `beforeinput`, porque o `maxlength="16"` cortaria antes da máscara.
- `tests/feature/assets.spec.ts` confere cada script de `/assets/` com `expectPublicScript(caminho, imports)`: script novo ganha uma linha ali.
- A disputa da vitrine está em `tests/feature/showcase/contention.spec.ts`. A chave estrangeira de `tickets.event_id` também espera a trava do evento: comprar sem `lockOnSale` só reprova a rajada (M16); o 503 (M18) depende da tradução de `55P03` em `transaction-context.ts`.
