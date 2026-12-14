# Contrato — F02 Contas e acesso

**Status:** aprovado
> **Pronto quando:** CA-07 a CA-10 e CX-01 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, arquivo e abreviação usados num item estão nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01 e a F02.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. Nenhum outro checkout da Catraca com o produto no ar na porta 8081 (se houver, `npm run down` nele).

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens, salvo quando o "dado" diz outra coisa.
- As contas dos dados iniciais, com as senhas da seção "Credenciais" do `README.md` do clone: organizador A (`$EMAIL_A`, `$SENHA_A`), organizador B (`$EMAIL_B`, `$SENHA_B`) e participante (`$EMAIL_P`, `$SENHA_P`).

**Arquivos:** `db/migrations/29991231235958_commit_proprio.sql`, criado pelo avaliador no clone, com `create table f02_probe (x int); commit;`. Usado por: C29.

**Configuração:** `export WEB=http://localhost:8081` (README, "Endereços") e as funções abaixo. Cada uma mostra a página e, na última linha, o status e o endereço do redirecionamento, se houver. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

```bash
FIM='\n%{http_code} %{redirect_url}\n'
: > "$W/visitante.cookies"     # a sessão "visitante" nunca entra
# abrir <sessão> <endereço>
abrir()  { curl -s -w "$FIM" -b "$W/$1.cookies" "$WEB$2"; }
# entrar <sessão> <e-mail> <senha> [next]
entrar() { curl -s -w "$FIM" -c "$W/$1.cookies" --data-urlencode "email=$2" --data-urlencode "password=$3" --data-urlencode "next=${4-}" "$WEB/login"; }
# criar <sessão> <nome> <e-mail> <senha> [next]
criar()  { curl -s -w "$FIM" -c "$W/$1.cookies" --data-urlencode "name=$2" --data-urlencode "email=$3" --data-urlencode "password=$4" --data-urlencode "next=${5-}" "$WEB/signup"; }
# sair <sessão>: não altera o arquivo de cookies, para o cookie antigo poder ser testado
sair()   { curl -s -w "$FIM" -X POST -b "$W/$1.cookies" "$WEB/logout"; }
# um e-mail que ainda não tem conta
novo()   { echo "aval-$(node -p 'crypto.randomUUID()')@example.com"; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas páginas, conta o texto visível. Nenhum navegador é necessário.

**Ordem:** os itens são independentes, com duas exceções: Gates vem primeiro, com nada no ar, e C29 por último, porque deixa o banco do clone fora de uso.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/accounts/` e nenhum teste falho.
- **matriz:** M24

## Itens

### Dados iniciais

#### `C01` — os organizadores e o participante entram
- **dado:** o produto recém-subido
- **quando:** `entrar a "$EMAIL_A" "$SENHA_A"; entrar b "$EMAIL_B" "$SENHA_B"; entrar p "$EMAIL_P" "$SENHA_P"`
- **então:**
  - os dois primeiros dão `303 http://localhost:8081/organizer/events`
  - o terceiro dá `303 http://localhost:8081/`
- **matriz:** M5, M19

#### `C02` — subir de novo não duplica nem quebra as contas
- **dado:** o produto no ar, e `entrar a "$EMAIL_A" "$SENHA_A"` já executado
- **quando:** `npm run up`
- **então:**
  - sai com 0 e mostra "dados iniciais carregados"
  - `abrir a /organizer/events` dá 200: a sessão de antes continua valendo
  - as três entradas de C01 continuam dando 303
- **matriz:** M20

#### `C03` — conta criada sobrevive a derrubar e subir
- **dado:** `E=$(novo); criar c Ana "$E" segredo-123` deu 303, e `npm run down` já rodou
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - `abrir c /my-tickets` dá 200
  - `entrar c2 "$E" segredo-123` dá 303
- **matriz:** M20

#### `C04` — credenciais no README
- **dado:** o clone
- **quando:** ler a seção "Credenciais" do `README.md`
- **então:**
  - tem e-mail e senha do organizador A, do organizador B e do participante
- **matriz:** M19

### Criar conta

#### `C05` — página de cadastro
- **dado:** visitante
- **quando:** `abrir visitante /signup`
- **então:**
  - 200, com um formulário de nome, e-mail e senha
  - a página diz que a senha precisa de pelo menos 8 caracteres
  - há um link para `/login`
- **matriz:** M2

#### `C06` — cadastro válido já entra
- **dado:** `E=$(novo)`
- **quando:** `criar c Ana "$E" segredo-123`
- **então:**
  - `303 http://localhost:8081/`
  - `abrir c /` mostra "Ana", "Meus ingressos" e "Sair", e não mostra "Criar conta"
  - `abrir c /my-tickets` dá 200
- **matriz:** M1, M15

#### `C07` — e-mail já usado
- **dado:** as contas dos dados iniciais
- **quando:** `criar x Outro "$EMAIL_P" segredo-123; criar x Outro "$EMAIL_A" segredo-123`
- **então:**
  - os dois dão 422, com "Já existe uma conta com este e-mail."
  - `entrar p "$EMAIL_P" "$SENHA_P"` continua dando 303, e `entrar x "$EMAIL_P" segredo-123`, 422
