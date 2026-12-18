# F05 — Vitrine e Meus ingressos

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-24 a CA-27, CX-01, CX-03, CX-06 e CX-10 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F05 pode começar.

## Em aberto

## Assumido

**Endereços e páginas**
- A1: A vitrine fica em `/` e troca a página provisória da F02. A página do evento fica em `/events/{id}`, pública. A compra é `POST /events/{id}/purchases`, na área do participante, que não tem prefixo (spec da F02). "Meus ingressos" continua em `/my-tickets`.
- A2: A vitrine mostra, de cada evento à venda, o nome, com link para a página dele, a data e a hora ("31/01/2099 às 21:00", spec da F03, A25), o local e o preço ("R$ 100,00"). Ordem: do início mais próximo ao mais distante, e depois pelo id (PRD A17, como a API). Traz os eventos de todos os organizadores. Não mostra quantas vagas restam (PRD, "Fora de escopo"). O evento esgotado continua na lista, com "Ingressos esgotados" (PRD J1.1b).
- A3: A página do evento mostra nome, data e hora, local e preço. No lugar da compra, a primeira situação verdadeira: esgotado, "Ingressos esgotados", para qualquer um; visitante, "Para comprar, entre ou crie uma conta.", com os links "Entrar" e "Criar conta", que levam `next` com o endereço do evento e não mostram o campo do cartão, para ninguém digitar o cartão à toa; organizador, "Só participantes compram ingressos." (PRD J2.4f); participante, o campo do cartão e o botão "Comprar". No cabeçalho, para o visitante, "Entrar" e "Criar conta" levam `next` com o endereço do evento (PRD A18).
- A4: Mensagens, que o rascunho não fixa: vitrine vazia, "Nenhum evento à venda no momento."; evento fora da venda, ao abrir, "Este evento não está à venda.", e ao comprar, "Este evento não está mais à venda." (PRD A14); cartão, "Informe os 16 números do cartão."; lista vazia, "Você ainda não comprou nenhum ingresso.", com link para a vitrine; depois da compra, "Compra recebida."; ingresso pendente, "Pagamento em análise. Recarregue a página para ver o resultado.".
- A5: Evento fora da venda (inexistente, id mal formado, rascunho e o publicado que já começou) dá 404 com a mensagem de A4, sem nenhum dado do evento: não dá para saber se ele existe (R13), e um caso só cobre tudo o que não está à venda (PRD J1.2a). O evento cancelado entra nesse caso com a F07, porque o "à venda" já exige `published`.

**Compra**
- A6: Ordem das recusas no envio: a área primeiro (visitante e sessão vencida vão à entrada; organizador, 403), depois o cartão, e o evento por último. O cartão inválido precisa da página do evento para mostrar o erro no campo; se o evento não está mais à venda, vale o 404 de A5, e se está esgotado, o 422 de A7, sem o campo, com o cartão inválido ou não: o estado do evento vem antes, porque corrigir o cartão não faria a compra passar.
- A7: Esgotado no envio: 422 com a página do evento e "Ingressos esgotados" no lugar da compra (R07, "como resposta à tentativa"). É o status das telas para recusa de formulário (arquitetura, "Páginas"), que o tratador já dá à categoria `conflict`.
- A8: O campo do cartão se chama `cardNumber`, com `inputmode="numeric"`, `autocomplete="cc-number"`, `pattern="\d{16}"`, `maxlength="16"` e `required`. A máscara tira tudo o que não é número e para em 16, inclusive no que é colado (`4000 0000 0000 0001` vira `4000000000000001`), sem agrupar os números. O servidor confere com a regra de `app/sales/` (F04): espaço ou traço também recusa, sem JavaScript. O cartão nunca volta preenchido (arquitetura, "Páginas").
- A9: Ao enviar, um script desabilita o botão e troca o texto para "Processando…" (PRD A15). Sem JavaScript, o clique duplo cria dois ingressos (spec da F04, A18).
- A10: A compra aceita vai, com 303, para `/my-tickets?ticket=<ticketId>`. O ingresso desse id, se for da própria conta, aparece em destaque, com "Compra recebida."; id de outro, inexistente ou mal formado é ignorado, sem aviso. O F5 repete o destaque. O aviso de pagamento em análise depende do status, e não do destaque: depois de confirmado, a página recarregada mostra "Confirmado".
- A11: Log da compra pela vitrine: `ticket purchased`, com `ticketId` e `eventId`, a mesma mensagem da API (spec da F04, A13). Nunca o cartão.

