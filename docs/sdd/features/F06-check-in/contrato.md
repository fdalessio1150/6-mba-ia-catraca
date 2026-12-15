# Contrato — F06 Check-in

**Status:** aprovado
> **Pronto quando:** CA-28, CX-01, CX-07 e CX-11 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01, a F03, a F04 e a F06.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. A porta do produto livre: a de `CATRACA_PORT`, se definida (AGENTS.md, "Mais de um checkout"), ou a 8081; se outro checkout da Catraca a usa, `npm run down` nele.

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens.
- As contas dos dados iniciais, com as senhas da seção "Credenciais" do `README.md` do clone: organizador A (`$EMAIL_A`, `$SENHA_A`), organizador B (`$EMAIL_B`, `$SENHA_B`) e participante (`$EMAIL_P`, `$SENHA_P`).
- As sessões `a`, `b` e `p`, abertas uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"; entrar b "$EMAIL_B" "$SENHA_B"; entrar p "$EMAIL_P" "$SENHA_P"`, os três com 303.

**Configuração:** os endereços (README, "Endereços"), a chave de parceiro (README, "Credenciais") e as funções abaixo, em bash. `abrir`, `entrar`, `enviar`, `nome` e `em` são as do contrato da F03; `id`, `api`, `comprar`, `ingresso`, `campo`, `agora` e `esperar`, as do contrato da F04. `rascunho` e `publicado` também são as da F04, com o organizador na variável `ORG` (`a`, se vazia). As de pedido mostram o corpo e, na última linha, o status e, nas páginas, o endereço do redirecionamento. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

```bash
export WEB=http://localhost:${CATRACA_PORT:-8081} API=http://localhost:${CATRACA_PORT:-8081}
export KEY='<a chave de parceiro do README>'
FIM='\n%{http_code} %{redirect_url}\n'
: > "$W/visitante.cookies"     # a sessão "visitante" nunca entra
# abrir <sessão> <endereço>
abrir()  { curl -s -w "$FIM" -b "$W/$1.cookies" "$WEB$2"; }
# entrar <sessão> <e-mail> <senha> [next]
entrar() { curl -s -w "$FIM" -c "$W/$1.cookies" --data-urlencode "email=$2" --data-urlencode "password=$3" --data-urlencode "next=${4-}" "$WEB/login"; }
# enviar <sessão> <endereço> [campo=valor ...]
enviar() { local s=$1 e=$2 c d=(); shift 2; for c in "$@"; do d+=(--data-urlencode "$c"); done; curl -s -w "$FIM" -X POST -b "$W/$s.cookies" "${d[@]}" "$WEB$e"; }
# nome <texto>: o texto com um final único
nome()   { echo "$1 $(node -p 'crypto.randomUUID().slice(0, 8)')"; }
# em <segundos>: a data e a hora de Brasília daqui a tantos segundos
em()     { node -p "new Date(Date.now() + ($1 - 10800) * 1000).toISOString().slice(0, 19)"; }
# rascunho <nome> [lotação] [preço] [início]: o organizador da sessão $ORG (a, se vazia) cria um evento; mostra o endereço de gestão dele
rascunho() { enviar "${ORG:-a}" /organizer/events "name=$1" "startsAt=${4-2099-01-31T21:00}" "venue=Bar do Porto" "capacity=${2-5}" "price=${3-100,00}" | tail -n1 | sed -E 's#.*(/organizer/events/evt_[A-Za-z0-9_-]+).*#\1#'; }
# publicado <nome> [lotação] [preço] [início]: o mesmo, já publicado
publicado() { local g; g=$(rascunho "$@"); enviar "${ORG:-a}" "$g/publication" >/dev/null; echo "$g"; }
# id <endereço de gestão>: o id do evento
id()     { echo "${1##*/}"; }
# api <método> <endereço> [corpo]: com a chave e o Content-Type JSON
api()    { local d=(); [ $# -ge 3 ] && d=(--data-raw "$3"); curl -s -w '\n%{http_code}\n' -X "$1" -H "X-Api-Key: $KEY" -H 'Content-Type: application/json' "${d[@]}" "$API$2"; }
# comprar <id do evento> <cartão> [e-mail]: compra pela API
comprar() { api POST "/api/partner/events/$1/purchases" "{\"buyerEmail\":\"${3-cliente@example.com}\",\"cardNumber\":\"$2\"}"; }
# ingresso <ticketId>: consulta pela API
ingresso() { api GET "/api/partner/tickets/$1"; }
# campo <expressão>: aplica a expressão ao JSON da primeira linha da entrada (ex.: campo .status)
campo()  { head -n1 | node -e "const v = JSON.parse(require('fs').readFileSync(0, 'utf8'))$1; console.log(typeof v === 'string' ? v : JSON.stringify(v))"; }
# agora: o instante atual, em milissegundos
agora()  { node -p 'Date.now()'; }
# esperar <ticketId> <status> <segundos> [início]: consulta o ingresso pela API a cada 0,1 s até o status ou o limite, contados do início (um "agora" guardado antes); mostra o último status e os milissegundos desde o início
esperar() { T0=${4-$(agora)} node -e 'const [id, want, lim] = process.argv.slice(1), t0 = +process.env.T0; (async () => { let s; for (;;) { s = (await (await fetch(`${process.env.API}/api/partner/tickets/${id}`, { headers: { "X-Api-Key": process.env.KEY } })).json()).status; if (s === want || Date.now() - t0 >= lim * 1000) break; await new Promise(r => setTimeout(r, 100)); } console.log(`${s} em ${Date.now() - t0} ms`); })()' "$1" "$2" "$3"; }
# vendido <id do evento> <cartão>: compra pela API e guarda o ticketId em $T e o código em $C
vendido() { local r; r=$(comprar "$1" "$2"); T=$(echo "$r" | campo .ticketId); C=$(echo "$r" | campo .code); }
# confirmado <id do evento>: compra com o final 0001 e espera o confirmed, até 10 s; $T e $C como em "vendido"
confirmado() { vendido "$1" 4000000000000001; esperar "$T" confirmed 10 >/dev/null; }
# checkin <sessão> <endereço de gestão> <código>: o check-in pela página de gestão, com o Referer dela, seguindo o redirecionamento; a última linha mostra o status final, o endereço final e quantos redirecionamentos houve
checkin() { curl -s -L -w '\n%{http_code} %{url_effective} %{num_redirects}\n' -b "$W/$1.cookies" -H "Referer: $WEB$2" --data-urlencode "code=$3" "$WEB$2/check-ins"; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas páginas, conta o texto visível e, nos formulários, o endereço do envio, o nome e os atributos dos campos. Nas respostas da API, conta o JSON exato: os mesmos campos e valores, em qualquer ordem de chave. Nenhum navegador é necessário.

**Ordem:** Gates vem primeiro, com nada no ar. Os itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/check-in/` e nenhum teste falho (matriz: M18).

