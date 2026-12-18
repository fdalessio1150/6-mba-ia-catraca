# F06 — Check-in

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-28, CX-01, CX-07 e CX-11 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F06 pode começar.

## Em aberto

## Assumido

**Página**
- A1: A seção "Check-in" fica na página de gestão, logo depois dos dados salvos e antes de "Editar evento": é o que se usa na porta. Ela aparece no evento publicado, antes e depois do início (PRD A23); no evento que já começou, a página mostra o check-in e, no lugar da edição, a mensagem da F03 (spec da F03, A26). No rascunho não aparece, porque rascunho não tem ingresso; o envio direto a um rascunho segue R10 e dá "Ingresso inválido para este evento", e a resposta 422 mostra a seção só com esse resultado e o campo (M11). O evento cancelado é da F07 (CX-16).
- A2: Um campo, `code`, com o rótulo "Código do ingresso", `required`, `autocomplete="off"`, `autocapitalize="characters"` e `spellcheck="false"`, e o botão "Fazer check-in". Sem `maxlength` nem `pattern`, para colar o código com espaços nas pontas; quem confere é o servidor. Quando a página mostra um resultado, o campo vem com `autofocus`, para o próximo código.
- A3: O resultado aparece na seção, acima do campo: a mensagem exata de R10 e, numa linha à parte, "Código: K7Q2M9XA", já em maiúsculas e sem os espaços; com o código vazio, essa linha não aparece. "Entrada liberada" usa o estilo de aviso (`role="status"`); as outras quatro, o de erro (`role="alert"`). O código digitado sai sempre escapado (arquitetura, "Páginas"). Nenhum outro dado do ingresso aparece (comprador, status, hora).
- A4: "Entrada liberada" responde 303 para a página de gestão, e as outras quatro respondem 422 com a página de gestão, a mensagem e o código digitado (arquitetura, "Páginas"): o F5 depois de "Entrada liberada" não reenvia o código, o que mostraria "Ingresso já utilizado" para quem acabou de entrar. O 303 vai para `/organizer/events/{id}?checked-in=<ticketId>`. A página mostra a mensagem só se esse ingresso é do evento e já passou pelo check-in, e o código vem do ingresso, e não do endereço: um endereço montado à mão não faz a página dizer "Entrada liberada" de um ingresso que não entrou. Id de outro evento, inexistente, mal formado ou de ingresso sem check-in é ignorado, sem aviso, como o `?ticket=` da F05 (spec da F05, A10). O F5 repete a mensagem, como o `?notice=` da F03. Na recusa, o 422 devolve o campo com o que foi digitado (arquitetura, "Páginas").
- A5: `GET /organizer/events/{id}/check-ins` redireciona, com 303, para a página de gestão: é o endereço do envio, e quem volta da entrada depois de a sessão vencer chega por ele (spec da F03, A13). Só o dono recebe o 303: de outro organizador, ou com id inexistente ou mal formado, dá 404, "Página não encontrada.", sem nenhum dado do evento, como os outros endereços do evento (R13; arquitetura, "Páginas"); participante e visitante seguem a área (A8).

**Código**
- A6: Antes de tudo, o código perde os espaços das pontas (qualquer espaço do Unicode, como `trim`) e as letras de `a` a `z` viram maiúsculas (PRD J3.6a; "Guardado por feature"). Outras letras não são convertidas: `ſ` não vira `S`, nem `ı` vira `I`. Espaço no meio não sai.
- A7: Toda tentativa recebe uma das cinco mensagens de R10. Código vazio, só com espaços, com espaço no meio, com tamanho diferente de 8, com caractere fora do alfabeto do código (spec da F04, A9: sem 0, O, 1 e I) ou com caractere de controle é "o código não existe": "Ingresso inválido para este evento", sem consultar o banco, porque o PostgreSQL recusa o caractere nulo e o pedido viraria 500. O `required` do campo já impede o vazio no navegador.

**Acesso e concorrência**
- A8: A ordem das recusas é a da área: origem do envio (arquitetura, A6), papel e sessão (spec da F02), evento do dono (404, R13) e só então o código. Evento de outro organizador dá 404 mesmo com um código válido dele, e nada muda no ingresso (CX-07).
- A9: O check-in trava o evento do dono (D4), procura o ingresso pelo código naquele evento, decide pela ordem de R10 e marca com `UPDATE … WHERE checked_in_at IS NULL AND status = 'confirmed'`. Com o evento travado, dois envios do mesmo código esperam um pelo outro, e o segundo já vê o check-in do primeiro: "Entrada liberada" uma vez só (PRD A24). A linha que não muda, com o evento travado, vira 500 (arquitetura, A20).
- A10: A trava presa além da espera de A16 da arquitetura dá 503 com a mensagem de disputa da arquitetura ("Erros"), que vale também para as operações do organizador; nada muda.
- A11: A hora do check-in é a do app, lida depois de pegar a trava, como nas outras operações (spec da F03, "Código").

