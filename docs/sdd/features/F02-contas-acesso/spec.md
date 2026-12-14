# F02 — Contas e acesso

**Status:** implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; CA-07 a CA-10 e CX-01 têm item no contrato, e cada item aponta uma linha da matriz; todo item de "Provê" e "Consome" diz a interface concreta; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto. O plano da F02 pode começar.

## Em aberto

## Assumido

**Contas e sessão**
- A1: Mensagens da tela, que o rascunho não fixa: "Informe seu nome.", "Informe um e-mail válido.", "A senha precisa ter pelo menos 8 caracteres.", "Já existe uma conta com este e-mail.", "E-mail ou senha incorretos.".
- A2: O cadastro tem só nome, e-mail e senha, sem repetir a senha: são os campos do rascunho ("Quem usa"). Custo aceito: quem errar a digitação perde a conta, porque recuperar senha está fora de escopo.
- A3: O nome é gravado sem os espaços das pontas; só com espaços, conta como vazio. Limites técnicos: nome até 100 caracteres e e-mail até 254, sem caracteres de controle (o PostgreSQL recusa o caractere nulo, e o pedido viraria 500). A senha não tem máximo além do tamanho do corpo do pedido, e espaços nela contam. Acima do limite, vale a mensagem do campo. Não há outra regra sobre o conteúdo do nome: números, símbolos e até um caractere invisível sozinho passam, porque o nome sai sempre escapado e uma lista do que é permitido barraria nomes reais.
- A4: No cadastro, todos os erros de campo aparecem de uma vez. O formulário volta com nome e e-mail preenchidos, e a senha vazia. Na entrada, campo vazio ou e-mail mal formado recebe a mesma mensagem de senha errada.
- A5: O e-mail perde os espaços das pontas e vira minúsculas antes de validar, gravar e buscar, no cadastro e na entrada. Formato: o `z.email()` do zod. A compra pela API (F04) usa a mesma função direto, porque Vendas não importa Contas.
- A6: Entrada com e-mail inexistente responde mais rápido que com senha errada. Não é disfarçado: o cadastro já diz se um e-mail tem conta (RN-01).
- A7: Dá para estar logado em vários navegadores ao mesmo tempo, e "Sair" encerra só a sessão daquele.
- A8: Quem já está logado e abre a entrada ou o cadastro vai direto ao destino. Se os envia mesmo assim, a sessão nova substitui a anterior, que deixa de valer.
- A9: Cadastro é uma transação: conta e sessão são gravadas juntas. Por isso o `transaction` do `Db` e a Unit of Work nascem aqui (spec da F01, A19). O cálculo da senha fica fora dela, para a transação ser curta.
- A10: A sessão vale 7 dias a partir da entrada e não se renova. As vencidas de uma conta são apagadas quando ela entra de novo; não há limpeza periódica.
- A11: O cookie não leva `Secure`, porque o produto roda em `http://localhost`. Cookie não separa portas: num mesmo navegador, dois checkouts no ar dividem a sessão, e entrar num sai do outro.

