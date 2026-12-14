# Plano — F02 Contas e acesso

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: O caminho principal é a T03, e não a T01: a spec põe os achados da F01 na primeira etapa. A T01 junta correções independentes porque todas são pequenas.
- A2: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro. O C06, por exemplo, começa na T03 e fecha na T07, quando "Meus ingressos" existe.
- A3: A migração cria `accounts` e `sessions` completas na T03, porque migração aplicada não se edita.
- A4: A página de erro é montada por uma função que não depende do escopo das páginas, porque o endereço mal formado é recusado fora dele (spec A22).
- A5: Um commit por etapa na branch, autorizado para a F02 inteira. Push e PR dependem do usuário.
- A6: Rodado por um agente, o Vitest troca sozinho para o relatório `minimal`, que não lista os arquivos que passaram, e o item Gates do contrato pede essa lista. Por isso o `vitest.config.mjs` fixa o relatório `default`.

## Etapas

- **Branch:** `feat/F02-contas-acesso` (wave 2)
- **Parte de:** `main` com F01 concluída

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | Achados da F01: recusa de argumentos no `up`, `down` e `gates` (spec A19); migração que encerra a própria transação (A21), com a regra no AGENTS.md; log de erro sem dados da conexão no app e no `migrate.ts` (A20); `reporters: ['default']` no `vitest.config.mjs` (A6 deste plano) | M21, M22, M23 | C29, C30, C31 | — | feita |
| T02 | Páginas com layout, estilo e cabeçalho de visitante, "não encontrado" e página de erro, inclusive para endereço mal formado (spec A14, A15, A16, A22); o `/` passa a usar o layout; views na imagem | M16 | C27 | — | feita |
| T03 | Cadastro válido cria a conta e já entra: migração, `Db.transaction` e Unit of Work com os testes de `tests/db/`, senha, sessão, hook de sessão, cabeçalho com o nome; em `tests/_shared/`, cliente com cookies, cadastro de participante e limpeza pelos ids | M1 | C12 | T02 | feita |
| T04 | Recusas do cadastro: campos, e-mail repetido, cadastros simultâneos, corpo grande ou de outro tipo (spec A23); tratador por categoria de `AppError` e o teste que percorre os `errors.ts` | M2, M3, M4, M18 | C09, C10, C11 | T03 | feita |
| T05 | Entrar, com as três contas dos dados iniciais (spec A18) e a seção "Credenciais" do README; links entre entrada e cadastro; apaga as sessões vencidas da conta (A10); em `tests/_shared/`, organizador gravado direto no banco; teste de reinício com conta e sessão que sobrevivem | M5, M6, M19, M20 | C01, C04, C05, C07, C08 | T04 | feita |
| T06 | Sair, e o que acontece com quem já está logado e abre ou envia a entrada ou o cadastro (spec A7, A8) | M8, M9, M10 | C16, C17 | T05 | feita |
| T07 | Áreas do organizador e do participante, com `requireUser` e as páginas provisórias (spec A12, A13): visitante, sessão vencida, papel errado; teste de reinício com o banco fora do ar | M11, M13, M14, M15, M17 | C02, C03, C06, C13, C14, C15, C18, C22, C23, C25, C26, C28 | T01, T06 | feita |
| T08 | Voltar à página pedida depois de entrar ou criar conta, sem levar a outro site; `next` mantido nos links e nos formulários; `next` pelo `Referer` no envio de formulário | M7, M12, M24 | Gates, C19, C20, C21, C24 | T07 | feita |