**Meus ingressos**
- A12: Cada ingresso mostra o nome do evento, com link para a página dele, a data e a hora, o status e o código. Ordem: do mais recente ao mais antigo, e depois pelo id (PRD A16). Não mostra o check-in (PRD A16) nem o preço. O link leva ao 404 de A5 quando o evento saiu da venda; com o evento à venda, é por ele que se compra de novo depois de uma recusa (PRD J7.2c).
- A13: Rótulos de status: "Pendente", "Confirmado" e "Recusado". "Cancelado" e "Estornado" entram com a F07.
- A14: Só os ingressos comprados pela conta (CX-03). Compra pela API com o mesmo e-mail não aparece (PRD J7.2e): o ingresso da API guarda o e-mail, e não a conta (spec da F04, "Comprador").

**Outros**
- A15: A vitrine vazia só se prova com o banco sem eventos à venda: no unitário, montando a página com lista vazia, e no contrato, logo depois de subir (arquitetura, A18).
- A16: A página do evento conta as vagas sem trava, porque só informa; quem decide é a compra, com o evento travado (D4).
- A17: A vitrine mantém o título "Catraca" e os links do cabeçalho sem `next`, e "Meus ingressos" mantém o título e o `<h1>` da página provisória. Assim, os testes da F02 sobre essas páginas continuam valendo sem mudança; só sai o texto "Em breve…", que nenhum teste confere.
- A18: Na wave paralela, a avaliação roda numa worktree, com a porta de `CATRACA_PORT` (AGENTS.md); o contrato usa essa porta, e a 8081 quando ela não está definida.
- A19: Com 30 compras simultâneas, a confirmação levou até 4,5 s, dentro dos 5 s de R08 (contraprova de `avaliacoes/2026-12-15-194616-3d7d5e8.md`). O contrato não pede essa carga; a verificação final da entrega confere o prazo de novo.

## Contexto
- **Cobre:** CA-24, CA-25, CA-26, CA-27, CX-01, CX-03, CX-06, CX-10; R02, R05, R06, R07, R08, R09; RN-05; PRD A5, A7, A14, A15, A16, A17, A18; o "Guardado por feature" da F05 (máscara do cartão).
- **Provê:**
  - vitrine de eventos à venda → `GET /` e `GET /events/{id}`, com `ListEventsOnSaleUseCase` (F04) e `GetEventOnSaleUseCase` → F07 (o evento cancelado sai da vitrine, CX-14)
  - Meus ingressos → `GET /my-tickets` e `ListMyTicketsUseCase`, com o rótulo de cada status em `in/http/pages/sales/` → F07 (estornado e cancelado, CX-14)
  - compra pela vitrine → `POST /events/{id}/purchases`, que grava o ingresso com `account_id` → F08 (conta no painel, CX-15)
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - participante logado → área do participante, `restrictToRole` e `requireUser(request)` (spec da F02, "Interfaces")
  - evento publicado → tabela `events` e tipo `Event` (spec da F03); a regra "à venda" do `EventRepository` (spec da F04), com um método novo para um evento (`findOnSale`)
  - compra de ingresso com vaga garantida → `PurchaseTicketUseCase.execute({ eventId, cardNumber, buyer: { accountId }, signal })` e a regra `cardNumber` de `app/sales/ticket.ts` (spec da F04)
  - ingresso com código e status → `TicketRepository` (spec da F04), com um método novo, `listByAccount`
  - vagas disponíveis → `ListEventsOnSaleUseCase`, `occupiedSeats` e `availableSeats` (spec da F04)
