# F08 — Painel do evento

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-31, CX-01, CX-09, CX-13, CX-15, CX-17 e CX-18 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F08 pode começar.

## Em aberto

## Assumido

**Os números**
- A1: O painel tem os seis números de R12, com os nomes e na ordem do rascunho: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados. Cada um aparece como rótulo seguido do valor. Inteiros com ponto de milhar ("1.000") e Receita em reais ("R$ 1.234,50"), como no resto da tela (spec da F03).
- A2: Recusados, e os pendentes que o cancelamento transformou em cancelados, não entram em nenhum número: R12 não os cita, e um sétimo número seria ir além do pedido.
- A3: Vagas disponíveis segue R05 ao pé da letra: só o evento cancelado dá zero. O publicado que já começou, que não vende mais (RN-05), continua mostrando a lotação menos as ocupadas.
- A4: O estornado que passou pelo check-in sai de Check-ins, porque só confirmados contam (R12, PRD J3.8c), mesmo com `checkedIn` `true` na API (spec da F07, A16).

**A página**
- A5: O painel é só leitura, sem rota própria: faz parte da página de gestão e muda ao recarregar (PRD J3.7). Sem atualização automática (fora de escopo).
- A6: Toda resposta que mostra a página de gestão traz o painel com os números do momento, inclusive as recusas com 422 (edição, publicação, exclusão, cancelamento e check-in).
- A7: Se a leitura do painel falha, a página inteira falha com o erro padrão da arquitetura ("Erros"). Mostrar a página sem os números, ou com zeros, esconderia o problema.

**Consistência**
- A8: Os seis números saem de uma consulta só, que lê também a lotação e o status do evento: a conta fecha entre eles mesmo com compras ou o cancelamento acontecendo na hora. A leitura não trava o evento, para abrir a página não entrar na fila das compras (D4). Os dados no topo da página vêm de outra leitura e podem estar um instante atrás do painel; recarregar resolve.

## Contexto
- **Cobre:** CA-31, CX-01, CX-09, CX-13, CX-15, CX-17, CX-18; R03 (o preço de cada compra), R04 (o painel na página de gestão), R05, R11, R12, R13; J3.7 (7a), J3.4c, J3.8c.
- **Provê:** —
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - página de gestão do evento → `GET /organizer/events/{id}`, `sendManageEventPage` e `manage-event.ejs`, e `EventRepository.findOwned`, que só acha o evento do dono (spec da F03)
  - ingresso com código e status → `tickets.status` e `TicketRepository`, com um método novo, `salesOf` (spec da F04)
  - vagas disponíveis → `availableSeats` (`app/sales/ticket.ts`) e a regra de vagas ocupadas do SQL de `occupiedSeats` (spec da F04), que dá zero no cancelado (spec da F07, A9)
  - valor pago na compra → `tickets.price_cents` (spec da F04)
  - compra pela vitrine → `POST /events/{id}/purchases`, que grava na mesma tabela (spec da F05)
  - check-in de ingresso → `tickets.checked_in_at` (spec da F06)
  - evento cancelado com ingressos estornados e cancelados → `events.status` `cancelled`, `tickets.status` `refunded` e `cancelled` (spec da F07)
- **Jornadas:** J3.7
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** qualquer pedido do organizador dono que responde com a página de gestão.
- **Saída:** a página de gestão com a seção "Painel" e os seis números.

1. `GET /organizer/events/{id}` passa pela área do organizador e busca o evento do dono, como hoje (spec da F03).
   1a. Visitante, ou sessão vencida: 303 para `/login?next=…`; participante: 403. Nada do evento é lido.
   1b. De outro organizador, inexistente ou mal formado: 404, "Página não encontrada.", sem nenhum número.
2. Ao montar a página, chama `GetDashboardUseCase` com o evento e o organizador.
   2a. O evento não é do organizador, ou o rascunho foi excluído nesse meio-tempo: `EventNotFoundError`, 404.