**Páginas**
- A12: "Meus eventos" (`/organizer/events`) e "Meus ingressos" (`/my-tickets`) nascem aqui como páginas provisórias, só com o título e um aviso, para o acesso ser testado de verdade. A F03 e a F05 trocam o conteúdo e mantêm endereço e título. O `/` continua provisório até a F05, agora com o layout.
- A13: Endereço que não existe dentro de `/organizer/` também pede para entrar ao visitante (PRD A19 fala em "endereço da área") e dá "não encontrado" só ao organizador.
- A14: Toda página tem o cabeçalho: visitante vê "Entrar" e "Criar conta"; logado, o nome, "Meus eventos" ou "Meus ingressos" conforme o papel, e o botão "Sair". Na página de erro, sem saber quem está logado (banco fora do ar), o cabeçalho mostra só o nome do produto.
- A15: O estilo é um CSS curto dentro do layout, sem arquivo estático nem biblioteca. A F02 não tem JavaScript na tela.
- A16: Páginas respondem com `Cache-Control: no-store`, para o botão "voltar" não mostrar a área depois de sair.
- A17: Nos contratos, as telas são conferidas por HTTP (arquitetura D2), sem navegador.
- A22: Endereço mal formado (`/%zz`) é recusado pelo Fastify antes das rotas, sem saber quem pediu: a página sai com o cabeçalho de A14 para erro, também dentro de `/organizer`. A resposta desse caso na API é da F04.
- A23: As páginas só aceitam corpo de formulário; JSON ou texto dá 415. A API continua aceitando JSON.
- A24: `Referer` de outro site conta como ausente (M12): a página em que a pessoa estava não é do produto. Nas páginas de entrada e de cadastro, os links "Entrar" e "Criar conta" do cabeçalho também mantêm o `next`.
- A25: Quem entra com `next` de uma área do outro papel vai para ele e recebe o 403 da área (M7, M13): a mensagem explica por que a página não abriu.

**Dados iniciais**
- A18: Contas no README, seção "Credenciais":

  | Conta | E-mail | Senha |
  |---|---|---|
  | Organizador A | `organizador.a@catraca.test` | `organizador-a-123` |
  | Organizador B | `organizador.b@catraca.test` | `organizador-b-123` |
  | Participante | `participante@catraca.test` | `participante-123` |

  Estas senhas ficam no código e no README porque o rascunho as exige lá; a regra de senha fora de arquivo vale para todas as outras. A chave de parceiro entra com a F04.

**Harness (achados da avaliação da F01, corrigidos na primeira etapa do plano)**
- A19: `up`, `down` e `gates` recusam argumento desconhecido e qualquer opção começada por `--wipe` que o npm tenha engolido. Outra opção engolida (`npm run gates --foo`) continua passando calada: o npm a mistura com a configuração dele, e não dá para distinguir.
- A20: O log de um erro leva só tipo, mensagem, código e pilha, também no erro que o causou (`cause`). O `detail` do PostgreSQL fica de fora, porque traz valores da linha, como e-mail. Vale para todo erro logado pelo app, não só para a queda da conexão, e para a falha do `migrate.ts`, que continua mostrando o arquivo e a mensagem do banco.
- A21: O executor guarda o id da transação que abriu e, depois de rodar o arquivo, pergunta ao banco o estado dela (`pg_xact_status`). Sem erro, qualquer estado que não seja "em andamento" reprova. Com erro, o executor faz `rollback` antes de perguntar, e só "confirmada" acusa a migração: é o `commit` seguido de erro, o caso do achado A5. Se nem a pergunta funciona (conexão caída), vale o erro original. Mensagem: "<arquivo> não pode ter begin, commit nem rollback: cada migração já roda numa transação. Parte dela pode ter ficado no banco. Corrija o arquivo e apague os dados com `npm run down -- --wipe-data`.", seguida do erro do banco, se houve. Um `begin` sozinho não encerra nada e passa. Os gates partem de um banco novo e reprovam essa migração antes da `main`.

## Contexto
- **Cobre:** CA-07, CA-08, CA-09, CA-10, CX-01; R13, RN-01; achados A1 a A5 da avaliação da F01 (`../F01-ambiente-harness/avaliacoes/2026-12-14-123530-c7137bd.md`)
- **Provê:**
  - organizador logado → área `/organizer` e `requireUser(request)` ("Interfaces") → F03
  - participante logado → área do participante e `requireUser(request)` → F05
- **Consome:** ambiente no ar com dados iniciais e gates → `npm run up`, `npm run gates` e a lista de passos de `src/out/postgres/initial-data.ts` (spec da F01, "Migrações e dados iniciais")
- **Jornadas:** J1.3–4, J2.1–2, J2.4d, J3.1, J3.10, J7.1, J7.3
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** nenhuma

## Fluxo