- **matriz:** M3

#### `C08` — e-mail já usado, com outra grafia
- **dado:** `E=$(novo); criar c Ana "$E" segredo-123` deu 303; `M=$(echo "$E" | tr a-z A-Z)`
- **quando:** `criar x Outra " $M " segredo-123`
- **então:**
  - 422, com "Já existe uma conta com este e-mail."
  - `entrar c2 "$M" segredo-123` dá 303
- **matriz:** M3

#### `C09` — senha curta
- **dado:** `E=$(novo)`
- **quando:** `criar x Ana "$E" 1234567`
- **então:**
  - 422, com "A senha precisa ter pelo menos 8 caracteres."
  - o formulário volta com "Ana" e o e-mail preenchidos, e sem a senha
  - depois, `criar x Ana "$E" 12345678` dá 303: nada tinha sido gravado, e 8 caracteres bastam
- **matriz:** M2

#### `C10` — campos vazios e e-mail mal formado
- **dado:** visitante
- **quando:** `criar x "  " ana.example.com ""`
- **então:**
  - 422
  - a página mostra "Informe seu nome.", "Informe um e-mail válido." e "A senha precisa ter pelo menos 8 caracteres."
- **matriz:** M2

#### `C11` — dois cadastros ao mesmo tempo com o mesmo e-mail
- **dado:** `E=$(novo)`
- **quando:** `criar c1 Ana "$E" segredo-123 >"$W/1.txt" & criar c2 Ana "$E" segredo-123 >"$W/2.txt" & wait; tail -qn1 "$W/1.txt" "$W/2.txt"`
- **então:**
  - um dá 303 e o outro, 422
  - o do 422 mostra "Já existe uma conta com este e-mail."
- **matriz:** M4

#### `C12` — nome com HTML aparece como texto
- **dado:** `criar c '<b>Ana</b>' "$(novo)" segredo-123` deu 303
- **quando:** `abrir c /`
- **então:**
  - o HTML traz `&lt;b&gt;Ana`, e não `<b>Ana</b>`
- **matriz:** M1

### Entrar e sair

#### `C13` — senha errada e e-mail inexistente dão a mesma resposta
- **dado:** visitante
- **quando:** `entrar x "$EMAIL_A" senha-errada; entrar x "$(novo)" senha-errada; entrar x "" ""`
- **então:**
  - os três dão 422, com "E-mail ou senha incorretos."
  - nenhum dá acesso: `abrir x /organizer/events` leva a `/login`
- **matriz:** M6

#### `C14` — os organizadores saem
- **dado:** `entrar a "$EMAIL_A" "$SENHA_A"` e `entrar b "$EMAIL_B" "$SENHA_B"` deram 303
- **quando:** `sair a; sair b`
- **então:**
  - os dois dão `303 http://localhost:8081/`
  - `abrir a /organizer/events` e `abrir b /organizer/events`, com os cookies de antes, levam a `/login`
- **matriz:** M10, M11

#### `C15` — participante sai e entra de novo
- **dado:** `E=$(novo); criar c Ana "$E" segredo-123` deu 303
- **quando:** `sair c`
- **então:**
  - `303 http://localhost:8081/`
  - `abrir c /my-tickets`, com o cookie de antes, leva a `/login`
  - `entrar c2 "$E" segredo-123` dá 303
- **matriz:** M10, M11

#### `C16` — sair sem estar logado
- **dado:** visitante
- **quando:** `sair visitante`
- **então:**
  - `303 http://localhost:8081/`
- **matriz:** M10

#### `C17` — logado que abre a entrada ou o cadastro
- **dado:** `entrar a "$EMAIL_A" "$SENHA_A"` deu 303
- **quando:** `abrir a /login; abrir a /signup`
- **então:**
  - os dois dão `303 http://localhost:8081/organizer/events`
- **matriz:** M8

#### `C18` — entrar de novo substitui a sessão
- **dado:** `entrar a "$EMAIL_A" "$SENHA_A"` deu 303
- **quando:** `curl -s -o /dev/null -w "$FIM" -b "$W/a.cookies" -c "$W/n.cookies" --data-urlencode "email=$EMAIL_B" --data-urlencode "password=$SENHA_B" "$WEB/login"`
- **então:**
  - 303
  - `abrir n /organizer/events` dá 200
  - `abrir a /organizer/events`, com o cookie de antes, leva a `/login`
- **matriz:** M9

### Voltar à página pedida

#### `C19` — a entrada devolve ao endereço pedido
- **dado:** `abrir visitante "/organizer/events?x=1"` deu 303 para `/login?next=…`
- **quando:** `entrar a "$EMAIL_A" "$SENHA_A" "/organizer/events?x=1"`
- **então:**
  - `303 http://localhost:8081/organizer/events?x=1`
- **matriz:** M7, M11

#### `C20` — o cadastro também devolve
- **dado:** visitante; `abrir visitante "/login?next=/my-tickets"` mostra o link para o cadastro com o mesmo `next`
- **quando:** `criar c Ana "$(novo)" segredo-123 /my-tickets`
- **então:**
  - `303 http://localhost:8081/my-tickets`
