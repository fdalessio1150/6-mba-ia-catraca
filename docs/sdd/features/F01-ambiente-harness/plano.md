# Plano — F01 Ambiente e harness

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A regra "os gates passam na base da branch" não vale para a F01, porque eles nascem nela (T03). Até T03, uma etapa fecha com o `npm test` dos unitários e com os itens do contrato que ela cobre rodados à mão num clone novo do commit da etapa, como manda o "Estado" do contrato. Nunca no checkout de trabalho: o `git clean -xdf` do C01 apagaria o que não está no git.
- A2: O Vitest nasce em T01, só com o unitário do caso de uso de saúde, para o primeiro teste já falhar antes do código. Os projetos `main` e `restart` e os testes contra a stack chegam com T05 e T08.
- A3: O `.gitignore` (spec A14) entra em T01, porque sem a exceção `!src/out/` o código de `src/out/` não chega ao commit. A conferência de arquivos ignorados entra com os gates (T03).
- A4: Em T02, o C13 é conferido só com o volume do produto. A parte do volume dos gates é conferida em T05, quando os gates passam a deixar um volume depois de uma falha.
- A5: TypeScript fixado em 6.0 (spec, "Gates"): o typescript-eslint 8.75 aceita só `typescript` abaixo de 6.1, e o `latest` do npm já é o 7.

## Etapas

- **Branch:** `feat/F01-ambiente-harness` (wave 1)
- **Parte de:** `main`, sem feature concluída antes

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | `npm run up` sobe do clone limpo: compose e imagem, esqueleto de `src/` com `/` e `/health` nas três pastas, `Db.query`, executor de migrações com a migração de fuso, dados iniciais sem passos, `lib.mjs` (nome do projeto e imagem: spec A3, A25, A26), `up.mjs` no caminho feliz e `npm run compose` (spec A1) | M1 | C01, C02, C03 | — | feita |
| T02 | `npm run down` (spec A28; `--wipe-data`, A5; "nada no ar") e subida repetida que não recria nem perde dados; SIGTERM no app (spec A24) | M4, M7, M8, M9, M16 | C04, C05, C10, C11, C13 | T01 | feita |
| T03 | `npm run gates` sem stack: conferência de arquivos ignorados e os quatro verificadores (spec "Gates", A29–A31), uma linha por verificador, e o Vitest `main` com o teste de arquitetura | — | Gates (sem a stack) | T01 | feita |
| T04 | Prova das regras: violar de propósito cada regra do ESLint e do dependency-cruiser, ver o gate falhar e desfazer; o resultado vai para as Notas (spec, "Gates") | — | — | T03 | feita |
| T05 | Gates com a stack própria: projeto e portas próprios (spec A3, A27), `compose.gates.yaml`, `tests/_shared/`, etapa 1 do Vitest contra o app dos gates, teste do executor de migrações (`tests/db/`) e do padrão do nome das migrações; quando tudo passa, derruba com o volume; quando algo falha, grava os logs (A8), derruba e mantém o volume; `--wipe-data` remove esse volume (A4 deste plano) | M10, M11, M12, M16 | Gates, C13, C14, C15, C16, C17 | T02, T03 | feita |
| T06 | Checagens antes de iniciar, nos três comandos: Node, Docker e Compose (spec A23, A6) e porta (A27), com os unitários do `lib.mjs` (mensagens e nome do projeto) | M2, M3, M6 | C06, C07, C12, C19 | T02, T03 | feita |
| T07 | Migração ou carga dos dados iniciais que falha impede a subida, com o arquivo e o erro do banco (spec A4) | M5 | C08, C09 | T01 | feita |
| T08 | Etapa 2 dos gates: projeto `restart` do Vitest; reinício pelo `lib.mjs`, com uma tabela de teste que sobrevive e a migração aplicando 0 | M4, M9 | C04, C05 | T05 | feita |
| T09 | Gates interrompidos: SIGINT e SIGTERM, `down` num processo destacado, saída 130 (spec, "Gates") | M13 | C18 | T05 | feita |
| T10 | AGENTS.md, CLAUDE.md e README (spec A12, A13 e "AGENTS.md") | — | C22, C23 | T02, T05 | feita |
| T11 | Corrigir achados A5, A6 e A7 (`avaliacoes/2026-12-14-100339-f6615cf.md`): `LogController` (A43), `--log-level error` no `migrate` (A42), `--wipe-data` com as imagens (A41) e a linha dele no README e no AGENTS.md | M16, M18 | C27, C28, C29 | T10 | feita |
| T13 | Tirar o balanceador e a segunda instância (arquitetura D3); lista completa em "T13", abaixo | M1, M3, M4, M5, M18 | Gates, C01, C02, C03, C04, C06, C08, C09, C22, C23, C28, C29 | T11 | feita |
| T14 | Corrigir os achados A3 e A4 (`avaliacoes/2026-12-14-114442-33e2c4d.md`): o executor recusa migração aplicada que mudou ou sumiu (spec A15) e nome fora do padrão (A47) | M20, M21 | C32, C33, C34 | T13 | feita |
| T15 | Corrigir os achados A1, A2 e A5: um comando de cada vez por ambiente (spec A7, A46) e a opção engolida pelo npm (A48) | M19, M22 | C30, C31, C35 | T13 | feita |
| T16 | Corrigir o achado A6: ESLint 10, com o Node mínimo em 22.13 (spec A34) | M6, M23 | Gates | T13 | feita |

