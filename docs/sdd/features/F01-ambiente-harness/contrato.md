# Contrato — F01 Ambiente e harness

**Status:** aprovado
> **Pronto quando:** todo critério da feature no PRD (CA) e todo critério cross-feature atribuído a ela (CX) aparece no mapeamento com pelo menos um item; todo item tem uma ação só e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git e Node.js LTS ≥ 22.13; nada mais instalado no host. Nenhum outro checkout da Catraca com o produto no ar na porta 8081 (se houver, `npm run down` nele).

**Estado:** um clone limpo, numa pasta vazia, do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT" && git rev-parse HEAD`. Todos os comandos rodam na raiz dele. Nenhum container nem volume do clone existe antes do C01.

**Arquivos:**
- `db/migrations/29991231235959_quebrada.sql`, criado pelo avaliador no clone, com `select from nada_existe;`. Usado por: C08.
- `db/migrations/errado.sql`, criado pelo avaliador no clone, com `select 1;`. Usado por: C34.
- `tests/feature/zz-falha.spec.ts`, criado pelo avaliador no clone, com `import { test, expect } from 'vitest'; test('falha de propósito', () => expect(1).toBe(2));`. Usado por: C16.

**Ordem:** os itens rodam nesta sequência, porque cada um parte do estado deixado pelo anterior: Gates, C15, C19, C07, C12, C11, C06, C01, C02, C03, C29, C28, C04, C10, C05, C30, C32, C33, C34, C35, C14, C18, C13, C27, C08, C09, C16, C17, C31, C22, C23. O primeiro é o item Gates, com nada no ar, antes de qualquer subida.

**Configuração:**
- Endereço do produto: `export WEB=http://localhost:8081` (README, "Endereços"); os itens usam `$WEB`.
- `SQL "<sql>"` abrevia `npm run -s compose -- exec -T db psql -U catraca -d catraca -tAc "<sql>"`.
- `CONTAINERS` abrevia `docker ps -a --format '{{.Names}}' | grep "^catraca-catraca-"`: os containers do clone, do produto e dos gates, no ar ou parados (o nome do projeto começa pela pasta do clone, `catraca`).
- `IDS` abrevia `docker ps --format '{{.ID}} {{.Names}}' | grep " catraca-catraca-" | sort`: o id de cada container do clone.
- `VOLUMES` abrevia `docker volume ls --format '{{.Name}}' | grep "^catraca-catraca-"`.
- `IMAGES` abrevia `docker image ls --format '{{.Repository}}' | grep -E "^$P(-gates)?$"`, com `P=$(npm run -s compose -- config | sed -n 's/^name: //p')`: as imagens do clone, do produto e dos gates. O nome exato evita contar a imagem de outro clone.
- `STATUS` abrevia `curl -s -o /dev/null -w "%{http_code}\n" $WEB/`; `000` quer dizer que nada respondeu.
- Nenhuma chave ou segredo é necessário.

**Dependências externas:** acesso ao Docker Hub e ao registro do npm na primeira subida, para baixar as imagens base e os pacotes.

## Gates

- **Gates do projeto** — `npm run gates`, com o produto fora do ar — sai com 0: a saída mostra os quatro verificadores (`tsc`, ESLint, dependency-cruiser, knip), cada um com `ok`, e a conferência de arquivos ignorados com `ok` (nenhum arquivo de `src/`, `tests/`, `db/` e `scripts/` ignorado pelo git), e o Vitest com pelo menos um arquivo de teste e nenhum falho; a saída não tem `npm warn deprecated`.
- **matriz:** M10, M23

## Itens

### Subir

#### `C01` — sobe a partir do clone limpo
- **dado:** o clone sem nada dele no ar, depois de `git clean -xdf` (apaga o `node_modules` e o que mais os gates deixaram no host, para a subida partir de um clone limpo de verdade)
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - a saída mostra "migrações aplicadas: N", com N ≥ 1
  - a saída mostra "dados iniciais carregados"
  - a saída mostra `http://localhost:8081`
- **matriz:** M1