- **matriz:** M7

#### `C21` — não leva a outro site
- **dado:** visitante
- **quando:** `for n in https://example.com //example.com '/\example.com' /.//example.com; do entrar a "$EMAIL_A" "$SENHA_A" "$n"; done`
- **então:**
  - os quatro dão `303 http://localhost:8081/organizer/events`
- **matriz:** M7

### Acesso às áreas

#### `C22` — visitante
- **dado:** visitante
- **quando:** `abrir visitante /organizer; abrir visitante /organizer/events; abrir visitante /organizer/events/evt_x; abrir visitante /my-tickets`
- **então:**
  - os quatro dão 303 para `/login?next=` com o endereço pedido
  - nenhum mostra conteúdo da área
- **matriz:** M11

#### `C23` — cookie inventado
- **dado:** visitante
- **quando:** `curl -s -w "$FIM" -H "Cookie: catraca_session=inventado" "$WEB/organizer/events"`
- **então:**
  - 303 para `/login?next=` com o endereço pedido
- **matriz:** M11

#### `C24` — visitante envia formulário a uma área
- **dado:** visitante
- **quando:** `curl -s -w "$FIM" -X POST -H "Referer: $WEB/organizer/events?x=1" -d "name=x" "$WEB/organizer/events"`
- **então:**
  - 303 para `/login?next=` com `/organizer/events?x=1`
- **matriz:** M12

#### `C25` — participante na área de organizador
- **dado:** `entrar p "$EMAIL_P" "$SENHA_P"` deu 303
- **quando:** `abrir p /organizer; abrir p /organizer/events; abrir p /organizer/events/evt_x`
- **então:**
  - os três dão 403, com "Esta área é só para organizadores."
  - nenhum mostra "Meus eventos"
- **matriz:** M13

#### `C26` — organizador em "Meus ingressos"
- **dado:** `entrar a "$EMAIL_A" "$SENHA_A"` deu 303
- **quando:** `abrir a /my-tickets`
- **então:**
  - 403, com "Esta área é só para participantes."
- **matriz:** M14

### Páginas de erro

#### `C27` — página que não existe e endereço mal formado
- **dado:** visitante
- **quando:** `abrir visitante /nada; abrir visitante /%zz`
- **então:**
  - o primeiro dá 404 e o segundo, 400
  - os dois são uma página HTML com "Página não encontrada." e o nome do produto
- **matriz:** M16

#### `C28` — banco fora do ar
- **dado:** `entrar a "$EMAIL_A" "$SENHA_A"` deu 303, e `npm run compose -- stop db` já executado
- **quando:** `abrir a /organizer/events`
- **então:**
  - em até 15 s, 500, com "Não foi possível concluir. Tente de novo."
  - `npm run -s compose -- logs app | grep -cE "secretKey|_activeQuery|password"` dá `0`, e o log tem uma linha de erro sobre o banco
  - depois de `npm run compose -- start db`, em até 30 s `abrir a /organizer/events` dá 200, com a mesma sessão
- **matriz:** M17

### Harness

#### `C29` — migração que encerra a própria transação
- **dado:** o produto no ar e o arquivo `db/migrations/29991231235958_commit_proprio.sql` (Pré-requisitos, "Arquivos")
- **quando:** `npm run up`
- **então:**
  - sai com 1
  - a saída cita o arquivo, diz que a migração não pode ter `begin`, `commit` nem `rollback` e como recuperar o banco
  - depois de apagar o arquivo e de `npm run down -- --wipe-data`, `npm run up` sai com 0
- **matriz:** M23

#### `C30` — opção de apagar incompleta e engolida pelo npm
- **dado:** o produto no ar
- **quando:** `npm run down --wipe`
- **então:**
  - sai com 1 e mostra o comando certo, `npm run down -- --wipe-data`
  - `abrir visitante /` dá 200: nada foi derrubado
- **matriz:** M22

#### `C31` — argumento desconhecido na subida e nos gates
- **dado:** o produto no ar
- **quando:** `npm run up -- --wipe-data; echo "saida=$?"; npm run up --wipe-data; echo "saida=$?"; npm run gates -- --foo; echo "saida=$?"`
- **então:**
  - os três dão `saida=1`, com uma mensagem que mostra o uso certo
  - nenhum constrói imagem nem roda teste
- **matriz:** M21

## Mapeamento

| Critério | Itens |
|---|---|
| CA-07 | C01, C02, C04 |
| CA-08 | C05, C06, C07, C08, C09, C10, C11, C12, C13, C15, C20 |
| CA-09 | C01, C14, C17, C18 |
| CA-10 | C22, C23, C24, C25, C26 |
| CX-01 | Gates, C01, C02, C03 |
| Jornadas sem CA próprio: voltar à página pedida (PRD A18) e páginas de erro | C16, C19, C20, C21, C27, C28 |
| Achados da avaliação da F01: A1, A2, A3, A4, A5 | C30, C31, C27, C28, C29 |
