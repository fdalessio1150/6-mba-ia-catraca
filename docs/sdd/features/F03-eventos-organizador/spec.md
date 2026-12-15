# F03 — Eventos do organizador

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-11 a CA-16, CA-37, CA-38, CX-01 e CX-02 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F03 pode começar.

## Em aberto

## Assumido

**Campos**
- A1: Nome e local seguem a regra de texto livre da arquitetura ("Páginas"): sem os espaços das pontas, não vazios, sem caracteres de controle (quebra de linha, caractere nulo) e com ao menos uma letra, número, pontuação ou símbolo; só caracteres invisíveis, como o espaço de largura zero (U+200B), contam como vazio (M32), e no meio de texto visível ficam como vieram. Limites técnicos: nome até 100 caracteres, local até 200, contados pelo servidor em code points. Os campos não têm `maxlength`, que o navegador conta em unidades UTF-16 e que barraria antes do limite um texto com emojis (M29). Não há outra regra sobre o conteúdo; o nome da conta (spec da F02, A3) não tem a dos caracteres visíveis. Byte inválido em UTF-8 no corpo, que navegador não envia, não é recusado: o campo fica sem decodificar (`name=A%FFB` grava `A%FFB`), comportamento aceito. Com o caractere nulo, o formulário recusado devolve o nome com um espaço no lugar dele, também aceito: navegador não envia esse caractere.
- A2: Lotação é um inteiro, com ou sem ponto de milhar (`50`, `1.000`), como no preço; `10,5` e `1e3` são recusados. Limites técnicos: lotação até 1.000.000 e preço até R$ 1.000.000,00. Assim, a receita de um evento cheio ainda cabe exata num número do JavaScript. Lotação e preço também perdem os espaços das pontas, como nome e local (M30), por causa do achado da contraprova de `avaliacoes/2026-12-14-224914-ceb67a9.md`.
- A19: Preço no formato brasileiro, com ponto só de milhar e até duas casas depois da vírgula: `1.234,56`, `1234,5` e `100` valem. `10.50` é recusado, porque o ponto não separa milhar. Vazio, vale a mensagem do campo.
- A20: O campo de preço tem máscara, que só formata o que foi digitado: a cada tecla, põe os pontos de milhar (`1234` vira `1.234`); os centavos vêm depois da vírgula; ao sair do campo, completa as duas casas (`100` vira `100,00`; `1234,5`, `1.234,50`). Ponto que a própria pessoa põe só vale como milhar: se não separa milhar (`100.00`), a máscara não mexe, e o servidor recusa com a mensagem do campo, em vez de adivinhar. Os pontos que a própria máscara pôs são refeitos a cada tecla: apagar um dígito de `1.234` dá `123`, e digitar mais um `5` dá `12.345`. Vale nos formulários de criação e de edição. Sem JavaScript o formulário funciona igual, e quem valida é sempre o servidor.
- A3: Data e hora num campo só, o seletor do navegador (`datetime-local`), no horário de Brasília, sempre -03:00. O envio aceita segundos (arquitetura A11). Data que não existe (31 de fevereiro) é campo inválido.
- A4: "No futuro" é depois do instante em que o servidor decide, sem antecedência mínima. Vale ao criar, ao editar e ao publicar (R01, PRD A21).
- A5: Mensagens, que o rascunho não fixa: "Informe o nome do evento.", "Informe o local do evento.", "Informe a data e a hora de início.", "A data de início precisa estar no futuro.", "A lotação precisa ser um número inteiro, de 1 a 1.000.000.", "O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.". Nome ou local acima do limite recebe a mensagem do campo.
- A6: Todos os erros de campo aparecem de uma vez, inclusive a data no passado, e o formulário volta com o que foi digitado.

