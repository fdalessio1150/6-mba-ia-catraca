# Plano — F06 Check-in

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro.
- A2: Os gates rodam no fim de toda etapa. A M18 e o item "Gates" ficam na T01, onde nascem os testes de `tests/feature/check-in/`.
- A3: A T01 já escreve `check-in.ts` inteiro (`ticketCode` com a conversão e o formato, `checkInOutcome` na ordem de R10) e o caso de uso, com os unitários: são funções puras pequenas, e partir a ordem de R10 entre etapas só criaria código provisório. Os unitários de `ticketCode` (todas as linhas de M8 e M9) e de `checkInOutcome` (a ordem de R10) são escritos e vistos falhando na T01. As etapas seguintes acrescentam a resposta na página e os testes pela borda HTTP; o teste HTTP de M8, M9 e M11 pode passar de primeira, porque só confirma na borda a regra que a T01 já provou.
- A4: Até a T02, o handler responde aos resultados que não são "liberado" com 422 e a página de gestão sem a mensagem; a T02 acrescenta o resultado de A3 da spec.
- A5: A M10 fica na T01: a seção aparece no publicado antes e depois do início (A1 da spec), e o C10 só precisa de "Entrada liberada" e do formulário.
- A6: Wave paralela com a F05: worktree `../6-mba-ia-catraca-F06`, com `CATRACA_PORT` próprio (AGENTS.md, "Mais de um checkout"). No `TicketRepository`, no falso dele, no `ticket.pg.ts` e no `main.ts`, só acréscimos (spec, "Código"). Os commits alternam com os da F05 (`fases/implementar.md`, "Wave em paralelo").
- A7: O acesso (T04) é etapa própria: a T01 já é a maior, e a T04 é quase só teste, porque o acesso vem da área do organizador; separada, pode andar junto com a T02.
- A8: Autorizados para a F06: o commit deste plano na `main`, a branch na worktree e um commit por etapa. Push e PR dependem do usuário.

## Etapas

- **Branch:** `feat/F06-check-in` (wave 5, paralela à F05)
- **Parte de:** `main` com F01 a F04 concluídas, sem a F05

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Entrada liberada: `app/sales/check-in.ts` e `CheckInTicketUseCase`, com o `check-in-ticket.dto.ts` irmão e unitários (A3 deste plano); `findInEvent` e `markCheckedIn` no `TicketRepository`, no `ticket.pg.ts` e no falso; `check-in.handler.ts` com `POST …/check-ins` (303 para `?checked-in=`), `GET …/check-ins` (303) e o log de A12; a parte `check-in.ejs` em `manage-event.ejs` no publicado, antes e depois do início (A1, A2); `?checked-in=` no `show` com `GetTicketUseCase` (A4); primeiros testes em `tests/feature/check-in/` | M1, M10, M15, M16, M18 | Gates, C01, C02, C10 | — | feita |
| T02 | Recusas na página: `check-in.model.ts` com as mensagens de R10; o 422 com a página de gestão, a mensagem, a linha "Código:" e o campo com o que foi digitado (A3, A4 da spec); testes de já utilizado, pendente pelo final lento, recusado, inexistente e de outro evento, do mesmo organizador e de outro | M2, M4, M5, M6, M7 | C03, C04, C05, C06, C11, C12 | T01 | feita |
| T03 | Código como digitado: minúsculas e espaços nas pontas, formato recusado sem consultar o ingresso, HTML escapado, caractere de controle sem 500 (A6, A7 da spec); envio direto a um rascunho com a seção só com o resultado (M11) | M8, M9, M11 | C07, C08 | T02 | feita |
| T04 | Acesso: outro organizador 404 sem dado do evento, participante 403, visitante para a entrada, origem alheia 403, ingresso sem check-in em todos (A8 da spec) | M12, M13, M14 | C13, C14, C15, C16 | T01 | feita |
| T05 | Disputa: 10 rodadas de 5 envios simultâneos, exatamente um "Entrada liberada" por rodada; a trava do evento presa por `holdEventLock` dando 503 sem check-in (A9, A10 da spec) | M3, M17 | C09 | T02 | feita |

## Notas

- O formato do código vem de `codeAlphabet`, exportado de `app/sales/ticket.ts`; `check-in.ts` só o usa.
- A recusa passa `checkIn: submittedResult(outcome, code)` a `sendManageEventPage`: a mensagem de R10, o código por `convertTypedCode` (`app/sales/check-in.ts`, a mesma conversão do `ticketCode`) e o `value` do campo como foi digitado; `check-in.ejs` só põe o `value` quando não é vazio.
- A seção aparece com `checkIn.open` (`event-page.ts`): no publicado, e em qualquer evento quando há resultado (M11); o `?checked-in=` de um rascunho nunca dá resultado, porque rascunho não tem ingresso.
- `tests/feature/check-in/check-in.spec.ts` tem os utilitários `confirmedTicket`, `checkIn`, `checkInSection` e `checkedInOf`; `checkInSection` recorta `<section class="check-in">` da página.
- Nos testes HTTP, `expectRefusal` confere o 422 inteiro (mensagem, "Código:", `value`, `autofocus` e nenhuma outra mensagem de R10); o pendente usa o final 0003 e confere `pending` logo depois do check-in.
- Para rodar só os testes HTTP sem os gates inteiros: um script fora do repositório chama `startStack(gatesStack({ port, dbPort }))` de `scripts/lib.mjs`, e o Vitest roda com `GATES_PORT` e `GATES_DB_PORT`; `stopStack(gatesStack(), { wipeData: true })` derruba.
- O EJS escapa `"` como `&#34;`; o teste de HTML confere o escapado na linha "Código:" (já em maiúsculas) e no `value` (como digitado).
- Todo endereço novo de um evento entra em `addressesOf` de `tests/feature/events/access.spec.ts` (404 de outro organizador e de id inexistente, 403, entrada); o `GET …/check-ins` só redireciona depois de `ownedEvent`.
- Os testes de disputa (M3, M17) ficam em `tests/feature/check-in/contention.spec.ts`; com `findOwned` no lugar de `lockOwned` no caso de uso, os dois falham (no M3, os envios que perdem a corrida dão 500 do `markCheckedIn` sem linha).