- **Jornadas:** J1.1–2, J2.3–5, J7.2
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** páginas e o formulário da compra no navegador.
- **Saída:** a vitrine, a página do evento e "Meus ingressos"; o ingresso pendente gravado, com a cobrança, pela compra da F04.

### Vitrine
1. `GET /` chama `ListEventsOnSaleUseCase` e mostra os eventos à venda (A2).
   1a. Nenhum: "Nenhum evento à venda no momento.".
   1b. Esgotado: o evento com "Ingressos esgotados".

### Página do evento
1. `GET /events/{id}` chama `GetEventOnSaleUseCase`: o evento à venda com esse id (`findOnSale`, a mesma regra "à venda") e as vagas disponíveis dele.
   1a. Fora da venda: 404, "Este evento não está à venda." (A5).
2. Mostra os dados e, no lugar da compra, a primeira situação verdadeira de A3.

### Comprar
1. `POST /events/{id}/purchases` passa pela área do participante.
   1a. Visitante, ou sessão vencida ou encerrada: 303 para `/login?next=/events/{id}`, o caminho do `Referer`; nada é gravado (spec da F02, M11).
   1b. Organizador: 403, "Esta área é só para participantes." (spec da F02, M13).
2. O modelo confere o cartão com a regra de `app/sales/`.
   2a. Inválido: busca o evento à venda; achou, 422 com a página do evento e a mensagem no campo; não achou, 404 de A5.
3. Chama `PurchaseTicketUseCase` com a conta do participante e o sinal do prazo do pedido (spec da F04, "Prazo do pedido").
   3a. `EventNotAvailableError`: 404, "Este evento não está mais à venda.".
   3b. `SoldOutError`: 422, a página do evento com "Ingressos esgotados" (A7).
   3c. `ContentionError`: 503, a mensagem de disputa (arquitetura, "Erros").
4. Registra o log (A11) e redireciona, com 303, para `/my-tickets?ticket=<ticketId>`.

### Meus ingressos
1. `GET /my-tickets`, na área do participante, chama `ListMyTicketsUseCase` com a conta: os ingressos dela, cada um com o nome e a data do evento (A12).
   1a. Nenhum: "Você ainda não comprou nenhum ingresso.".
2. Com `?ticket=` de um ingresso da lista, ele aparece em destaque, com "Compra recebida." (A10).
3. Pendente: "Pagamento em análise. Recarregue a página para ver o resultado.". O worker da F04 aplica a resposta, e o recarregar mostra o status novo.

## Matriz de decisão