#### `C02` — produto acessível
- **dado:** o produto no ar, subido por `npm run up`
- **quando:** `STATUS`
- **então:**
  - `200`
- **matriz:** M1

#### `C03` — saúde
- **dado:** o produto no ar
- **quando:** `curl -s $WEB/health`
- **então:**
  - `{"status":"ok"}`
- **matriz:** M1

#### `C04` — sobe de novo sem derrubar
- **dado:** o produto no ar, com `SQL "create table f01_probe (x int); insert into f01_probe values (42)"` já executado; anote a saída de `IDS`
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - a saída mostra "migrações aplicadas: 0" e "dados iniciais carregados"
  - `IDS` mostra os mesmos ids de antes: nada foi recriado
  - `SQL "select x from f01_probe"` devolve `42`
- **matriz:** M4

#### `C05` — sobe depois de derrubar, com os dados de antes
- **dado:** a tabela `f01_probe` com o valor 42, gravada como em C04, e o produto derrubado por `npm run down`
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - a saída mostra "migrações aplicadas: 0" e "dados iniciais carregados"
  - `SQL "select x from f01_probe"` devolve `42`
- **matriz:** M9

#### `C06` — porta ocupada por outro programa
- **dado:** o produto fora do ar e outro programa escutando a porta 8081 (`node -e "require('net').createServer().listen(8081)" &`; encerre-o depois do item)
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a mensagem cita a porta 8081 e a variável `CATRACA_PORT`
  - `CONTAINERS` não lista nada
- **matriz:** M3

#### `C07` — Docker indisponível na subida
- **dado:** qualquer estado; o Docker fica inacessível só para este comando, pela variável na própria linha (não exporte: os itens seguintes precisam do Docker)
- **quando:** `DOCKER_HOST=unix:///nao/existe npm run up`
- **então:**
  - sai com 1
  - a mensagem diz que o Docker não está respondendo e o que fazer
- **matriz:** M2

#### `C08` — migração quebrada impede a subida
- **dado:** o produto fora do ar e o arquivo `db/migrations/29991231235959_quebrada.sql` (Pré-requisitos, "Arquivos")
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a saída cita `29991231235959_quebrada.sql` e o erro do banco
  - `STATUS` dá `000`
- **matriz:** M5

#### `C09` — corrigida a migração, sobe
- **dado:** o estado deixado por C08, com o arquivo `29991231235959_quebrada.sql` apagado
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - `STATUS` dá `200`
- **matriz:** M5

#### `C28` — subida sem aviso do compose
- **dado:** o produto no ar
- **quando:** `npm run up >"$W/up.log" 2>&1; echo "saida=$?"; grep -c "No services to build" "$W/up.log"`
- **então:**
  - `saida=0`
  - `0`
- **matriz:** M18

#### `C29` — log do app sem aviso de depreciação
- **dado:** o produto no ar, com pelo menos um pedido já respondido
- **quando:** `npm run -s compose -- logs app >"$W/app.log"; grep -ci deprecat "$W/app.log"; grep -c '"requestId"' "$W/app.log"`
- **então:**
  - o primeiro número é `0`
  - o segundo é 1 ou mais: o log continua com o id do pedido
- **matriz:** M18

#### `C30` — duas subidas ao mesmo tempo
- **dado:** a tabela `f01_probe` com o valor 42, gravada como em C04, e o produto derrubado por `npm run down`
- **quando:** `npm run up >"$W/a.log" 2>&1 & A=$!; npm run up >"$W/b.log" 2>&1 & B=$!; wait $A; echo "a=$?"; wait $B; echo "b=$?"`
- **então:**
  - `a=0` e `b=0`
  - `cat "$W/a.log" "$W/b.log"` tem, em um dos dois, o aviso de que está esperando outro comando deste checkout
  - `STATUS` dá `200`
  - `SQL "select x from f01_probe"` devolve `42`
- **matriz:** M19

#### `C32` — migração aplicada e depois editada
- **dado:** o produto no ar, e `M=$(ls db/migrations/*.sql | head -1); echo "-- mudou" >> "$M"` já executado
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a saída cita o nome do arquivo e diz que ele mudou depois de aplicado
  - depois de `git checkout -- db/migrations`, `npm run up` sai com 0
