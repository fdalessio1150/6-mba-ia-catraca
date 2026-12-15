# Plano — F03 Eventos do organizador

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro. O C22, por exemplo, usa evento publicado e por isso fecha na T06, embora a lista só com os próprios eventos (M14) venha na T01.
- A2: A migração cria a tabela `events` completa na T01, porque migração aplicada não se edita.
- A3: A limpeza dos testes passa a apagar os eventos antes da conta já na T01: a conta de um organizador com eventos não se apaga.
- A4: A T06 já mostra data e local do publicado como texto, então é nela que o envio sem esses campos passa a valer, com os dados salvos. Entre a T06 e a T07, um envio direto ainda muda a data e o local do publicado. Isso só existe na branch, e a T07 fecha antes da avaliação.
- A5: Os gates rodam no fim de toda etapa. A M21 fica na T01 porque é ali que os testes da F03 passam a existir.
- A6: A T04 só acrescenta à configuração dos verificadores a pasta do navegador, sem afrouxar nada, com a violação proposital que o AGENTS.md pede.
- A7: O acesso (M15 a M18) começa na T02, com um teste só que percorre uma lista de endereços. As etapas T05 (envio da edição), T06 (`/publication`) e T08 (`/deletion`) acrescentam os seus, e por isso C23 a C26 só fecham na T08.
- A8: A máscara entra na parte comum do formulário, e por isso vale na criação e na edição. Como a T04 e a T05 não dependem uma da outra, a última das duas a ser feita testa que a página de gestão também traz o script.
- A9: Um commit por etapa na branch, autorizado para a F03 inteira, além do commit deste plano. Push e PR dependem do usuário.

## Etapas

- **Branch:** `feat/F03-eventos-organizador` (wave 3)
- **Parte de:** `main` com F01 e F02 concluídas

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Criar um evento válido grava o rascunho, leva à página de gestão dele, com os dados salvos e o aviso (spec A8), e o mostra em "Meus eventos", com o aviso de lista vazia (A9): migração, data e dinheiro na tela (A14, A25); em `tests/_shared/`, criação de evento pela tela e limpeza dos eventos antes da conta | M1, M5, M14, M21 | Gates, C01, C02 | — | feita |
| T02 | Só o dono chega ao evento: categoria `not-found`, id mal formado recusado antes do banco, limite do parâmetro do endereço acima do que um endereço pode ter; o teste com a lista de endereços (A7 deste plano) | M15, M16, M17, M18 | — | T01 | feita |
| T03 | Recusas ao criar: todas as mensagens juntas, formulário de volta com o que foi digitado (spec A1 a A6, A19), HTML exibido como texto | M2, M3, M4, M19 | C03, C04, C05, C06, C08, C28 | T01 | feita |
| T04 | Máscara do preço (spec A20) na parte comum do formulário (A8 deste plano): conta pura com teste unitário, script servido em `/assets/`, pasta do navegador com `tsconfig` próprio na compilação e nos verificadores, mapa do AGENTS.md | M1 | C07 | T01 | feita |
| T05 | Editar o rascunho na página de gestão, com a trava do evento dentro da transação e os dados salvos no topo (spec A7, A21) | M6, M7 e M9 (rascunho) | C09, C10 | T02, T03 | feita |
| T06 | Publicar: o botão "Publicar" salva e leva à confirmação, e só ela publica (spec A10, A16); publicado salvo sem data e local (A4 deste plano); teste de reinício com evento | M10, M11, M12, M13, M20, M26 | C11, C12, C13, C14, C15, C22, C27 | T05 | feita |
| T07 | Editar o publicado: data e local travados, recusa depois do início e a ordem das recusas (spec A11, A12, A26) | M6, M7 e M9 (publicado), M8, M22 | C16, C17, C18 | T06 | feita |
| T08 | Excluir o rascunho, com confirmação, inclusive em disputa com a publicação (spec A24) | M23, M24, M25 | C19, C20, C21, C23, C24, C25, C26 | T06 | feita |
| T09 | Corrigir o achado da contraprova de `avaliacoes/2026-12-14-215950-8049c4d.md`: o POST das páginas recusa a origem alheia, com 403 (arquitetura A6, spec A27), também nos formulários da F02; o teste da recusa falha antes da correção | M27 | C29 | T08 | feita |
| T10 | Corrigir os achados da contraprova de `avaliacoes/2026-12-14-222032-5c7d024.md`: sem `Origin`, o `Sec-Fetch-Site` e o `Referer` de outro host também recusam (arquitetura A6, spec A27), e o caso "com Referer de outro site" de `tests/feature/accounts/next.spec.ts` passa a esperar 403; nome e local do evento e nome da conta sem `maxlength` (spec A1, A28); os testes novos falham antes da correção | M28, M29 | C30, C31, C32 | T09 | feita |
| T11 | Corrigir os achados da contraprova de `avaliacoes/2026-12-14-224914-ceb67a9.md`: lotação e preço perdem os espaços das pontas (spec A2); a confirmação aberta com a data salva vencida responde como confirmar (spec A10); os testes novos falham antes da correção | M30, M31 | C33, C34 | T10 | feita |
| T12 | Corrigir o achado da contraprova de `avaliacoes/2026-12-15-081923-2fb0f2a.md`: nome e local precisam de ao menos uma letra, número, pontuação ou símbolo, e só caracteres invisíveis contam como vazio (spec A1), na criação e na edição; os testes novos falham antes da correção | M32 | C35 | T11 | a fazer |