- **Entrada:** páginas e formulários no navegador; e a carga dos dados iniciais, na subida.
- **Saída:** conta e sessão gravadas, cookie no navegador e a página de destino; ou o formulário de volta com as mensagens.

### Todo pedido de página
1. Se há cookie de sessão, busca no banco a sessão válida e a conta dela, e guarda o usuário no pedido.
   1a. Sem cookie, ou sessão desconhecida, encerrada ou vencida: segue como visitante.
   1b. Banco fora do ar: página de erro (500), nunca a entrada.
2. Se o endereço é de uma área, confere o acesso antes de ler o corpo do pedido.
   2a. Visitante ou sessão vencida: vai para `/login`, levando em `next` o endereço que pediu. Se enviou um formulário, `next` é a página em que ele estava, e nada é gravado.
   2b. Papel errado: página de acesso negado (403), antes de buscar qualquer dado.
3. Chama o handler da página.
   3a. Endereço que não existe: página de "não encontrado".

### Criar conta
1. `GET /signup` mostra o formulário, com a regra da senha na tela.
2. `POST /signup` valida os campos.
   2a. Algum inválido: o formulário volta com as mensagens.
3. Calcula o hash da senha e, numa transação, grava a conta de participante e a sessão.
   3a. E-mail já usado, inclusive por outro cadastro simultâneo: nada é gravado, e o formulário volta com a mensagem.
4. Manda o cookie e redireciona ao destino: o `next`, se for um endereço do próprio produto, ou, se ele é vazio, ausente ou inválido, o padrão do papel: organizador, "Meus eventos"; participante, a vitrine.

### Entrar e sair
1. `POST /login` busca a conta pelo e-mail e confere a senha.
   1a. Conta inexistente ou senha errada: o formulário volta com a mesma mensagem.
2. Grava uma sessão nova, apaga a anterior deste navegador e as vencidas da conta, manda o cookie e redireciona ao destino.
3. `POST /logout` apaga a sessão no banco e o cookie, e redireciona à vitrine.

### Dados iniciais
1. A cada subida, depois das migrações, insere as três contas que ainda não existem (A18); as que existem ficam como estão.

## Matriz de decisão