## Itens

### Campo de check-in

#### `C01` — o campo fica na página de gestão do evento publicado
- **dado:** `G=$(publicado "$(nome Campo)")`
- **quando:** `abrir a "$G"`
- **então:**
  - 200, com a seção "Check-in" e um formulário que envia, por POST, a `$G/check-ins`
  - o formulário tem o campo `code`, com `required`, e o botão "Fazer check-in"
- **matriz:** M1
- **nota:** CX-07, "o check-in acontece na página de gestão do próprio evento".

### Resultado (R10)

**Dado comum:** `G=$(publicado "$(nome Porta)")`, `E=$(id "$G")`.

#### `C02` — confirmado: entrada liberada
- **dado:** (comum), e `confirmado "$E"` deixou `$T` confirmado, com o código `$C`
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `200`, o endereço final é `$WEB$G?checked-in=$T` e houve 1 redirecionamento
  - a página mostra "Entrada liberada" e "Código: $C"
  - `ingresso "$T" | campo .checkedIn` mostra `true`
- **matriz:** M1

#### `C03` — o mesmo código de novo: já utilizado
- **dado:** (comum), `confirmado "$E"`, e `checkin a "$G" "$C"` já mostrou "Entrada liberada"
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `422` e mostra 0 redirecionamentos
  - a página mostra "Ingresso já utilizado", e não "Entrada liberada"
  - `ingresso "$T" | campo .checkedIn` continua `true`
- **matriz:** M2

#### `C04` — pendente: não confirmado
- **dado:** (comum), e `vendido "$E" 4000000000000003` há menos de 30 s, com `ingresso "$T" | campo .status` em `pending`
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `422`
  - a página mostra "Ingresso não confirmado"
  - `ingresso "$T"` mostra `status` `pending` e `checkedIn` `false`
- **matriz:** M4
- **nota:** o final 0003 só responde depois de 30 s (rascunho, "Gateway de pagamento simulado"), então o check-in roda logo depois da compra.

#### `C05` — recusado: não confirmado
- **dado:** (comum), `vendido "$E" 4000000000000002`, e `esperar "$T" declined 10` mostrou `declined`
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `422`
  - a página mostra "Ingresso não confirmado"
  - `ingresso "$T" | campo .checkedIn` mostra `false`
- **matriz:** M5

#### `C06` — código que não existe
- **dado:** (comum)
- **quando:** `checkin a "$G" ZZZZZZZZ`
- **então:**
  - a última linha começa com `422`
  - a página mostra "Ingresso inválido para este evento"
- **matriz:** M6

#### `C07` — código fora do formato
- **dado:** (comum)
- **quando:** `for c in '' '   ' 'ABCD EFGH' 'ABCD' 'ABCDEFGHJ' 'OOOOOOOO' '<b>ZZZZZZZZ</b>'; do checkin a "$G" "$c" >"$W/r.txt"; echo "$(tail -n1 "$W/r.txt" | cut -c1-3) $(grep -c 'Ingresso inválido para este evento' "$W/r.txt") $(grep -ci '&lt;b&gt;ZZZZZZZZ' "$W/r.txt") $(grep -ci '<b>ZZZZZZZZ' "$W/r.txt")"; done`
- **então:**
  - as sete linhas começam com `422`, e o segundo número de cada uma é maior que 0 ("Ingresso inválido para este evento" na página)
  - na última, o terceiro número é maior que 0 e o quarto é 0: o HTML digitado aparece como texto, escapado
