# Plano — F04 Venda pela API de parceiros

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro. O C01, por exemplo, percorre as três rotas e por isso fecha na T04, embora a chave venha na T01.
- A2: A migração cria as tabelas `tickets` e `charges` completas na T01, porque migração aplicada não se edita. A listagem já usa `occupiedSeats` contra a tabela vazia, e a M2 "com ingressos" fecha na T02.
- A3: Os gates rodam no fim de toda etapa. A M31 fica na T01 porque é ali que os testes da F04 passam a existir. O item "Gates" do contrato só fecha na T06, com o teste do CA-35.
- A4: O `setErrorHandler` da API nasce na T01, com qualquer erro virando 500 `internal_error` registrado como erro (spec A5), para a listagem não cair no tratador padrão do Fastify, que mostraria o texto do erro. A tradução por classe e a tabela do teste da arquitetura (spec A22) nascem na T02, com as primeiras classes de `app/sales/`. Cada etapa que cria uma classe de erro a põe na tabela, e o teste da arquitetura reprova se faltar.
- A5: A variável é criada na etapa que a usa: `PARTNER_API_KEY` na T01; `PAYMENT_DELAY_FACTOR` na T02, porque o gateway decide a hora da resposta na compra; `PAYMENT_WORKER_INTERVAL_MS` na T05.
- A6: A T07 move `UpdateEventUseCase` para `app/sales/` antes de a T08 ligar o sinal da Unit of Work aos handlers. Se a ordem se inverter, a T07 leva o sinal junto ao mover.
- A7: A T02 fica inteira: separar o 409 deixaria a branch vendendo acima da lotação entre duas etapas, e o gateway não sai dela, porque a cobrança é gravada na mesma transação do ingresso (D5).
- A8: Na branch, um commit com a spec, o contrato e os ajustes no PRD, na arquitetura e no `ESTADO.md`, mais o do plano e um por etapa, autorizados para a F04 inteira. Push e PR dependem do usuário.

## Etapas

- **Branch:** `feat/F04-venda-api-parceiros` (wave 4)
- **Parte de:** `main` com F01, F02 e F03 concluídas

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Listar com a chave: hook da chave antes do corpo (spec A1, A2), `PARTNER_API_KEY` fixa no `compose.yaml` e no README (A19), migração de `tickets` e `charges` (A2 deste plano), regra "à venda" em `listOnSale` (RN-05), `occupiedSeats`, `availableSeats` e `ListEventsOnSaleUseCase`, resposta e ordem de A7 e A8; tratador de erros da API só com o 500 (A4 deste plano) | M1 (listagem), M2, M3, M4, M31 | C03, C04, C26 | — | feita |
| T02 | Comprar: `PurchaseTicketUseCase` com `lockOnSale` e o comprador como e-mail ou conta (spec, "Comprador"; a API só usa o e-mail), vagas contadas com a trava, ingresso `pending` com id, código (A9) e preço atual (A16), cobrança decidida pelo gateway simulado (com teste unitário da tabela e do fator, A10, A11), log (A13); id de evento fora do formato (A6); tradução dos erros da API por classe e a tabela do teste da arquitetura (A4 deste plano); em `tests/_shared/`, compra pela API e limpeza na ordem cobranças, ingressos, eventos; rajada de 5 rodadas | M1 (compra), M2 (com ingressos), M5, M6, M8, M9, M10, M12 | C02, C05, C06, C07, C10, C11, C12 | T01 | feita |
| T03 | Corpo inválido: 422 para tudo de A3 (zod, `FST_ERR_CTP_*`, `Content-Type`, tamanho, JSON que não é objeto), conferido antes do evento; e-mail como veio (A4) | M7 | C08, C09 | T02 | feita |
| T04 | Consultar o ingresso: `GetTicketUseCase`, id fora do formato (A6), `checkedIn` de `checked_in_at` | M15, M16 | C01, C13, C14, C19 | T02 | feita |
| T05 | Worker aplica a resposta: `ApplyDuePaymentUseCase` com `SKIP LOCKED`, `lockForPayment` (A20) e `UPDATE … WHERE status = 'pending'`, `in/worker/` com `start()` e `stop()` no desligamento (A12), `PAYMENT_WORKER_INTERVAL_MS`, fator 0,1 no `compose.gates.yaml` (A11), logs (A13) | M11, M17, M18, M19, M20, M21, M24 | C15, C16, C17, C18, C27 | T02, T04 | feita |
| T06 | O pendente sobrevive: falha ao aplicar volta na varredura seguinte, com a trava presa em `tests/restart/` (A12); teste `CA-35` em `tests/restart/` | M22, M23 | Gates, C20 | T05 | feita |
| T07 | Edição com vagas ocupadas: `UpdateEventUseCase` em `app/sales/`, `CapacityBelowOccupiedError` no campo da lotação (A14), preço novo só para compras seguintes, disputa lotação × compra em 10 rodadas | M25, M26, M27, M28 | C21, C22, C23, C24 | T02 | feita |
| T08 | Disputa pela trava e prazo do pedido: `ContentionError` (`55P03`, `40P01`) com 503 e a mensagem de A15 nas páginas e 500 na API; Unit of Work com o sinal do pedido, ligada também aos handlers da F02 e da F03; `FST_ERR_HANDLER_TIMEOUT` → 500 (A5) | M13, M14, M29 | — | T02 | feita |
| T09 | Endereço fora das três rotas: `setNotFoundHandler` da API, `request.is404` antes do 422 (A21), endereço mal formado no `frameworkErrors` | M30 | C25 | T03 | a fazer |