| # | Situação | Sessão | Ação | Resultado |
|---|---|---|---|---|
| **Contas** | | | | |
| M1 | Cadastro válido | — | Grava conta de participante e sessão | 303 ao destino, já logado |
| M2 | Cadastro com campo vazio, ausente, mal formado, acima do limite, ou senha com menos de 8 | — | Nada | 422, formulário com a mensagem de cada campo, nome e e-mail mantidos, senha vazia |
| M3 | Cadastro com e-mail de qualquer conta, inclusive de organizador; mesmo com maiúsculas ou espaços nas pontas | — | Nada | 422, "Já existe uma conta com este e-mail." |
| M4 | Dois cadastros simultâneos com o mesmo e-mail | — | Grava um | Um 303; o outro, 422 como M3 |
| M5 | Entrada correta, de organizador ou participante | — | Grava sessão | 303 ao destino: organizador, `/organizer/events`; participante, `/` |
| M6 | Entrada com e-mail inexistente, senha errada ou campo vazio | — | Nada | 422, "E-mail ou senha incorretos.", igual em todos |
| M7 | Entrada ou cadastro com `next` | — | Como M1 ou M5 | `next` do produto: vai para ele. Vazio, ausente, inválido ou de outro site: destino padrão |
| M8 | Abre a entrada ou o cadastro | Válida | Nada | 303 ao destino |
| M9 | Envia a entrada ou o cadastro | Válida | Como M1 ou M5, e apaga a sessão anterior | 303; o cookie antigo deixa de valer |
| M10 | Sair | Qualquer | Apaga a sessão, se houver | 303 para `/`; o cookie antigo deixa de valer |
| **Acesso** | | | | |
| M11 | Abre endereço de uma área | Ausente, desconhecida, encerrada ou vencida (7 dias) | Nada | 303 para `/login?next=<endereço>`, sem nada da área |
| M12 | Envia formulário de uma área | Ausente ou vencida | Nada gravado | 303 para `/login`, com `next` = página do formulário; sem `Referer`, sem `next` |
| M13 | Qualquer endereço de `/organizer` | Participante | Nada | 403, "Esta área é só para organizadores.", igual para todo endereço da área |
| M14 | "Meus ingressos" | Organizador | Nada | 403, "Esta área é só para participantes." |
| M15 | Endereço da área certa | Papel certo | — | 200; endereço que não existe na área: como M16 |
| **Páginas** | | | | |
| M16 | Endereço que não existe, ou mal formado (`/%zz`) | Qualquer | — | 404 (mal formado: 400, A22), "Página não encontrada." |
| M17 | Banco fora do ar | Válida | Nada | 500, "Não foi possível concluir. Tente de novo."; o log registra o erro sem dados da conexão (A20); com o banco de volta, a mesma sessão funciona |
| M18 | Corpo grande demais ou de tipo não aceito | — | Nada | 413 ou 415 (A23), na página de erro de M17 |
| **Dados iniciais** | | | | |
| M19 | Primeira subida | — | Insere as três contas | As três entram |
| M20 | Subir de novo, com ou sem derrubar | Aberta antes | Nada novo | Sai 0; contas e sessões de antes continuam valendo |
| **Harness** | | | | |
| M21 | `up` ou `gates` com argumento desconhecido ou `--wipe…` engolido pelo npm | — | Nada | Sai 1, com o uso certo |
| M22 | `down` com `--wipe…` engolido pelo npm | — | Nada | Sai 1, com o uso certo; produto segue no ar |
| M23 | `up` com migração que encerra a transação por conta própria, com ou sem erro depois do `commit` | — | Para na hora (A21) | Sai 1; cita o arquivo e o que fazer; não registra a migração |
| M24 | `gates` num clone limpo | — | Roda também os testes da F02 | Sai 0 |

Cada linha é um caso de teste. A matriz passa das ~15 linhas porque junta os achados da F01 (M21–M23) e as páginas comuns (M16–M18); dividir criaria uma feature fora do PRD para quatro casos curtos. Só os gates provam a sessão vencida (M11), mudando o vencimento no banco, e o corpo recusado pelo Fastify (M18); o contrato prova a sessão encerrada e a desconhecida.

## Regras desta feature

## Decisões técnicas

As convenções das páginas (formulários, erros, áreas, volta depois de entrar, texto escapado) estão em arquitetura, "Páginas".