## Notas
- Ler o formulário: `readEventForm(body, new Date())` (`event-form.model.ts`) devolve `fields` ou `errors`, com todas as mensagens juntas; a tela recebe `eventFormView(corpo, errors)`, com o que foi digitado, ou `savedEventFormView(evento)`, com os dados salvos num texto que o formulário lê de volta igual, inclusive os segundos da data.
- Data no futuro (A4): `startsInFuture(startsAt, now)` (`event.ts`) é a regra, e `StartInPastError`, a recusa do caso de uso; o handler a devolve ao formulário com `startInPast`.
- Handler de evento lê o id com `readEventId(request.params)` (`event.model.ts`) antes de tudo, inclusive dos campos. Id mal formado ou evento alheio lança `EventNotFoundError`, que o handler não trata: o tratador central responde o 404.
- Endereço novo de um evento entra em `addressesOf` (`tests/feature/events/access.spec.ts`): os testes de outro organizador, id que não existe, participante e visitante já o percorrem.
- Aviso novo do `?notice=`: uma linha em `notices` (`event.model.ts`), no mapa da página a que a operação leva (`event` ou `list`); a outra página não o mostra. O texto dos dados salvos sai de `eventView`, do mesmo arquivo, e o de data, dinheiro e inteiro, de `format.ts`.
- Os campos do formulário ficam em `event-fields.ejs`, incluído com `<%- include('event-fields.ejs') %>`.
- Nos testes: `createEvent(browser, campos)` (`tests/_shared/events.ts`) cria o evento pela tela, no navegador de `logInOrganizer()`, e devolve o `id`, o `path` da gestão e a resposta. Os eventos se apagam com a conta. `startingIn(segundos)`, do mesmo arquivo, dá a data a partir de agora (negativo: no passado), e o `submit` do navegador aceita `URLSearchParams`, para campo repetido.
- Script de tela: o arquivo em `src/in/http/browser/` é servido em `/assets/` sem registro nenhum, e a página o traz com `<script type="module">`. O do preço já vem no `event-fields.ejs` e age no campo `price`, na criação e na gestão.
- Editar: `UpdateEventUseCase` trava com `lockOwned`, aplica `editEvent(evento, campos, agora)` (`event.ts`) e grava com `update(evento)`, que escreve todos os campos e o status. `editEvent` recusa na ordem de A26: `closedForEditing` (`EventStartedError`), `changesStartOrVenue` (`StartAndVenueLockedError`) e a data no passado.
- Páginas de um evento: `ownedEvent(getEvent, request)` busca o evento do dono antes de ler os campos, e `sendManageEventPage(reply, evento, formulário, aviso)` monta a gestão, com os dados salvos no topo, que não mudam quando o formulário volta com erro; os dois ficam em `event-page.ts`.
- Publicar: `PublishEventUseCase` trava com `lockOwned`; publicado não muda nada; rascunho passa por `publishEvent(evento, agora)` (`event.ts`) e grava com `update`. O `PublishEventHandler` devolve a gestão com `savedEventFormView(evento, startInPast)` quando a data passou.
- Formulário de edição: `readEditForm(corpo, evento, agora)` (`event-form.model.ts`); no publicado, data e local ausentes são os salvos, e outro (mal formado inclusive) devolve só `startAndVenueLocked`, que o `event-fields.ejs` mostra no lugar da dica. O handler confere `closedForEditing` antes dele; recusa do caso de uso relê o evento, que pode ter sido publicado nesse meio-tempo. O `event-fields.ejs` recebe `locked` (o `eventView` do publicado, ou `null` na criação e no rascunho) e mostra data e local como texto.
- `sendManageEventPage` decide `editable` com a hora lida depois do handler: o publicado que começou mostra a mensagem de A11 no lugar do formulário, também no GET.
- `eventView` traz `published`, que a gestão usa para esconder o botão "Publicar" (e a T08, o de excluir).
- Nos testes da publicação (`publish-event.spec.ts`): `publish(browser, path)` confirma e exige o 303; `editForm` corta a página a partir de `<h2>Editar evento</h2>`.
- Nos testes, o cabeçalho do layout tem o formulário de sair: para olhar só os dados salvos da gestão, corte entre `<main` e `<h2>Editar evento</h2>` (`savedData`, em `edit-event.spec.ts`).
- Excluir: `DeleteEventUseCase` trava com `lockOwned`, `deleteDraft(evento)` (`event.ts`) recusa o publicado com `PublishedEventDeletionError`, e `delete(id)` apaga. Recusa que não é de campo vai à gestão por `sendManageEventPage(…, { refusal })`, que a mostra no topo; o aviso vai por `{ notice }`.
- Origem do envio: `refuseForeignForms` (`pages/origin.ts`) é o primeiro hook do escopo das páginas; a regra pura é `isForeignSubmission`, com `Origin`, `Referer` e `Sec-Fetch-Site`. Nos testes, `browser.submit(path, campos, { origin, referer, 'sec-fetch-site' })`.
- Limite de texto: o `.max()` do zod 4 conta code points, e não unidades UTF-16; os testes com emojis em `event.spec.ts` e `account.spec.ts` seguram isso se a versão mudar.