3. O caso de uso lê, numa consulta só, a lotação e o status do evento e as contagens dos ingressos dele (A8).
4. Calcula as vagas disponíveis com a regra de Vendas (`availableSeats`) e devolve os seis números.
5. A página mostra a seção "Painel", em qualquer status do evento (RN-06).
   5a. Envio recusado (422): o mesmo, com a mensagem da recusa (A6).

## Matriz de decisão

| # | Situação | Quem | Evento | Ingressos do evento | Painel ou resposta |
|---|---|---|---|---|---|
| **Números** | | | | | |
| M1 | Abre a gestão | Dono | Rascunho | Nenhum | Como M2: tudo zero e Vagas disponíveis igual à lotação |
| M2 | Abre a gestão | Dono | Publicado | Nenhum | Tudo zero, Receita R$ 0,00, Vagas disponíveis igual à lotação (J3.7a) |
| M3 | Vendas pela API | Dono | Publicado | Um confirmado, um pendente e um recusado | Confirmados 1, Pendentes 1; o recusado não conta e devolve a vaga; Receita só do confirmado |
| M4 | O preço e a lotação mudam entre as compras | Dono | Publicado | Confirmados antes e depois da mudança | Receita soma o preço de cada compra (R$ 100,00 + R$ 100,00 + R$ 150,00 = R$ 350,00); Vagas disponíveis segue a lotação nova |
| M5 | O preço muda com uma compra pendente, confirmada depois | Dono | Publicado | Um pendente que vira confirmado | Pendente não soma na Receita; confirmado, soma o preço antigo (J3.4c) |
| M6 | Vendas pelos dois canais | Dono | Publicado | Um confirmado da vitrine e um da API | Os dois contam igual: Confirmados 2, e a Receita soma os dois |
| M7 | Check-in feito | Dono | Publicado | Dois confirmados, um com check-in | Check-ins 1 e Confirmados 2; Receita e vagas não mudam; já na página que responde ao check-in |
| M8 | Evento cancelado | Dono | Cancelado | Confirmado com check-in, confirmado sem, pendente e recusado, antes do cancelamento | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados 2 |
| M9 | Outro evento do mesmo organizador tem vendas | Dono | Publicado | Nenhum neste | Como M2: cada painel conta só o próprio evento |
| M10 | Evento que já começou | Dono | Publicado | Um confirmado | Os números continuam, e Vagas disponíveis é a lotação menos as ocupadas (A3) |
| M11 | 30 compras simultâneas pela API | Dono | Publicado, lotação 5 | 5 aceitos, depois confirmados | Confirmados 5, Vagas disponíveis 0 (rascunho, passo 15) |
| M12 | Envio recusado na gestão (lotação abaixo das ocupadas; código de check-in inválido) | Dono | Publicado | Confirmados | 422 com a mensagem da recusa e o painel com os números do momento (A6) |
| M13 | Abre a gestão várias vezes durante compras e o cancelamento | Dono | Publicado, depois cancelado | Mudando | Em toda resposta a conta fecha: vagas = lotação − confirmados − pendentes, com Estornados 0, ou tudo zero menos Estornados (A8) |
| **Acesso** | | | | | |
| M14 | Abre o endereço da gestão | Outro organizador | Publicado | Confirmados | 404, sem nome nem número |
| M15 | Abre o endereço da gestão | Participante; visitante | Publicado | Confirmados | Participante: 403; visitante: 303 para a entrada; nos dois, sem nome nem número |
| **Harness** | | | | | |
| M16 | `gates` num clone limpo | — | — | Roda também os testes da F08 | Sai 0 |

Cada linha é um caso de teste. Só os gates provam M13.

## Regras desta feature

| ID | Regra | Exemplo |
|---|---|---|
| RN-06 | O painel aparece na página de gestão em qualquer status do evento, inclusive no rascunho (R12 não abre exceção, e R05 já dá o valor) | Rascunho com lotação 5 mostra Vagas disponíveis 5 e o resto zero |

## Decisões técnicas