- **matriz:** M8

#### `C08` — minúsculas e espaços nas pontas
- **dado:** (comum), e `confirmado "$E"`
- **quando:** `checkin a "$G" "  $(echo "$C" | tr A-Z a-z)  "`
- **então:**
  - a última linha começa com `200` e mostra 1 redirecionamento
  - a página mostra "Entrada liberada" e "Código: $C", em maiúsculas
  - `ingresso "$T" | campo .checkedIn` mostra `true`
- **matriz:** M9

#### `C09` — dois envios do mesmo código ao mesmo tempo
- **dado:** `G=$(publicado "$(nome Portas)" 3)`, `E=$(id "$G")`
- **quando:** `for i in 1 2 3; do confirmado "$E"; checkin a "$G" "$C" >"$W/p1.txt" & checkin a "$G" "$C" >"$W/p2.txt" & wait; echo "$(grep -c 'Entrada liberada' "$W/p1.txt" "$W/p2.txt" | paste -sd' ' -) | $(grep -c 'Ingresso já utilizado' "$W/p1.txt" "$W/p2.txt" | paste -sd' ' -)"; done`
- **então:**
  - em cada uma das três rodadas, exatamente um dos dois arquivos tem "Entrada liberada" e o outro tem "Ingresso já utilizado"
- **matriz:** M3

#### `C10` — evento que já começou
- **dado:** `G=$(publicado "$(nome Começou)" 5 100,00 "$(em 25)")`, `E=$(id "$G")`; `confirmado "$E"` logo depois; e passados os 25 s, `abrir a "$G"` mostra "O evento já começou e não pode mais ser editado."
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `200` e mostra 1 redirecionamento
  - a página mostra "Entrada liberada" e o formulário de check-in, e não o de edição
- **matriz:** M10

### Código de outro evento

**Dado comum:** `G=$(publicado "$(nome Porta)")`.

#### `C11` — ingresso de outro evento do mesmo organizador, já usado lá
- **dado:** (comum), `O=$(publicado "$(nome Outro)")`, `confirmado "$(id "$O")"`, que deixou `$T` e `$C` do outro evento de A, e `checkin a "$O" "$C"` já mostrou "Entrada liberada"
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `422`
  - a página mostra "Ingresso inválido para este evento", e não "Ingresso já utilizado"
- **matriz:** M7
- **nota:** R10 põe "é de outro evento" antes de "já passou pelo check-in".

#### `C12` — ingresso pendente de evento de outro organizador
- **dado:** (comum), e `vendido "$(id "$(ORG=b publicado "$(nome DeB)")")" 4000000000000003` há menos de 30 s, que deixou `$T` pendente e `$C`, de um evento de B
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a última linha começa com `422`
  - a página mostra "Ingresso inválido para este evento", e não "Ingresso não confirmado"
  - `ingresso "$T"` mostra `status` `pending` e `checkedIn` `false`
- **matriz:** M7
- **nota:** R10 põe "é de outro evento" antes de "não está confirmado".

### Acesso

**Dado comum:** `N=$(nome Acesso)`, `G=$(publicado "$N")`, e `confirmado "$(id "$G")"`, que deixou `$T` confirmado, com o código `$C`.

#### `C13` — outro organizador
- **dado:** (comum)
- **quando:** `checkin b "$G" "$C"`
- **então:**
  - a última linha começa com `404`
  - a página mostra "Página não encontrada." e não mostra `$N`
  - `ingresso "$T" | campo .checkedIn` mostra `false`
- **matriz:** M12

#### `C14` — participante
- **dado:** (comum)
- **quando:** `checkin p "$G" "$C"`
- **então:**
  - a última linha começa com `403`
  - a página mostra "Esta área é só para organizadores." e não mostra `$N`
  - `ingresso "$T" | campo .checkedIn` mostra `false`
- **matriz:** M13

#### `C15` — visitante
- **dado:** (comum)
- **quando:** `enviar visitante "$G/check-ins" "code=$C"`
- **então:**
  - a última linha mostra `303` e um endereço de `/login`
  - `ingresso "$T" | campo .checkedIn` mostra `false`
- **matriz:** M13

#### `C16` — envio vindo de outro site
- **dado:** (comum)
- **quando:** `curl -s -w "$FIM" -b "$W/a.cookies" -H 'Origin: http://outro.example' --data-urlencode "code=$C" "$WEB$G/check-ins"`
- **então:**
  - a última linha começa com `403`
  - a página mostra "Envio recusado: o formulário não veio de uma página da Catraca."
  - `ingresso "$T" | campo .checkedIn` mostra `false`
- **matriz:** M14

## Mapeamento

| Critério | Itens |
|---|---|
| CA-28 | C02, C03, C04, C05, C06, C07, C08, C09, C11, C12 |
| CX-01 | Gates, C02 |
| CX-07 | C01, C11, C12, C13, C14, C15 |
| CX-11 | C02, C04 |