**Outros**
- A12: Log de cada tentativa que chega ao código, em `info`: `check-in`, com `eventId`, o resultado (`allowed`, `invalid`, `not_confirmed`, `already_used`) e o `ticketId` quando o ingresso foi achado. Nunca o código digitado: um código válido é o que libera a entrada.
- A13: Na wave paralela, a avaliação roda numa worktree, com a porta de `CATRACA_PORT` (AGENTS.md); o contrato usa essa porta, e a 8081 quando ela não está definida (spec da F05, A18).
- A14: O ingresso comprado pela vitrine (F05) passa pelo mesmo caminho, porque a busca é pelo código no evento, sem olhar o canal. O contrato da F06 usa só compras pela API, para rodar sem a F05; a F08 confere os dois canais no painel.
- A15: O código digitado volta inteiro na resposta 422, sem limite próprio de tamanho: o teto é o do corpo do pedido, que dá 413 acima dele, e só o organizador dono chega ao envio (contraprova de `avaliacoes/2026-12-15-194002-61adf03.md`).
- A16: Caracteres de controle, inclusive o nulo, voltam no eco como foram digitados, com o escape do HTML: o navegador mostra o nulo como "�", não há injeção, e a mensagem continua a de A7 (mesma contraprova).

## Contexto
- **Cobre:** CA-28, CX-01, CX-07, CX-11; R04 (o check-in na página de gestão), R09, R10, R13; PRD A23, A24; J3.6a a 6c; o "Guardado por feature" da F06 (minúsculas e espaços nas pontas). "Evento cancelado", o segundo item de R10, entra com a F07 (CX-16).
- **Provê:**
  - check-in de ingresso → `POST /organizer/events/{id}/check-ins`, `CheckInTicketUseCase` e a regra pura `checkInOutcome` (`app/sales/check-in.ts`), que marca `tickets.checked_in_at` → F07 (acrescenta "Evento cancelado" na segunda posição da ordem de R10, CX-16), F08 (Check-ins conta os confirmados com `checked_in_at`, CX-17)
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - página de gestão do evento → `GET /organizer/events/{id}`, `manage-event.ejs`, `sendManageEventPage` e `GetEventUseCase`, e a trava do evento do dono, `lockOwned` (spec da F03)
  - ingresso com código e status → `TicketRepository` (spec da F04), com dois métodos novos, `findInEvent` e `markCheckedIn`; `GetTicketUseCase`, para a página depois do check-in (A4); a consulta da API, `GET /api/partner/tickets/{ticketId}`, que já mostra `checkedIn` a partir de `checked_in_at` (CX-11)
- **Jornadas:** J3.6, J4.3
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** o formulário de check-in na página de gestão do evento.
- **Saída:** o ingresso com `checked_in_at` preenchido, quando liberado; a página de gestão com a mensagem de R10.

### Mostrar o campo
1. `GET /organizer/events/{id}` (F03) mostra a seção "Check-in" no evento publicado (A1).
2. Com `?checked-in=<ticketId>`, chama `GetTicketUseCase` e mostra "Entrada liberada" e o código, se o ingresso é do evento e tem check-in (A4).
   2a. Qualquer outro caso: a página sem resultado.

### Fazer o check-in
1. `POST /organizer/events/{id}/check-ins` passa pela origem do envio e pela área do organizador.
   1a. Origem de outro site: 403 (arquitetura, A6).
   1b. Visitante, ou sessão vencida: 303 para `/login?next=<caminho do Referer>`; participante: 403 (spec da F02).
2. Chama `CheckInTicketUseCase` com o evento, o organizador, o código como veio e o sinal do prazo do pedido. Numa transação, ele trava o evento do dono (`lockOwned`).
   2a. Não achou: `EventNotFoundError`, 404, e nada muda.
3. Converte o código (A6).
   3a. Fora do formato: resultado "inválido", sem consultar o ingresso (A7).
4. Busca o ingresso pelo código, só naquele evento (`findInEvent`), e aplica `checkInOutcome`, na ordem de R10: não achou, inválido; não confirmado; já tem check-in, já utilizado; senão, liberado.
5. Liberado: `markCheckedIn(id, agora)`, com `WHERE checked_in_at IS NULL AND status = 'confirmed'`; a transação fecha.
   5a. A linha não mudou: erro inesperado, 500 (A9).
   5b. A trava não veio a tempo: `ContentionError`, 503 (A10).