### Código
- **`app/sales/ticket.repository.ts`:** método novo `salesOf(eventId)` → `EventSales` ou `undefined` se o evento não existe. `EventSales` traz `event` (`capacity` e `status`), `occupied`, `confirmed`, `pending`, `checkedIn`, `revenueCents` e `refunded`. Fica em Vendas porque é o dono das contagens (arquitetura, "Componentes").
- **`out/postgres/sales/ticket.pg.ts`:** um `select` de `events` com `left join` em `tickets` e um `count(…) filter (where …)` por número; a receita é `sum(price_cents)` dos confirmados. Evento sem ingresso devolve zeros. A condição de vaga ocupada (`pending` ou `confirmed`) vira uma constante do arquivo, usada por `occupiedSeats` e por `salesOf`: a regra de R05 continua num lugar só do SQL. `count` e `sum` chegam como texto e viram `Number`; com os limites de lotação e preço da spec da F03, a receita cabe exata.
- **`app/dashboard/`**, o contexto novo:
  - `dashboard.ts`: o tipo `Dashboard` (`confirmed`, `pending`, `checkedIn`, `availableSeats`, `revenueCents`, `refunded`) e a função pura `dashboardOf(sales)`, que usa `availableSeats` de Vendas.
  - `get-dashboard.usecase.ts`: `GetDashboardUseCase.execute({ eventId, organizerId })` → `{ dashboard }`. Confere o dono por `findOwned` antes de contar, e lança `EventNotFoundError` se não achar: quem chamar o caso de uso de outro lugar também não vê números alheios (R13).
- **`in/http/pages/events/event-page.ts`:** `sendManageEventPage` e `sendCancelledRefusal` viram métodos de uma classe, `ManageEventPage`, que recebe `GetDashboardUseCase` no construtor e lê o painel a cada envio da página. Os cinco handlers que mostram a página (gestão, publicação, exclusão, cancelamento e check-in) a recebem no construtor. Assim nenhum deles precisa lembrar de buscar os números, e o 422 sai com eles (A6).
- **Views:** `dashboard.ejs`, uma parte própria, incluída em `manage-event.ejs` em qualquer status (RN-06), depois da seção de check-in e antes de "Editar evento", para o campo do código continuar logo abaixo dos dados na porta (spec da F06, A1): `<section aria-labelledby>` com o título "Painel" e um `<dl>`, cada rótulo num `<dt>` e o valor no `<dd>`. Os valores são formatados em `in/http/pages/dashboard/dashboard.model.ts`, com `formatWholeNumber` e `formatMoney`.
- **`main.ts`:** o bloco do Painel vem depois dos repositórios de Eventos e de Vendas; os handlers que mostram a página de gestão são montados depois dele.
- **Testes:**
  - Por HTTP em `tests/feature/dashboard/`, com os utilitários de compra dos dois canais, de check-in e de cancelamento que já existem.
  - M5: o final 0003, com o preço mudado antes do piso de 3 s dos gates (arquitetura, A8).
  - M13: 5 rodadas; em cada uma, compras pela API e o cancelamento enquanto a página é aberta sem parar, conferindo a conta em toda resposta.
  - Unitários: `dashboardOf` (publicado, cancelado, sem vendas), o caso de uso (evento alheio não chega a contar) e o modelo da tela. O falso de `TicketRepository` devolve em `salesOf` o que o teste configura (arquitetura, "Testes").
  - Os testes unitários de handler que já existem passam a montar a `ManageEventPage`, com os mesmos asserts.

### Interfaces

Nenhuma rota nova.

| Rota | Quem | O que muda |
|---|---|---|
| `GET /organizer/events/{id}` (F03) | Organizador dono | A seção "Painel" (M1 a M11). Outro organizador: 404 (M14); participante: 403; visitante: 303 para a entrada (M15) |
| `POST /organizer/events/{id}`, `…/publication`, `…/deletion`, `…/cancellation`, `…/check-ins` (F03, F06, F07) | Organizador dono | O 422 traz a seção "Painel" (M12) |

### Dados

Nenhuma migração. A consulta acha os ingressos pelo índice de `tickets.event_id` (spec da F04).