**Páginas**
- A7: O formulário de edição fica na própria página de gestão (R04), e não em outro endereço. No topo ficam os dados salvos (nome, status, data, local, lotação e preço), que não mudam quando o formulário volta com erro. A página nasce com edição, publicação e exclusão; check-in, cancelamento e painel entram com a F06, a F07 e a F08, sem aviso de "em breve".
- A8: Criar leva à página de gestão do evento novo. Salvar e publicar levam de volta a ela. Um aviso no topo diz o que aconteceu: "Evento criado em rascunho.", "Alterações salvas." ou "Evento publicado.". Ele vem de `?notice=` no endereço (`created`, `saved`, `published`, `deleted`), então o F5 o repete; outro valor não mostra nada.
- A9: "Meus eventos" mostra nome, data, local e status de cada evento, do criado por último para o mais antigo. Sem nenhum, "Você ainda não criou nenhum evento.". Os rótulos de status são "Rascunho" e "Publicado".
- A10: "Publicar" salva o que está no formulário e leva a uma página de confirmação, com os dados salvos e o aviso "Depois de publicado, o evento não volta a rascunho, e a data e o local não mudam mais.". Só a confirmação publica. Com algum campo inválido, nem salva nem chega à confirmação; quem desiste nela fica com o rascunho salvo. O botão some depois de publicado, e a tecla Enter no formulário só salva. Aberta quando a data salva já passou, a confirmação não aparece: a resposta é a mesma de confirmar (M12, M31), achado da mesma contraprova.
- A11: Evento publicado que já começou não se edita mais: a data não muda (RN-03), e R01 a exige no futuro. O envio é recusado com "O evento já começou e não pode mais ser editado.". Rascunho com a data passada ainda se edita, trocando a data.
- A12: No evento publicado, nome, preço e lotação continuam editáveis, com ou sem vendas, e a mudança vale na hora. Data e local aparecem como texto, com "Para mudar a data ou o local, cancele este evento e crie outro.". Se o envio trouxer outra data ou outro local (aba antiga), é recusado inteiro, com essa mensagem; iguais aos salvos, ou ausentes, passam. Igual é depois da conversão do campo: a data com ou sem os segundos zerados, o local sem os espaços das pontas.
- A26: No evento publicado, a recusa do evento vem antes das mensagens de campo: primeiro A11 (já começou), depois A12 (outra data ou local, mesmo no passado ou mal formado), e só então nome, lotação e preço. Depois do início, a página mostra os dados e a mensagem de A11 no lugar do formulário.
- A23: A trava vale desde a publicação, e não desde a primeira venda: não depende de contar ingressos, e ninguém compra enquanto a data muda. Custo aceito: errou o endereço e publicou, é cancelar e criar outro, mesmo sem vendas.
- A24: Excluir é só para rascunho e apaga de vez. O botão da página de gestão leva a uma página de confirmação, e depois a pessoa volta à lista, com "Rascunho excluído.". Abrir a confirmação de um publicado leva à gestão dele; enviar a exclusão é recusado, com "Evento publicado não pode ser excluído.". O segundo envio de um clique duplo dá 404, porque o evento não existe mais.
- A13: Formulário recusado fica no endereço do envio, e se a sessão vencer ali a pessoa volta da entrada por um GET nesse endereço. Todo endereço de envio desta feature é também uma página. O que foi digitado se perde.
- A25: Data na tela como "31/01/2099 às 21:00".
- A14: Dinheiro na tela com espaço comum depois de "R$", e não o especial que o formatador do Node usa: quem procura "R$ 10,50" na página precisa achar.

**Acesso e concorrência**
- A15: Endereço de evento que não existe, mal formado ou de outro organizador: a mesma página de 404, ao abrir e ao enviar, antes de qualquer mensagem de campo.
- A16: Confirmar a publicação de um evento já publicado (clique duplo, aba antiga) não muda nada e responde como a primeira vez, como cancelar de novo (PRD A22). Abrir a confirmação de um publicado leva à gestão dele.
- A21: O mesmo evento salvo em duas abas: vale a última gravação, com todos os campos dela, inclusive o preço. Cada evento tem um organizador só.
- A22: Clique duplo em "Criar evento" cria dois rascunhos. Rascunho não aparece para ninguém além do dono, e o que sobra se exclui (A24).
- A17: Os dados iniciais continuam sem eventos: o rascunho pede só as contas.
- A27: A conferência da origem do envio (arquitetura A6) entra nesta feature, porque foi a avaliação dela que achou a falta (contraprova de `avaliacoes/2026-12-14-215950-8049c4d.md`). Ela vale para todos os formulários das páginas, inclusive os da F02 (entrar, criar conta, sair). Sem `Origin`, o `Sec-Fetch-Site` e o `Referer` de outro host também recusam (M28), por causa do achado da contraprova de `avaliacoes/2026-12-14-222032-5c7d024.md`. A spec da F02, já implementada, não muda, e os testes dela, que não mandam `Origin`, continuam valendo, com uma exceção que esta spec decide: o caso "com Referer de outro site" de `tests/feature/accounts/next.spec.ts` passa de 303 para `/login` a 403. O caso do `Referer` que não é endereço continua igual.
- A28: O nome da conta da F02 também perde o `maxlength`, pela mesma diferença de contagem de A1, achada na mesma contraprova. O limite e a mensagem dele continuam os da spec da F02.
- A18: O status `cancelled` e as recusas dele entram com a F07, por migração própria. A mensagem de disputa pela trava (arquitetura, "Erros") entra com a F04: sem compras, ninguém disputa a linha do evento.