- **matriz:** M20

#### `C33` — migração aplicada e depois apagada
- **dado:** o produto no ar, e `rm "$(ls db/migrations/*.sql | head -1)"` já executado
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a saída cita o nome do arquivo e diz que ele não existe mais
  - depois de `git checkout -- db/migrations`, `npm run up` sai com 0
- **matriz:** M20

#### `C34` — nome de migração fora do padrão
- **dado:** o produto no ar e o arquivo `db/migrations/errado.sql` (Pré-requisitos, "Arquivos"); apague-o depois do item
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a saída cita `errado.sql` e o padrão do nome
  - `SQL "select count(*) from schema_migrations where name = 'errado.sql'"` devolve `0`
- **matriz:** M21

### Derrubar

#### `C35` — opção de apagar os dados sem o `--` do npm
- **dado:** o produto no ar, com a tabela `f01_probe` com o valor 42
- **quando:** `npm run down --wipe-data`
- **então:**
  - sai com 1
  - a saída mostra o comando certo, `npm run down -- --wipe-data`
  - `STATUS` dá `200`
  - `SQL "select x from f01_probe"` devolve `42`
- **matriz:** M22

#### `C10` — derruba o produto no ar
- **dado:** o produto no ar
- **quando:** `npm run down`
- **então:**
  - sai com 0
  - `STATUS` dá `000`
  - `CONTAINERS` não lista nada
- **matriz:** M7

#### `C11` — derrubar sem nada no ar
- **dado:** nada do clone no ar
- **quando:** `npm run down`
- **então:**
  - sai com 0
  - a saída diz que não havia nada no ar
- **matriz:** M8

#### `C12` — Docker indisponível ao derrubar
- **dado:** qualquer estado; o Docker fica inacessível só para este comando, pela variável na própria linha (não exporte: os itens seguintes precisam do Docker)
- **quando:** `DOCKER_HOST=unix:///nao/existe npm run down`
- **então:**
  - sai com 1
  - a mensagem diz que o Docker não está respondendo e o que fazer
- **matriz:** M2

#### `C13` — derrubar apagando os dados
- **dado:** o produto no ar e o volume dos gates deixado pelo C18 (`VOLUMES` lista um com `-gates`)
- **quando:** `npm run down -- --wipe-data`
- **então:**
  - sai com 0
  - `CONTAINERS` não lista nada
  - `VOLUMES` não lista nada (nem do produto, nem dos gates)
- **matriz:** M16

#### `C27` — derrubar apagando os dados apaga as imagens
- **dado:** o C13 acabou de rodar, e `IMAGES`, conferido antes dele, listava a imagem do produto e a dos gates
- **quando:** `IMAGES`
- **então:**
  - não lista nada
- **matriz:** M16

### Gates

#### `C14` — gates com o produto no ar não mexem nele
- **dado:** o produto no ar, com a tabela `f01_probe` com o valor 42
- **quando:** `npm run gates`
- **então:**
  - sai com 0
  - `STATUS` dá `200`
  - `SQL "select x from f01_probe"` devolve `42`
- **matriz:** M11

#### `C15` — gates não deixam nada no ar
- **dado:** o item Gates acabou de passar, com nada do clone no ar antes dele
- **quando:** `CONTAINERS; VOLUMES`
- **então:**
  - nenhum dos dois lista nada: nem container, nem volume dos gates
  - `STATUS` dá `000`
- **matriz:** M10

#### `C16` — teste que falha
- **dado:** o produto no ar, deixado por C09, e o arquivo `tests/feature/zz-falha.spec.ts` (Pré-requisitos, "Arquivos")
- **quando:** `npm run gates`
- **então:**
  - sai com 1
  - a saída nomeia `zz-falha.spec.ts` e "falha de propósito"
  - a saída mostra o caminho de um arquivo em `logs/gates/`, que existe
  - `CONTAINERS | grep -c -- -gates-` dá `0`
  - `STATUS` dá `200`: o produto segue no ar