## Notas
- Formulário enviado sem corpo chega ao handler com `request.body` indefinido, e não vazio: a validação da entrada (M6) precisa tratar esse caso, como o `sign-up.model.ts` (`body: unknown = {}`).
- O hook `onRequest` de um escopo com prefixo roda também no "não encontrado" dele e antes da leitura do corpo. Basta registrar um `setNotFoundHandler` no escopo de `/organizer` e outro no das páginas.
- O `frameworkErrors` do Fastify recebe também `/organizer/%zz`, sem passar por nenhum hook de página.
- `removeAllContentTypeParsers` no escopo das páginas faz JSON e texto darem 415 sem afetar a API. Em endereço que não existe, o 404 vem antes do 415.
- Para rodar só os testes que precisam do ambiente, sem os gates inteiros: um script que chama `startStack(gatesStack({ port, dbPort }))` do `scripts/lib.mjs` e, no mesmo terminal, `GATES_PORT` e `GATES_DB_PORT` com essas portas antes do `npx vitest run <arquivo>`. Chamar de novo recria a imagem e o app com o código atual.
- O cabeçalho sai de `reply.locals.viewer` (`viewer.ts`). O hook de sessão o preenche só depois de ler a sessão: assim, com o banco fora do ar, a página de erro fica sem os links (A14). As rotas de cada área entram na lista do `registerPages`, no `main.ts`.
- O escopo das páginas só lê corpo de formulário (`removeAllContentTypeParsers` e `@fastify/formbody`, em `pages.routes.ts`).
- O tratador de erros das páginas fica em `pages.routes.ts`.
- As regras de nome, e-mail e senha (`account.ts`) recusam sem mensagem: a mensagem é uma por campo, e fica no modelo de `in/`.
- Erro novo de `app`: classe no `errors.ts` do contexto, com a `category`; categoria nova entra em `ErrorCategory` e o `tsc` cobra a tradução em `error-page.ts`. O status dali (conflito: 422) só vale para o erro que o handler não devolveu ao formulário.
- E-mail repetido se detecta com `on conflict (email) do nothing` e 0 linhas, e não pela violação: ela aborta a transação e põe o e-mail no log do PostgreSQL.
- Nos testes: `signUpParticipant()` (`tests/_shared/accounts.ts`) cria pelo formulário, devolve o `Browser` já logado e apaga a conta no fim, se o teste passar; `Browser` (`browser.ts`) guarda os cookies e não segue redirecionamento.
- As áreas ficam em `area.ts`: `restrictToRole` barra visitante e papel errado, e `requireUser(request)` diz quem está logado. Rota nova de área entra em `organizer` (endereço sem o `/organizer`) ou `participant`, no `registerPages` do `main.ts`.
- O `next` de quem abre uma área sem entrar sai de `redirectToLogIn` (`area.ts`); no envio de formulário (POST), do `Referer`.
- Erro de consulta engolido dentro da Unit of Work a faz falhar no fim ("The transaction was rolled back"): `catch` de erro do banco fica fora dela.
- O destino da entrada e do cadastro sai de `destination(role, <formulário ou query>)` (`in/http/pages/destination.ts`). Link para a entrada com volta: `/login` seguido de `nextQuery(<endereço>)`, do mesmo arquivo.
- A entrada e o cadastro recebem `previousToken`, o token do cookie que veio no pedido (vazio sem ele), e apagam essa sessão na mesma transação que grava a nova.
- `redirectLoggedIn(request, reply)` (`destination.ts`) manda quem já está logado ao `next` ou ao destino padrão.
- Formulário recusado (422) fica no endereço do POST, e é esse o `Referer` do envio seguinte: se a sessão vencer ali, a volta depois de entrar é um GET nesse endereço.
- "Sair" só apaga o cookie quando ele veio no pedido: um formulário de outro site chega sem ele (`SameSite=Lax`), e apagar ali deslogaria a pessoa.
- Nos testes: `signUpParticipant(campos, browser)` cadastra num navegador que já existe; `browser.submit(endereço, campos, referer)` manda o `Referer`.
- Nos testes: `logInOrganizer()` (`tests/_shared/accounts.ts`) grava um organizador novo no banco e devolve o `Browser` já logado. Serve também nos testes de reinício, como o `signUpParticipant()`.
- Teste que entra com uma conta dos dados iniciais apaga no fim só a sessão que abriu, nunca a conta.
- Nos testes de reinício: `compose(stack, ['stop', 'db'])`, do `lib.mjs`, para um serviço; o `afterEach` o sobe de novo, para não derrubar os testes seguintes.