## Contexto
- **Cobre:** CA-11, CA-12, CA-13, CA-14, CA-15, CA-16, CA-37, CA-38, CX-01, CX-02; R01, R02, R03 (sem vendas), R04, R13; RN-03, RN-04; a origem do envio (arquitetura A6, A27). De CA-15, a página com endereço próprio, a edição e a publicação; check-in, cancelamento e painel têm critério na F06 (CA-28), na F07 (CA-29) e na F08 (CA-31). R03 com vagas ocupadas é da F04 (CX-05).
- **Provê:**
  - evento publicado → tabela `events` com `status = 'published'`, e o tipo `Event` de `app/events/event.ts` → F04, F05, F07
  - edição de evento → `UpdateEventUseCase` (`app/events/`), o único caminho que muda os campos de um evento; a F04 o move para `app/sales/` e completa com as vagas ocupadas (arquitetura, "Dependência entre contextos"), e a trava do evento do dono, `lockOwned` → F04, F07
  - página de gestão do evento → `GET /organizer/events/{id}`, `manage-event.ejs` e a busca do evento do dono, `findOwned` → F06, F07, F08
- **Consome:**
  - ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` (spec da F01)
  - organizador logado → área `/organizer` e `requireUser(request)` (spec da F02, "Interfaces")
- **Jornadas:** J3.2–5, J3.9 (4a a 4c, com vendas, na F04 e na F08)
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** formulários e páginas na área do organizador.
- **Saída:** evento gravado e a página de gestão dele; ou o formulário de volta, com as mensagens.

### Ver os eventos
1. `GET /organizer/events` busca só os eventos do organizador logado e mostra a lista, com o link "Criar evento" e o da gestão de cada um.
   1a. Nenhum evento: aviso de lista vazia.
2. `GET /organizer/events/{id}` busca o evento pelo id e pelo dono, juntos, e mostra os dados salvos, o status e o formulário preenchido.
   2a. Não achou: página de 404.

### Criar
1. `GET /organizer/events/new` mostra o formulário vazio.
2. `POST /organizer/events` converte o texto dos campos e confere R01.
   2a. Algum inválido: o formulário volta com as mensagens, e nada é gravado.
3. Grava o evento em rascunho, com o organizador logado como dono, e redireciona à página de gestão.

### Editar
1. `POST /organizer/events/{id}` busca o evento do dono e confere os campos: no rascunho, como ao criar; no publicado, na ordem de A26.
   1a. Evento que não é dele: 404, mesmo com campo inválido.
   1b. Algum inválido: a página de gestão volta com as mensagens, e nada é gravado.
2. Numa transação, trava o evento do dono, confere de novo 2a e 2b, porque ele pode ter sido publicado nesse meio-tempo, aplica os campos e grava. O status não muda.
   2a. Já publicado, e a data ou o local enviado é outro: recusado, com a mensagem de A12.
   2b. Já publicado e já começou: recusado, com a mensagem de A11.
3. Redireciona à página de gestão, com o aviso; se o botão foi "Publicar", à confirmação da publicação.

### Publicar
1. `GET /organizer/events/{id}/publication` mostra os dados salvos e pede a confirmação.
   1a. Já publicado: redireciona à página de gestão.
2. `POST /organizer/events/{id}/publication`, numa transação, trava o evento do dono, confere a data salva e grava o status publicado.
   2a. Evento que não é dele: 404.
   2b. A data já passou: a página de gestão volta com a mensagem na data, e o evento continua em rascunho.
   2c. Já publicado: nada muda.
3. Redireciona à página de gestão, com o aviso.

### Excluir rascunho
1. `GET /organizer/events/{id}/deletion` mostra o nome do evento e pede a confirmação.
   1a. Evento publicado: redireciona à página de gestão.
2. `POST /organizer/events/{id}/deletion`, numa transação, trava o evento do dono e o apaga.
   2a. Evento que não é dele ou que já foi excluído: 404.
   2b. Evento publicado: recusado, com a mensagem de A24 na página de gestão.
3. Redireciona à lista, com o aviso.

## Matriz de decisão

| # | Situação | Evento | Ação | Resultado |
|---|---|---|---|---|
| **Criar** | | | | |
| M1 | Campos válidos, inclusive lotação 1, preço 0,01 e os limites de A1 e A2 | — | Grava em rascunho, do organizador logado | 303 para a gestão dele; aparece em "Meus eventos" como "Rascunho" |
| M2 | Nome, local, data ou lotação vazio, ausente, repetido, mal formado ou fora do limite | — | Nada | 422, o formulário com a mensagem de cada campo e o que foi digitado |
| M3 | Preço vazio, zero, negativo, com mais de 2 casas, com texto, com ponto fora do milhar (`10.50`) ou acima do limite | — | Nada | 422, como M2 |
| M30 | Lotação e preço com espaços nas pontas (` 50 `, ` 10,00 `), ou só espaços | — | Grava sem os espaços; só espaços, nada | Como M1; só espaços, 422 como M2 e M3 (A2) |
| M4 | Data no passado, inclusive hoje, mais cedo | — | Nada | 422, "A data de início precisa estar no futuro.", junto com os outros erros |
| M5 | O mesmo formulário enviado duas vezes | — | Grava dois rascunhos (A22) | 303 nos dois, cada um para o seu |
| **Editar** | | | | |
| M6 | Campos válidos, com outro nome, outro preço e lotação maior ou menor | Rascunho; ou publicado, com a mesma data e o mesmo local, ou sem eles | Grava; o status não muda | 303 para a gestão, com os dados novos |
| M7 | Campo inválido, como M2 a M4; no publicado, só nome, lotação e preço (A26) | Rascunho, ou publicado que não começou | Nada | 422, a página de gestão com as mensagens; os dados salvos continuam os de antes |
| M8 | Qualquer envio, com campos válidos ou não, com a data ou sem ela | Publicado que já começou | Nada | 422, "O evento já começou e não pode mais ser editado.", sem mensagem de campo |
| M22 | Data ou local diferente do salvo, inclusive data no passado | Publicado que não começou | Nada | 422, com a mensagem de A12; nenhum outro campo muda |
| M9 | Salvo em duas abas, uma depois da outra | Rascunho ou publicado | Grava as duas, em ordem (A21) | 303 nas duas; ficam todos os campos da última |
| **Publicar** | | | | |
| M10 | "Publicar" no formulário, com campos válidos | Rascunho | Grava os campos | 303 para a confirmação, com os dados enviados; continua rascunho |
| M26 | Confirma a publicação, com a data no futuro | Rascunho | Muda o status | 303 para a gestão, "Publicado", sem o botão e com data e local como texto |
| M11 | "Publicar" no formulário, com campo inválido, como M2 a M4 | Rascunho | Nada | 422, a página de gestão com as mensagens; continua rascunho, com os dados de antes |
| M12 | Confirma, mas a data salva já passou | Rascunho | Nada | 422, a página de gestão com a mensagem de M4; continua rascunho |
| M31 | Abre a confirmação, mas a data salva já passou | Rascunho | Nada | 422, como M12, sem o botão de confirmar (A10) |
| M13 | Confirma de novo, ou duas vezes ao mesmo tempo; ou abre a confirmação | Publicado | Nada | 303 para a gestão |
| **Excluir** | | | | |
| M23 | Confirma a exclusão | Rascunho | Apaga | 303 para a lista, "Rascunho excluído."; a gestão dele passa a dar 404 |
| M24 | Abre a confirmação, ou a envia direto | Publicado | Nada | 303 para a gestão; no envio, 422 com a mensagem de A24 |
| M25 | Excluir e publicar ao mesmo tempo | Rascunho | Vale o primeiro a pegar a trava | O evento fica publicado e a exclusão é recusada, ou some e a publicação dá 404; nunca um erro 500 |
| **Acesso** | | | | |
| M14 | Abre a lista | De outros organizadores | — | 200, sem nenhum dado deles; sem eventos próprios, o aviso de lista vazia |
| M15 | Abre a gestão, edita, publica ou exclui, com campos válidos ou não | De outro organizador | Nada | 404, "Página não encontrada.", sem nenhum dado do evento |
| M16 | Os mesmos endereços, com id que não existe, com caractere nulo ou com mais de 100 caracteres | — | Nada | 404, igual a M15 |
| M17 | Os mesmos endereços, a lista e o de criar, sendo participante | Existe | Nada | 403 da área (F02-M13), sem nenhum dado do evento |
| M18 | Os mesmos, sendo visitante | Existe | Nada | 303 para a entrada (F02-M11, F02-M12); depois de entrar como dono, a gestão do evento |
| M27 | Qualquer envio de formulário das páginas (os desta feature, entrar, criar conta e sair), com `Origin` de outro host, inclusive outra porta do mesmo, `null` ou mal formado | Qualquer um | Nada | 403, "Envio recusado: o formulário não veio de uma página da Catraca.", com ou sem sessão; sem `Origin`, vale M28; com o do próprio host, segue como nas outras linhas (A27) |
| M28 | Os mesmos envios, com `Sec-Fetch-Site` `cross-site` ou `same-site`, ou com `Referer` de outro host, inclusive outra porta do mesmo, com ou sem `Origin` | Qualquer um | Nada | 403, como M27; com `Sec-Fetch-Site` `same-origin` ou `none`, com `Referer` do próprio host ou que não é endereço, ou sem os três, segue como nas outras linhas (A27) |
| M29 | Nome com 100 caracteres e local com 200, com emojis (fora do plano básico do Unicode), ou um caractere a mais | — | Grava no limite; nada acima dele | No limite, 303 para a gestão, com o texto inteiro; acima, 422 com a mensagem do campo. Os campos de nome e local, na criação e na gestão, e o do nome da conta, não têm `maxlength` (A1, A28) |
| M32 | Nome ou local só com caracteres invisíveis (espaço de largura zero, U+200B; junção de palavras, U+2060), sem letra, número, pontuação ou símbolo | — | Nada | 422 com a mensagem do campo, como M2; com algum caractere visível junto, grava como M1 (A1) |
| **Páginas** | | | | |
| M19 | Nome ou local com HTML | — | Grava como veio | Aparece como texto na lista, na gestão e no formulário |
| **Harness** | | | | |
| M20 | Derrubar e subir de novo | Criado antes | Nada | A lista e a gestão mostram o mesmo evento |
| M21 | `gates` num clone limpo | — | Roda também os testes da F03 | Sai 0 |

Cada linha é um caso de teste. Só os gates provam M5 e M9, que aceitam a repetição, as duas confirmações ao mesmo tempo (M13) e a conta da máscara do preço. A matriz passa das ~15 linhas porque junta quatro operações e o acesso a cada uma; dividir separaria a edição da página em que ela acontece.

## Regras desta feature

## Decisões técnicas

### Código
- **`app/events/`:** `event.ts` (tipo `Event`, status, regras dos campos em zod, criação do id), os casos de uso `create-event`, `update-event`, `publish-event`, `delete-event`, `list-events` e `get-event`, a porta `event.repository.ts` e `errors.ts`, com `EventNotFoundError` e um erro para cada recusa (data no passado, A11, A12, A24). A regra pura recebe a hora atual como argumento, e quem a lê é o caso de uso, como na F02; nas operações com trava, depois de pegá-la, para a espera não deixar a hora velha.
- **Um formulário, dois botões:** "Salvar" e "Publicar" enviam os mesmos campos para o mesmo endereço, e "Publicar" leva também `intent=publish`, que só muda para onde o redirecionamento vai. Assim há um caminho só que muda os campos, e a conferência de vagas ocupadas (F04) vale para os dois. A publicação não recebe campo nenhum.
- **Máscara do preço:** a conta é uma função pura, com teste unitário, num arquivo próprio, sem nada do navegador. Ela recebe também o valor anterior do campo e o texto que entrou, digitado ou colado, porque só pelo texto atual não dá para saber de quem é o ponto (A20). Um segundo arquivo a liga ao campo. Os dois são servidos em `/assets/`, fora das áreas, porque a máscara do cartão (F05) segue o mesmo caminho e é de participante. São TypeScript, como o resto (D2); o que usa `document` fica numa pasta com `tsconfig` próprio, com os tipos do navegador e as mesmas regras estritas, conferido pelo mesmo `npm run typecheck`. Isso acrescenta uma conferência e não afrouxa nenhuma. Nenhum teste abre navegador (arquitetura, "Testes"): os testes por HTTP conferem que a página traz o script.
- **R01 num lugar só:** o modelo de `in/` converte o texto (reais em centavos, data de Brasília em instante) e aplica a regra de `app`, para mostrar todos os erros juntos (A6). O caso de uso confere a data de novo, porque ela pode ter passado entre uma coisa e outra.
- **Posse (R13):** `findOwned` e `lockOwned` recebem o id do evento e o do organizador e filtram pelos dois no SQL. Não há método que busque evento de organizador só pelo id, para ninguém esquecer a conferência. O id que não tem o formato de A15 nem chega ao banco: o PostgreSQL recusa o caractere nulo, e o pedido viraria 500.
- **Trava:** editar, publicar e excluir travam a linha do evento (D4), para a publicação decidir com a data que está valendo e a F04 já encontrar a edição travando.
- **Origem do envio (M27):** o primeiro hook `onRequest` do escopo das páginas, antes de ler o cookie, para todo POST; o escopo não alcança a API de parceiros: compara `new URL(origin).host` com o `Host` do pedido; `URL` que lança (inclusive `null`) também é recusa. Depois, recusa `Sec-Fetch-Site` `cross-site` ou `same-site` e `Referer` que `URL.parse` lê com outro host; o `Referer` que não se lê é ignorado (M28). Assim, o visitante com origem alheia recebe o 403, e não o 303 para a entrada.
- **Erros:** categoria nova `not-found` em `ErrorCategory`, que nas páginas dá o 404 de "Página não encontrada.".
- **Endereço longo:** o Fastify recusa parâmetro com mais de 100 caracteres antes de qualquer hook, o que daria 404 também ao visitante e ao participante. O limite sobe acima do tamanho que um endereço pode ter, para a área decidir primeiro (M16 a M18).
- **Exibição:** data, hora e dinheiro num arquivo só de `in/http/pages/`, que a F05 e a F08 reutilizam.
- **Views:** `my-events.ejs`, `new-event.ejs`, `manage-event.ejs`, `publish-event.ejs` e `delete-event.ejs`, com os campos do formulário numa parte comum à criação e à gestão.
- **Testes:** por HTTP em `tests/feature/events/`. Em `tests/_shared/`, um utilitário que cria evento pela tela, para as próximas features; a limpeza apaga os eventos da conta antes dela. A data já passada (M8, M12) usa início a poucos segundos, sem mexer no banco.

### Interfaces

| Rota | Resposta para o dono |
|---|---|
| `GET /organizer/events` | 200, "Meus eventos"; troca a página provisória da F02 |
| `GET /organizer/events/new` | 200, formulário vazio |
| `POST /organizer/events` | M1 a M5 |
| `GET /organizer/events/{id}` | 200, página de gestão |
| `POST /organizer/events/{id}` | M6 a M11, M22 |
| `GET /organizer/events/{id}/publication` | 200, confirmação; publicado, M13; data vencida, M31 |
| `POST /organizer/events/{id}/publication`, sem campos | M12, M13, M26 |
| `GET /organizer/events/{id}/deletion` | 200, confirmação; publicado, M24 |
| `POST /organizer/events/{id}/deletion` | M23 a M25 |
| `GET /assets/price-field.js` e `/assets/masks/price-mask.js`, públicas | 200, o script; só os arquivos que existem, qualquer outro dá 404 |

- Excluir vai a `/deletion` e publicar a `/publication`, e não a verbos HTTP, porque formulário só envia GET e POST (arquitetura, "Interface").
- Fora `/assets/`, todas só para organizador; as de evento, só para o dono dele (M15 a M18).
- Todo POST das páginas, desta feature e da F02, recusa a origem alheia antes de tudo (M27, M28).
- Campos de criar e editar: `name`, `startsAt` (`2027-01-31T21:00`), `venue`, `capacity`, `price` (A19). Ao editar, também `intent`, que com `publish` leva à confirmação; qualquer outro valor só salva.

### Dados

Uma migração, `…_events.sql`, com a tabela `events`; nenhuma coluna aceita nulo:
- `id text` (chave, `evt_` e 16 caracteres aleatórios), `organizer_id text` (referência a `accounts`, com índice; a conta não se apaga enquanto tiver eventos), `name text`, `venue text`, `starts_at timestamptz`, `capacity integer` (`check` ≥ 1), `price_cents integer` (`check` > 0), `status text` (`draft` ou `published`, por `check`), `created_at timestamptz`.