## Notas

- T01: `deleteAccountWhenPassed` (`tests/_shared/accounts.ts`) já apaga cobranças, ingressos e eventos, nessa ordem, inclusive os ingressos da conta como compradora; a T02 só acrescenta a compra pela API.
- T01: a chamada à API nos testes é `callApi` (`tests/_shared/partner-api.ts`), com `key: undefined` para "sem chave"; `partnerKey` é o valor fixo do `compose.yaml`. O `fetch` apara os espaços das pontas do valor do cabeçalho, então o teste da chave errada usa um caractere a mais, e não um espaço.
- T01: `occupiedSeats` devolve um mapa só com os eventos que têm ocupadas; quem lê usa `?? 0`. A listagem ordena com `id collate "C"`, para o desempate ser o mesmo em qualquer banco e igual à ordem de texto do JavaScript.
- T01: a regra "à venda" é a constante `onSale` em `out/postgres/events/event.pg.ts`; a T02 a reaproveita em `lockOnSale`.
- T01: o plugin `partner-api.routes.ts` guarda hook da chave, tratador de erros (só o 500) e as rotas; as da T02 a T04 entram no mesmo `register`, com os handlers recebidos em `PartnerApiHandlers`.
- T02: a tabela de erros da API é `in/http/partner-api/api-errors.ts` (`apiErrorTable`); toda classe nova de um `errors.ts` entra nela, com o código do contrato ou `internal_error` explícito, senão `tests/architecture/error-translations.spec.ts` reprova.
- T02: o handler da compra já valida o corpo com o zod (`purchaseRequest`), mas o `ZodError` ainda sai como 500 no tratador; a T03 o traduz em 422 e põe os `FST_ERR_CTP_*` junto.
- T02: o gateway é `PaymentSimulatedGateway(config, random)`; o fator vem de `PAYMENT_DELAY_FACTOR` (1 no `compose.yaml`, 0,1 no `compose.gates.yaml`, sobre o serviço `app`). Os ingressos ficam `pending` até o worker da T05.
- T02: em `tests/_shared/partner-api.ts`, `purchase`, `purchaseOk` e `availableSeatsOf`; o falso de eventos guarda em `lockedOnSale` os ids pedidos a `lockOnSale`.
- T03: a tradução do corpo é só `translateApiError`: `ZodError` e cinco `FST_ERR_CTP_*` (corpo grande, JSON vazio ou quebrado, tipo de mídia, `Content-Length`) viram 422; os outros `FST_ERR_CTP_*` são erro de montagem e seguem 500. O 422 não vai ao log. A T09 ainda precisa pôr `request.is404` antes dessa tradução (spec A21). `callApi` aceita `contentType`.
- T04: `Ticket` ganhou `checkedInAt` (`null` até a F06) e `ticketId` (o formato, em `ticket.ts`); `TicketRepository.findById` lê de qualquer comprador, e o adaptador reconstrói o `buyer` pela coluna preenchida. `tests/feature/partner-api/ticket.spec.ts` insere por SQL o ingresso de conta e marca o `checked_in_at`, porque nenhuma rota faz isso antes da F05 e da F06; o código do ingresso inserido não pode ter 0, O, 1 ou I (o `check` recusa).
- T05: `ApplyDuePaymentUseCase.execute({ taken })` recebe o `Set` da varredura e nele anota a cobrança que pegou, antes de aplicar: se a transação desfaz, a anotação fica, e a mesma varredura não a pega de novo (A12). O resultado é `nothing-to-do`, `applied` ou `ignored`, e quem registra o log é o `PaymentWorker`.
- T05: o `PaymentWorker` captura só `Error` (o resto é relançado) e registra `payment not applied`. Se a falha vem antes de pegar uma cobrança (banco fora), a varredura acaba, em vez de girar sem parar. `stop()` não espera a pausa entre varreduras, só a varredura em andamento.
- T05: `lockNextDue` usa `now()` do banco, `order by respond_at, ticket_id` e `skip locked`; `markProcessed` e `changeStatus` seguem A20. Os testes `tests/feature/partner-api/payment.spec.ts` leem o log do app com `readLogs`: o pedido `GET` do ingresso também cita o id, e por isso o filtro é pela mensagem `payment …`. `tests/db/payment-lock.spec.ts` prova o `SKIP LOCKED` (M24) com uma conexão que segura a cobrança.
- T06: `tests/restart/payment-restart.spec.ts` tem os dois testes: o `CA-35` (compra com 0003, para só o app, espera a cobrança vencer com ele parado, sobe por `startStack` e espera `confirmed`) e o da trava presa (M22: uma conexão segura a linha do evento, a varredura falha com `lock timeout` depois de 5 s e a seguinte aplica quando ela solta). Sem código novo no produto: o worker da T05 já fazia as duas coisas; os dois testes falharam quando o worker passou a parar depois de um erro e quando `start()` deixou de varrer. A margem do `CA-35` é o piso de 3 s: a parada do app leva bem menos, e o teste confere no banco que a cobrança ainda não tinha sido respondida.
- T07: `UpdateEventUseCase` vive em `app/sales/` e recebe o `TicketRepository`; depois de `editEvent` (as recusas do evento e dos campos), conta `occupiedSeats([id])` e lança `CapacityBelowOccupiedError(occupied)`, que o handler da página põe no campo da lotação via `capacityBelowOccupied` (`event-form.model.ts`) e que entra na tabela da API como `internal_error`. O `main.ts` monta a edição na seção de Vendas. A edição ainda não recebe o sinal do pedido: é a T08.
- T07: `tests/db/payment-lock.spec.ts` (M24, da T05) era instável: as duas cobranças nasciam vencidas e o worker do app podia aplicar a `held` antes de a outra conexão travá-la. Agora a `held` nasce com `respond_at` daqui a 1 hora e só vence dentro da transação que a trava; depois do rollback, o teste a vence por fora. Os asserts são os mesmos.
- T08: o `request.signal` do Fastify aborta assim que o corpo é lido, e o timer do `handlerTimeout` é cancelado junto: no POST não há prazo do Fastify. O sinal que os handlers passam à Unit of Work é `requestDeadline(request)` (`in/http/deadline.ts`, `AbortSignal.timeout` com `request.routeOptions.handlerTimeout`); o `TimeoutError` dele é 503 nas páginas e `internal_error` na API. Quem usar a Unit of Work num handler novo passa o mesmo sinal.
- T08: `ContentionError` guarda o erro do banco em `cause`, e é por isso que o log do M22 ainda diz `lock timeout`. A tradução `55P03`/`40P01` é toda em `Db.query` (`out/postgres/transaction-context.ts`). `sendFailurePage` recebe o erro, e não o status, porque a mensagem da disputa depende da classe; `errorMessage` escolhe a mensagem.
- T08: `tests/_shared/event-lock.ts` (`holdEventLock`) segura a linha do evento por uma conexão própria; os testes M13 e M29 esperam os 5 s do `lock_timeout` de verdade, e soltam a trava antes de o teste acabar (a limpeza apaga o evento).