6. Registra o log (A12) e responde: liberado, 303 para `/organizer/events/{id}?checked-in=<ticketId>`; os outros, 422 com a página de gestão (A4).

## Matriz de decisão

| # | Situação | Quem | Evento | Ingresso do código | Ação | Resultado |
|---|---|---|---|---|---|---|
| **Resultado (R10)** | | | | | | |
| M1 | Código exato | Dono | Publicado | Deste evento, confirmado, sem check-in | Marca o check-in | 303 para a gestão; "Entrada liberada" e o código; na API, `checkedIn` `true` |
| M2 | O mesmo código de novo | Dono | Publicado | Deste evento, confirmado, com check-in | Nada | 422, "Ingresso já utilizado"; a hora do check-in não muda |
| M3 | O mesmo código, em dois ou mais envios ao mesmo tempo | Dono | Publicado | Deste evento, confirmado, sem check-in | Marca uma vez | Exatamente um "Entrada liberada"; os outros, "Ingresso já utilizado" (PRD A24) |
| M4 | Código exato | Dono | Publicado | Deste evento, pendente, de qualquer canal | Nada | 422, "Ingresso não confirmado"; na API, `pending` e `checkedIn` `false` |
| M5 | Código exato | Dono | Publicado | Deste evento, recusado | Nada | 422, "Ingresso não confirmado" |
| M6 | Código bem formado que não existe (`ZZZZZZZZ`) | Dono | Publicado | — | Nada | 422, "Ingresso inválido para este evento" |
| M7 | Código exato | Dono | Publicado | De outro evento do mesmo organizador, ou de outro organizador, em qualquer situação: confirmado, pendente, recusado ou com check-in | Nada | 422, "Ingresso inválido para este evento", e não a mensagem do status ou do check-in, porque "de outro evento" vem primeiro em R10; o ingresso não muda |
| M8 | Vazio, só espaços, espaço no meio, tamanho diferente de 8, letra fora do alfabeto, caractere de controle, com HTML | Dono | Publicado | — | Nada, sem consultar o ingresso | 422, "Ingresso inválido para este evento"; o que foi digitado aparece como texto (A7) |
| M9 | Código em minúsculas, com espaços nas pontas | Dono | Publicado | Deste evento, em qualquer situação de M1 a M5 | Como o código exato | O mesmo resultado de M1 a M5; o código mostrado em maiúsculas, sem os espaços (A6) |
| M10 | Código exato | Dono | Publicado que já começou | Deste evento, confirmado, sem check-in | Marca o check-in | Como M1; a página mostra o check-in e, no lugar da edição, a mensagem da F03 (PRD A23) |
| M11 | Qualquer código, enviado direto | Dono | Rascunho | — | Nada | 422, "Ingresso inválido para este evento", na seção, que só aparece com esse resultado; aberta normalmente, a página do rascunho não mostra a seção (A1) |
| **Acesso** | | | | | | |
| M12 | Código válido de um ingresso confirmado do evento | Outro organizador | Publicado; ou id inexistente ou mal formado | — | Nada | 404, "Página não encontrada.", sem nenhum dado do evento; o ingresso continua sem check-in |
| M13 | O mesmo envio | Participante; visitante | Publicado | — | Nada | Participante: 403, "Esta área é só para organizadores."; visitante: 303 para `/login?next=…`; o ingresso continua sem check-in |
| M14 | O mesmo envio, com `Origin` de outro site | Qualquer um | Publicado | — | Nada | 403, "Envio recusado: o formulário não veio de uma página da Catraca." |
| M15 | Abre `?checked-in=` com id de outro evento, inexistente, mal formado ou de ingresso sem check-in | Dono | Publicado | — | — | 200, a página sem resultado (A4) |
| M16 | Abre `GET …/check-ins` | Dono; outro organizador | Publicado; ou id inexistente ou mal formado | — | — | Dono: 303 para a gestão; outro organizador, ou id inexistente ou mal formado: 404, "Página não encontrada.", sem nenhum dado do evento (A5) |
| **Concorrência** | | | | | | |
| M17 | A trava do evento presa além de 5 s | Dono | Publicado | Confirmado, sem check-in | Desfaz | 503, a mensagem de disputa; o ingresso continua sem check-in (A10) |
| **Harness** | | | | | | |
| M18 | `gates` num clone limpo | — | — | — | Roda também os testes da F06 | Sai 0 |

Cada linha é um caso de teste. A matriz passa das ~15 linhas porque R10 tem cinco resultados e cada um precisa da própria situação do ingresso; dividir separaria o acesso da operação que ele protege. Só os gates provam M17 e M3 com mais de dois envios.