### Código
- **`app/accounts/`:** `account.ts` (tipo, papéis `organizer` e `participant`, regras de nome, e-mail e senha em zod, criação do id), `password.ts` (hash e conferência), `session.ts` (token, hash do token, vencimento); casos de uso `sign-up`, `log-in`, `log-out` e `authenticate-session`; portas `account.repository.ts` e `session.repository.ts`; `errors.ts` com `EmailTakenError` e `InvalidCredentialsError`. `app/shared/` ganha `errors.ts` (`AppError` e só as categorias usadas) e `unit-of-work.ts`.
- **E-mail repetido:** quem decide é a restrição única do banco, traduzida para `EmailTakenError`. Sem consulta antes: ela não garantiria nada com dois cadastros simultâneos (M4) e daria a mesma mensagem.
- **Senha:** `crypto.scrypt` com N=16384, r=8, p=5 e sal de 16 bytes por conta, gravada com os parâmetros. É uma das combinações que a OWASP recomenda, cabe no limite de memória padrão do Node e levou cerca de 150 ms nesta máquina. Fica em `app` sem porta, porque não faz I/O nem terá outra implementação.
- **Sessão:** token de 32 bytes aleatórios no cookie; no banco fica só o SHA-256 dele, para uma cópia do banco não dar acesso a ninguém. O vencimento é conferido no SQL.
- **`in/http/pages/`:** um plugin abre o escopo das páginas, com cookie, formulário, EJS, hook de sessão, "não encontrado" e tratador de erros; `/health` e a API de parceiros ficam fora dele. Dentro, dois escopos com o hook de papel: organizador, com prefixo `/organizer` e "não encontrado" próprio (A13), e participante, sem prefixo, porque a compra da F05 fica em outro endereço. O `main.ts` passa a lista de rotas de cada escopo; F03 e F05 só acrescentam à lista. Os hooks são `onRequest`, para o visitante ser barrado antes de o corpo ser lido.
- **Tratador de erros:** `AppError` por categoria e o resto como erro inesperado. Um teste percorre os `errors.ts` e confere que cada classe tem tradução nas páginas; a da API entra com a F04.
- **`Db.transaction`** e Unit of Work como em arquitetura, "Organização": `query` usa a conexão da transação aberta, `FOR UPDATE` fora dela é erro, e abrir uma dentro de outra também. Testes em `tests/db/`: desfaz tudo quando algo falha, e duas transações simultâneas não trocam de conexão.
- **Views** em `src/in/http/views/`, copiadas para a imagem pelo `Dockerfile`, porque o `tsc` não as leva.
- **Dependências novas:** `@fastify/view`, `ejs`, `@fastify/formbody`, `@fastify/cookie`.
- **Harness:** a recusa de argumentos fica no `lib.mjs`, usada pelos três comandos antes de qualquer outra conferência. O AGENTS.md passa a dizer que migração não leva `begin`, `commit`, `rollback` nem `create index concurrently`.
- **Log (A20):** uma função só, na raiz de `src/`, reduz o erro ao que pode ser logado; `in` e `out` não importam um ao outro, então os pontos de entrada a usam: o `main.ts` a passa ao `createServer` como serializador, e o `migrate.ts` a aplica a toda falha que imprime.
- **Endereço mal formado (A22):** opção `frameworkErrors` do `createServer`, que roda fora do escopo das páginas.
- **Testes:** por HTTP em `tests/feature/accounts/`. Utilitários em `tests/_shared/`, para as próximas features: cliente com cookies, cadastro de participante, organizador gravado direto no banco (arquitetura A14) e limpeza pelos ids criados.

### Interfaces

| Rota | Quem | Resposta |
|---|---|---|
| `GET /signup`, `GET /login` (`?next=`) | Visitante | 200, formulário; cada página tem link para a outra e mantém o `next`. Logado: M8 |
| `POST /signup` (`name`, `email`, `password`, `next`) | Todos | M1–M4, M7, M9 |
| `POST /login` (`email`, `password`, `next`) | Todos | M5–M7, M9 |
| `POST /logout` | Todos | M10 |
| `GET /organizer` | Organizador | 303 para `/organizer/events` |
| `GET /organizer/events` | Organizador | 200, "Meus eventos", provisória (A12) |
| `GET /my-tickets` | Participante | 200, "Meus ingressos", provisória (A12) |
| `GET /` | Todos | 200, provisória, com o cabeçalho (A14) |

- Formulários em `application/x-www-form-urlencoded`. "Sair" é um formulário, e não um link; `GET /logout` não existe.
- Cookie `catraca_session`: `HttpOnly`, `SameSite=Lax`, `Path=/` e prazo de 7 dias (arquitetura A6).
- Para F03 e F05: `requireUser(request)` devolve `{ id, role, name }` e lança erro fora de uma área.

### Dados

Uma migração, `…_accounts_and_sessions.sql`:
- `accounts`: `id text` (chave, `usr_` e 16 caracteres aleatórios), `role text` (`organizer` ou `participant`, por `check`), `name text`, `email text` (único), `password_hash text`, `created_at timestamptz`; nenhuma coluna aceita nulo.
- `sessions`: `token_hash text` (chave), `account_id text` (referência a `accounts`, apagada junto com ela, com índice), `expires_at timestamptz`, `created_at timestamptz`; nenhuma coluna aceita nulo.