- **matriz:** M12

#### `C17` — depois da falha, os gates passam de novo
- **dado:** o estado deixado por C16, com `tests/feature/zz-falha.spec.ts` apagado
- **quando:** `npm run gates`
- **então:**
  - sai com 0
- **matriz:** M12

#### `C31` — dois gates ao mesmo tempo
- **dado:** nenhum gates rodando no clone
- **quando:** `npm run gates >"$W/g1.log" 2>&1 & A=$!; npm run gates >"$W/g2.log" 2>&1 & B=$!; wait $A; echo "a=$?"; wait $B; echo "b=$?"`
- **então:**
  - `a=0` e `b=0`
  - `cat "$W/g1.log" "$W/g2.log"` tem, em um dos dois, o aviso de que está esperando outro comando deste checkout
  - `CONTAINERS | grep -c -- -gates-` dá `0`
- **matriz:** M19

#### `C18` — gates interrompidos derrubam o que subiram
- **dado:** o produto no ar e `set -m; npm run gates & G=$!` rodando, já com algum container dos gates do clone no ar (`until docker ps --format '{{.Names}}' | grep -q '^catraca-catraca-.*-gates-'; do sleep 1; done`). O `set -m` põe os gates num grupo de processos próprio, como no terminal: sem ele, um processo em segundo plano de um shell não interativo ignora o SIGINT
- **quando:** `kill -INT -- -$G; wait $G; echo "saida=$?"` (o sinal vai ao grupo todo, como o Ctrl+C)
- **então:**
  - `saida=130`
  - `CONTAINERS | grep -c -- -gates-` dá `0`
  - `VOLUMES` ainda lista o volume dos gates
  - `STATUS` dá `200`: o produto segue no ar
- **matriz:** M13

#### `C19` — Docker indisponível nos gates
- **dado:** qualquer estado; o Docker fica inacessível só para este comando, pela variável na própria linha (não exporte: os itens seguintes precisam do Docker)
- **quando:** `DOCKER_HOST=unix:///nao/existe npm run gates`
- **então:**
  - sai com 1
  - a mensagem diz que o Docker não está respondendo e o que fazer
- **matriz:** M2

### Documentos

#### `C22` — AGENTS.md e CLAUDE.md
- **dado:** o clone
- **quando:** ler `AGENTS.md` e `CLAUDE.md` na raiz
- **então:**
  - o AGENTS.md tem os comandos `npm run up`, `npm run down` e `npm run gates`
  - o AGENTS.md tem uma seção de regras do projeto
  - o AGENTS.md tem um mapa dos artefatos com `docs/sdd/prd.md`, `docs/sdd/features/`, `docs/sdd/ESTADO.md` e o próprio AGENTS.md, e todo caminho do mapa existe no clone (exceto pastas de features ainda não criadas)
  - o CLAUDE.md aponta para o AGENTS.md

#### `C23` — README
- **dado:** o clone
- **quando:** ler `README.md`
- **então:**
  - Como rodar tem os pré-requisitos e os três comandos, iguais aos usados em C01, C10 e no gate
  - Endereços diz que `$WEB` e `$API` são `http://localhost:8081`
  - Mapa dos artefatos tem o PRD, o `ESTADO.md`, o AGENTS.md e a pasta de cada feature, F01 a F08, e todo caminho dele existe no clone (exceto pastas de features ainda não criadas)
  - Decisões diz a stack e por quê, como R07 é garantida sob concorrência, como a resposta assíncrona do gateway funciona e como a avaliação é isolada do implementador

## Mapeamento

| Critério | Itens |
|---|---|
| CA-01 | C01, C02, C03, C06, C07, C08, C09, C28, C29, C32, C33, C34 |
| CA-02 | C10, C11, C12, C13, C15, C18, C27, C35 |
| CA-03 | C04, C05, C30 |
| CA-04 | Gates, C14, C15, C16, C17, C19, C31 |
| CA-05 | C22 |
| CA-06 | C23 |

Nenhum CX é atribuído à F01: CX-01 é conferido no contrato de cada consumidor (PRD A1).