## Regras desta feature

## Decisões técnicas

### Código
- **`app/sales/check-in.ts`:** `ticketCode`, a conversão e o formato do código (A6, A7), um zod que devolve o código convertido; o tipo `CheckInOutcome` (`allowed`, `invalid`, `not_confirmed`, `already_used`); e `checkInOutcome(ticket)`, a ordem de R10 como função pura, que recebe o ingresso achado ou `undefined`. A F07 acrescenta o evento cancelado na segunda posição. Arquivo próprio, e não `ticket.ts`, para a F05, na wave paralela, não disputar o mesmo arquivo.
- **`app/sales/check-in-ticket.usecase.ts`:** `CheckInTicketUseCase.execute({ eventId, organizerId, code, signal })` → `{ outcome, ticketId? }`. Os quatro resultados são o que o caso de uso devolve, e não erros: cada um é uma resposta normal da porta. Lança só `EventNotFoundError` (404) e o que vier da trava. Vendas usa Eventos pela trava do dono (arquitetura, "Dependência entre contextos").
- **`TicketRepository`:**
  - `findInEvent(eventId, code)`: o ingresso com esse código naquele evento, ou `undefined`. Uma busca só para "não existe" e "é de outro evento", que dão a mesma mensagem. Usa o índice único de `code`.
  - `markCheckedIn(id, at)`: `update tickets set checked_in_at = $2 where id = $1 and checked_in_at is null and status = 'confirmed'`; diz se a linha mudou (arquitetura, A20). O falso em memória reproduz a mesma condição.
- **`in/http/pages/sales/`:** `check-in.handler.ts` (`POST` e `GET …/check-ins`) e `check-in.model.ts`, com a mensagem de cada resultado, exatamente como em R10. O handler chama o caso de uso, registra o log (A12) e, na recusa, monta a página de gestão com `GetEventUseCase` e `sendManageEventPage`.
- **Página de gestão:** `sendManageEventPage` ganha o resultado do check-in, e `manage-event.ejs`, a seção de A1, numa parte própria, `check-in.ejs`, para a F07 e a F08 acrescentarem as suas seções sem mexer nela. O `show` de `ManageEventHandler` lê `?checked-in=` e chama `GetTicketUseCase` (A4).
- **`main.ts`:** um bloco novo no de Vendas e duas rotas na área do organizador (arquitetura, "Injeção de dependência"). Na wave paralela, a F05 mexe no mesmo `TicketRepository`, no falso, no `ticket.pg.ts` e no `main.ts`; os dois lados só acrescentam.
- **Testes:**
  - Por HTTP em `tests/feature/check-in/`, com ingressos comprados pela API (utilitário de `tests/_shared/partner-api.ts`), e a confirmação esperada pela consulta da API.
  - Pendente (M4): final lento, conferido logo depois da compra, porque o rápido responde em 0,2 a 0,4 s nos gates (spec da F04, A11).
  - Simultâneos (M3): 10 rodadas, cada uma com um ingresso confirmado novo e 5 envios ao mesmo tempo; exatamente um "Entrada liberada" por rodada.
  - Já começou (M10): evento com início a poucos segundos, comprado e confirmado antes do início, sem mexer no banco (arquitetura, A11).
  - Disputa pela trava (M17): o utilitário de `tests/_shared/event-lock.ts`.
  - Unitários: `checkInOutcome` e `ticketCode` (todas as linhas de M8 e M9), e o caso de uso com os falsos.

### Interfaces

| Rota | Quem | Respostas |
|---|---|---|
| `GET /organizer/events/{id}` (F03), com `?checked-in=` | Organizador dono | 200, com a seção de check-in no publicado (A1) e o resultado de A4 (M1, M15) |
| `POST /organizer/events/{id}/check-ins` (`code`) | Organizador dono | 303 (M1, M10); 422 (M2 a M9, M11); 404 (M12); 503 (M17). Participante: 403; visitante: 303 para a entrada (M13); origem alheia: 403 (M14) |
| `GET /organizer/events/{id}/check-ins` | Organizador dono | 303 para a gestão; outro organizador, id inexistente ou mal formado: 404 (M16) |

- Casos de uso para as próximas features: `CheckInTicketUseCase.execute({ eventId, organizerId, code, signal })` devolve `{ outcome, ticketId? }`, ou lança `EventNotFoundError`. A F07 acrescenta o resultado de evento cancelado.

### Dados

Nenhuma migração: `tickets.checked_in_at` (nulo até o check-in) e o índice único de `tickets.code` vêm da F04.