| # | Situação | Quem | Evento | Ação | Resultado |
|---|---|---|---|---|---|
| **Vitrine** | | | | | |
| M1 | Abre a vitrine | Qualquer um | Publicados, de qualquer organizador, que não começaram | — | 200, cada um com nome (link), data, local e preço, na ordem de A2 |
| M2 | Abre a vitrine | Qualquer um | Rascunho; publicado que já começou (RN-05) | — | Não aparece |
| M3 | Abre a vitrine | Qualquer um | Nenhum à venda | — | 200, "Nenhum evento à venda no momento." |
| M4 | Abre a vitrine ou a página do evento | Qualquer um | À venda, com as vagas ocupadas por pendentes ou confirmados, de qualquer canal | — | O evento com "Ingressos esgotados"; na página, sem o campo do cartão |
| **Página do evento** | | | | | |
| M5 | Abre a página | Participante | À venda, com vaga | — | 200, os dados, o campo do cartão (A8) e "Comprar"; o script da compra na página |
| M6 | Abre a página | Visitante | À venda, com vaga | — | 200, os dados e "Para comprar, entre ou crie uma conta.", com os links de entrar e de criar conta (A3); sem o campo do cartão |
| M7 | Abre a página | Organizador | À venda, com vaga | — | 200, os dados e "Só participantes compram ingressos."; sem o campo |
| M8 | Abre a página | Qualquer um | Inexistente, id mal formado, rascunho, publicado que já começou | — | 404, "Este evento não está à venda.", sem nenhum dado (A5) |
| M9 | Entra ou cria conta pelo link da página | Visitante | À venda | Como F02-M1 e F02-M5 | 303 para a página do evento (PRD A18) |
| **Comprar** | | | | | |
| M10 | Cartão válido | Participante | À venda, com vaga | Grava o ingresso `pending`, da conta, e a cobrança | 303 para `/my-tickets?ticket=<id>`; a vaga ocupada também para a API |
| M11 | Cartão vazio, ausente, sem 16 dígitos, com espaço, traço ou letra | Participante | À venda, com vaga | Nada | 422, a página do evento com "Informe os 16 números do cartão." e o campo vazio |
| M12 | Cartão válido ou não | Participante | Deixou de estar à venda, inexistente, rascunho | Nada | 404, "Este evento não está mais à venda." |
| M13 | Cartão válido ou não | Participante | À venda, ocupadas = lotação | Nada | 422, a página do evento com "Ingressos esgotados" |
| M14 | Envia | Visitante; sessão vencida ou encerrada | À venda | Nada | 303 para `/login?next=/events/{id}` |
| M15 | Envia | Organizador | À venda | Nada | 403, "Esta área é só para participantes." |
| M16 | Compras simultâneas pela vitrine e pela API | Participantes e parceiro | À venda, lotação 5 | 5 gravam | Exatamente 5 aceitas, somando 303 e 202; as outras, 422 com "Ingressos esgotados" ou 409 `sold_out` |
| M17 | O mesmo envio duas vezes | Participante | À venda, 2 vagas | Grava os dois | Dois 303, com ingressos diferentes (A9) |
| M18 | A trava do evento presa além de 5 s | Participante | À venda | Desfaz | 503, a mensagem de disputa; nenhum ingresso |
| **Pagamento** | | | | | |
| M19 | Compra com final 0001 | Participante | À venda | O worker confirma (F04) | Pendente logo depois da compra; `confirmed` em até 5 s, em "Meus ingressos" e na consulta da API, com `checkedIn` `false` |
| M20 | Compra com final 0002 | Participante | À venda | O worker recusa | `declined` em até 5 s; "Recusado" em "Meus ingressos"; a vaga volta |
| **Meus ingressos** | | | | | |
| M21 | Abre | Participante com ingressos | — | — | 200, cada um com evento, data, status (A13) e código, na ordem de A12; o pendente com o aviso de A4 |
| M22 | Abre | Participante sem ingressos | — | — | 200, "Você ainda não comprou nenhum ingresso." |
| M23 | Abre | Participante | Ingressos de outro participante, e da API com o e-mail dele | — | Não aparecem |
| M24 | Abre com `?ticket=` | Participante | Ingresso dele; de outro, inexistente ou mal formado | — | O dele em destaque, com "Compra recebida."; os outros, a página sem destaque nem aviso |
| **Harness** | | | | | |
| M25 | `gates` num clone limpo | — | — | Roda também os testes da F05 | Sai 0 |

Cada linha é um caso de teste. A matriz passa das ~15 linhas porque junta três páginas e a compra entre elas. Dividir separaria a compra da página em que ela começa e de "Meus ingressos", aonde ela leva (PRD A15). Só os gates provam M17, M18 e a página vazia de M3 com lista vazia (A15). O contrato prova M3 logo depois de subir.

## Regras desta feature

## Decisões técnicas

### Código
- **`app/sales/`:**
  - `get-event-on-sale.usecase.ts`: o evento à venda e as vagas disponíveis dele, ou `EventNotAvailableError`. O id fora do formato nem chega ao banco, como na compra.
  - `list-my-tickets.usecase.ts`: os ingressos da conta, cada um com o id, o nome e a data do evento.
  - A compra pela vitrine é o `PurchaseTicketUseCase` da F04, com `buyer: { accountId }`, sem mudança.