O achado A7 era do contrato (`CONTAINERS` sem os parados) e já está corrigido nele.

### T13

- **Compose:** um serviço `app` no lugar de `app1` e `app2`, com a porta publicada (`…:3000`); saem o `lb`, o `INSTANCE` e a pasta `nginx/`.
- **`scripts/lib.mjs`:** `startStack` constrói e sobe só o `app`; `checkPort` reconhece a porta pelo `app` (`compose port app 3000`); `waitForHealth` mostra o log do `app`; saem o `CATRACA_NGINX_HASH` e os comentários sobre o nginx. No `lib.d.mts`, sai o `compose`, que só o teste removido importava. Conferir também as mensagens do `gates-run.mjs` e do `up.mjs`.
- **`src/`:** saem `INSTANCE` do `env.ts`, `instance` do `http.config.ts` e do `main.ts` e o `X-Instance` do `server.ts`; o log usa a base padrão do Fastify, que já traz o host. O `X-Request-Id` fica.
- **Testes que saem com o comportamento, pela spec:** `tests/restart/stopped-instance.spec.ts` e `tests/feature/load-balancing.spec.ts`. No lugar do segundo, `tests/feature/health.spec.ts`: `/` e `/health` respondem 200, com o `X-Request-Id` recebido de volta.
- **Testes que se ajustam:** `restart.spec.ts` (2 containers, e não 4), `lib.spec.ts` (serviço `app`), `env.spec.ts` (outra variável no lugar de `INSTANCE`), comentário do `tests/_shared/stack.ts`.
- **README.md:** a seção "Duas instâncias (D3)" vira "Um container, pronto para vários pods (D3)"; em D5, o worker roda no processo do app.
- **AGENTS.md:** descrição do `npm run up`, `logs app` e parar e voltar o `app`; a linha dos gates já avisa "um por checkout de cada vez".
- **Conferência final:** `grep -rniE 'nginx|balancead|x-instance|app1|app2' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=logs --exclude-dir=referencias --exclude-dir=avaliacoes .` só acha a alternativa descartada em D3 e esta etapa. Antes de trocar o compose, `npm run down` no checkout; container antigo que sobrar sai pelo `--remove-orphans`.

## Notas
- Cabeçalho com maiúsculas (`X-Request-Id`) só sai assim por `reply.raw.setHeader`; o `reply.header` do Fastify o manda em minúsculas.
- O aviso "No services to build" do `docker compose run` é inofensivo; nenhuma opção do compose o desliga, só o `docker --log-level error` antes do `compose` (spec A42). Nos `up`, o `--no-build` o evita.
- O fim do log do serviço que falha sai do `lib.mjs`, e aparece também nos gates; a sugestão de `npm run down` fica só no `up.mjs`, porque os gates derrubam sozinhos.
- O executor de migrações não faz `rollback`: fechar a conexão desfaz a transação, e assim a queda do banco não esconde o arquivo e o erro.
- O `provenance: false` do compose só faz diferença no armazenamento do containerd, que esta máquina não usa; aqui não dá para ver o problema que ele evita.
- `stopStack` e `gatesStack`, do `lib.mjs`, já servem aos gates (T05): `stopStack` devolve o que existia e não faz nada quando o projeto está vazio.
- O `down` só remove a imagem do checkout com `--wipe-data`, por `removeImage`, do `lib.mjs`, e não pelo `stopStack`: os gates o chamam com `wipeData` a cada execução e refariam o build.
- Os gates rodam o Vitest por `npm run -s test -- --project main`; um projeto novo do Vitest entra em `vitest.config.mjs`, e uma pasta nova de testes, no `include` do projeto.
- O teste de arquitetura já prova as próprias regras com exemplos errados; T04 cobre só o ESLint e o dependency-cruiser.
- Handler síncrono do Fastify responde por `reply.send`; devolver o valor só funciona em função `async`.
- Prova das regras: toda regra própria do ESLint e do dependency-cruiser reprova a violação dela, com `import type`, caminho relativo e import dinâmico nas do dependency-cruiser, e em `app`, `in`, `out` e na raiz de `src/` nas do ESLint que se repetem por bloco (spec A30); os usos permitidos (Vendas → Eventos, Painel → Vendas, zod em `app`, `../` em teste) passam. São 109 casos, sem nenhum fora do esperado; com a configuração quebrada de propósito, os casos afetados acusam.
- Os verificadores não pegam desvio deliberado: `globalThis.process.env`, `createRequire` e `import()` dinâmico com `../` passam (as fronteiras entre pastas valem também para o `import()`). Quem revisa o PR olha isso.
- Regra nova ou mudada em `eslint.config.mjs` ou `.dependency-cruiser.mjs` se prova do mesmo jeito, num clone descartável: violar, ver reprovar e descartar.
- Os testes acham a stack por `GATES_PORT` e `GATES_DB_PORT`, que o `gates-run.mjs` passa ao Vitest e só `tests/_shared/stack.ts` lê. `runningStack()`, do mesmo arquivo, devolve a stack dos gates com essas portas, para o teste que para ou sobe containers pelo `lib.mjs`.
- `npm test` sem a stack falha nos testes de `tests/db/` e `tests/feature/`, com a mensagem que manda usar `npm run gates`; `npx vitest run src tests/architecture` roda sem ela.
- O erro que impede um container de iniciar fica em `State.Error` do `docker inspect`; é por ele que a porta ocupada é reconhecida, sem capturar a saída do compose.
- `readLogs`, do `lib.mjs`, devolve o log de todos os containers do projeto; o segundo argumento são opções do `docker compose logs`, como o serviço e o `--tail`.
- `checkDocker` e `checkPort`, do `lib.mjs`, recebem como último argumento a função que chama o Docker, e os unitários de `tests/scripts/` a trocam; por isso eles rodam sem Docker. O `npm run compose` não faz as checagens.
- O `lib.d.mts` é escrito à mão, e nenhum verificador o compara com o `lib.mjs`: quem muda a assinatura de uma função exportada muda os dois. Ele traz só o que os testes importam.
- Teste que para ou sobe container fica em `tests/restart/` e devolve a stack inteira no ar no fim; consulta ao banco nele usa `queryOnce`, porque um pool aberto quebra quando o banco cai.
- A sequência dos gates fica em `gates-run.mjs`; o `gates.mjs` só cuida da interrupção. Etapa nova dos gates entra no primeiro.
- O `exec` no script `gates` do `package.json` é necessário: sem ele, um SIGTERM mandado só ao `npm` mata o `sh` do meio e deixa os gates rodando sozinhos. O knip não entende o `exec`, e por isso os scripts dos gates são entradas no `knip.json`.
- O `docker compose up` 5.0.1, interrompido enquanto cria containers com a saída num terminal, às vezes trava; por isso a espera pelo grupo tem prazo de 10 s antes do SIGKILL.
- `withLock`, do `lib.mjs`, é a trava de um comando por ambiente; só `up.mjs`, `down.mjs` e `gates.mjs` a pegam. `startStack` e `stopStack` não, porque os testes de reinício os chamam de dentro dos gates, que já a seguram.
- Ao trocar a versão do ESLint, compare `npx eslint --print-config <arquivo>` antes e depois: regra que some não dá erro.