- **`EventRepository.findOnSale(id)`:** o mesmo trecho de SQL de `listOnSale` e `lockOnSale`, para um evento, sem trava. A regra "à venda" continua num lugar só.
- **`TicketRepository.listByAccount(accountId)`:** os ingressos da conta, com o id, o nome e a data do evento, numa consulta só, com o `join` em `events`, na ordem de A12. Vendas pode ler Eventos (arquitetura, "Dependência entre contextos"); o `join` não aplica regra de Eventos, só lê os campos.
- **`in/http/pages/sales/`:**
  - `showcase.handler.ts` (`GET /`), que substitui `pages/home/`, e `show-event.handler.ts` (`GET /events/{id}`), públicos.
  - `purchase-ticket.handler.ts` e `purchase-ticket.model.ts` (`POST /events/{id}/purchases`), na área do participante. O handler trata `SoldOutError` e `EventNotAvailableError`, que voltam à página com a mensagem; o resto vai ao tratador central (arquitetura A22).
  - `my-tickets.handler.ts`, que troca a página provisória.
  - `ticket-status.ts`: o rótulo de cada status, num lugar só, que a F07 completa.
- **Views:** `showcase.ejs`, que substitui `home.ejs`; `event.ejs`, com a parte da compra; `my-tickets.ejs`, que troca o conteúdo provisório.
- **Scripts de tela:** `browser/purchase-form.ts` (a máscara no campo e o botão desabilitado) e `browser/masks/card-mask.ts`, função pura com teste unitário (arquitetura, "Páginas"), servidos em `/assets/`.
- **Wave paralela:** a F06 mexe no mesmo `TicketRepository`, no falso dele, no `ticket.pg.ts` e no `main.ts`. Os dois lados só acrescentam: métodos novos e o bloco de cada contexto (arquitetura, "Injeção de dependência").
- **Testes:**
  - Por HTTP em `tests/feature/showcase/`.
  - `tests/_shared/showcase.ts`: a compra pela vitrine, para a F07 e a F08.
  - Rajada mista (M16): 5 rodadas em eventos novos, 15 compras pela vitrine e 15 pela API em cada; o contrato a roda em 3 (C19).
  - Disputa pela trava (M18): o utilitário de `tests/_shared/event-lock.ts` segura o evento.
  - Pagamento (M19, M20): o `pending` é conferido no redirecionamento e em "Meus ingressos" com o final lento, porque o rápido responde em 0,2 a 0,4 s nos gates (spec da F04, A11).

### Interfaces

| Rota | Quem | Respostas |
|---|---|---|
| `GET /` | Todos | 200 (M1 a M4) |
| `GET /events/{id}` | Todos | 200 (M4 a M7); 404 (M8) |
| `POST /events/{id}/purchases` (`cardNumber`) | Participante | 303 (M10); 422 (M11, M13); 404 (M12); 503 (M18). Visitante: 303 para a entrada (M14); organizador: 403 (M15) |
| `GET /my-tickets` (`?ticket=`) | Participante | 200 (M21 a M24). Visitante: 303 para a entrada; organizador: 403 (spec da F02) |
| `GET /assets/purchase-form.js` e `/assets/masks/card-mask.js` | Todos | 200, o script |

- A origem do envio é conferida antes de tudo no `POST` (arquitetura, A6).
- Casos de uso para as próximas features: `GetEventOnSaleUseCase.execute({ eventId })` devolve `{ event, availableSeats }`, ou lança `EventNotAvailableError`. `ListMyTicketsUseCase.execute({ accountId })` devolve `{ tickets: { ticket, event: { id, name, startsAt } }[] }`.

### Dados

Uma migração, `…_tickets_account_index.sql`: índice em `tickets (account_id, created_at)`, para "Meus ingressos" buscar e ordenar sem varrer a tabela. Nenhuma tabela nova.
