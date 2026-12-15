# Contrato — F05 Vitrine e Meus ingressos

**Status:** aprovado
> **Pronto quando:** CA-24 a CA-27, CX-01, CX-03, CX-06 e CX-10 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01, a F02, a F03, a F04 e a F05.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. A porta do produto livre: a de `CATRACA_PORT`, se definida (AGENTS.md, "Mais de um checkout"), ou a 8081; se outro checkout da Catraca a usa, `npm run down` nele.

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens.
- O organizador A dos dados iniciais, com o e-mail e a senha da seção "Credenciais" do `README.md` do clone (`$EMAIL_A`, `$SENHA_A`), e a sessão `a`, aberta uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"`, com 303. Só ele cria eventos.
- Participantes novos, criados pelo cadastro dentro de cada item (`participante`), para cada item ter os próprios ingressos.

**Configuração:** os endereços (README, "Endereços"), a chave de parceiro (README, "Credenciais") e as funções abaixo, em bash. `abrir`, `entrar`, `enviar`, `nome` e `em` são as do contrato da F03; `rascunho`, `publicado`, `id`, `api`, `comprar`, `ingresso`, `campo`, `vagas`, `agora` e `esperar`, as do contrato da F04. As de pedido mostram o corpo e, na última linha, o status e, nas páginas, o endereço do redirecionamento. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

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
# rascunho <nome> [lotação] [preço] [início]: o organizador A cria um evento; mostra o endereço de gestão dele
rascunho() { enviar a /organizer/events "name=$1" "startsAt=${4-2099-01-31T21:00}" "venue=Bar do Porto" "capacity=${2-5}" "price=${3-100,00}" | tail -n1 | sed -E 's#.*(/organizer/events/evt_[A-Za-z0-9_-]+).*#\1#'; }
# publicado <nome> [lotação] [preço] [início]: o mesmo, já publicado
publicado() { local g; g=$(rascunho "$@"); enviar a "$g/publication" >/dev/null; echo "$g"; }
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
# vagas <id do evento>: o availableSeats dele na listagem da API, ou "ausente"
vagas()  { api GET /api/partner/events | campo ".find(e => e.id === '$1')?.availableSeats ?? 'ausente'"; }
# agora: o instante atual, em milissegundos
agora()  { node -p 'Date.now()'; }
# esperar <ticketId> <status> <segundos> [início]: consulta o ingresso pela API a cada 0,1 s até o status ou o limite, contados do início (um "agora" guardado antes); mostra o último status e os milissegundos desde o início
esperar() { T0=${4-$(agora)} node -e 'const [id, want, lim] = process.argv.slice(1), t0 = +process.env.T0; (async () => { let s; for (;;) { s = (await (await fetch(`${process.env.API}/api/partner/tickets/${id}`, { headers: { "X-Api-Key": process.env.KEY } })).json()).status; if (s === want || Date.now() - t0 >= lim * 1000) break; await new Promise(r => setTimeout(r, 100)); } console.log(`${s} em ${Date.now() - t0} ms`); })()' "$1" "$2" "$3"; }
# participante <sessão>: cria um participante novo pelo cadastro, já logado nessa sessão; mostra o e-mail dele
participante() { local e="p.$(node -p 'crypto.randomUUID().slice(0, 8)')@example.com"; curl -s -o /dev/null -c "$W/$1.cookies" --data-urlencode "name=Participante $1" --data-urlencode "email=$e" --data-urlencode 'password=senha-de-teste' "$WEB/signup"; echo "$e"; }
# vitrine <sessão> <id do evento> <cartão>: compra pela página do evento, com o Referer dela
vitrine() { curl -s -w "$FIM" -X POST -b "$W/$1.cookies" -H "Referer: $WEB/events/$2" --data-urlencode "cardNumber=$3" "$WEB/events/$2/purchases"; }
# tkt: o ticketId do endereço de redirecionamento, na última linha da entrada
tkt()    { tail -n1 | sed -nE 's/.*[?&]ticket=(tkt_[A-Za-z0-9_-]+).*/\1/p'; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas páginas, conta o texto visível e, nos formulários, o nome e os atributos dos campos. Nas respostas da API, conta o JSON exato: os mesmos campos e valores, em qualquer ordem de chave. Nenhum navegador é necessário.

**Ordem:** Gates vem primeiro, com nada no ar. Depois do `npm run up`, C01 roda antes de qualquer item que publique evento. Os outros itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/showcase/` e nenhum teste falho (matriz: M25).

## Itens

### Vitrine

#### `C01` — vitrine vazia
- **dado:** o produto recém-subido do clone, sem nenhum evento publicado (Ordem)
- **quando:** `abrir visitante /`
- **então:**
  - 200, com "Nenhum evento à venda no momento."
- **matriz:** M3

#### `C02` — o que aparece e em que ordem
- **dado:** `R=$(nome Rascunho); rascunho "$R" >/dev/null; N=$(nome Depois); P=$(id "$(publicado "$N" 5 100,00 2099-01-31T21:00)"); M=$(nome Antes); Q=$(id "$(publicado "$M" 5 80,50 2098-06-01T21:00)")`
- **quando:** `for s in visitante a; do abrir $s /; done`
- **então:**
  - nas duas respostas, 200, com `$M` antes de `$N`
  - `$N` com "31/01/2099 às 21:00", "Bar do Porto", "R$ 100,00" e um link para `/events/$P`; `$M` com "R$ 80,50" e um link para `/events/$Q`
  - `$R` não aparece
- **matriz:** M1, M2

#### `C03` — o evento que começou sai da vitrine
- **dado:** `N=$(nome Começa); publicado "$N" 5 100,00 "$(em 15)" >/dev/null; abrir visitante / | grep -q "$N" && echo sim` mostra `sim`; depois, `sleep 16`
- **quando:** `abrir visitante /`
- **então:**
  - 200, sem `$N`
- **matriz:** M2

#### `C04` — esgotado na vitrine e na página
- **dado:** `participante p >/dev/null; N=$(nome Esgota); E=$(id "$(publicado "$N" 1)"); comprar "$E" 4000000000000003` com 202
- **quando:** `for u in / "/events/$E"; do abrir p "$u"; done`
- **então:**
  - na vitrine, `$N` com "Ingressos esgotados"
  - na página do evento, 200, com `$N` e "Ingressos esgotados", e sem campo `name="cardNumber"`
- **matriz:** M4

### Página do evento

#### `C05` — o participante vê a compra
- **dado:** `participante p >/dev/null; N=$(nome Show); E=$(id "$(publicado "$N" 5 100,00 2099-01-31T21:00)")`
- **quando:** `abrir p "/events/$E"`
- **então:**
  - 200, com `$N`, "31/01/2099 às 21:00", "Bar do Porto" e "R$ 100,00"
  - um campo `name="cardNumber"` com `pattern="\d{16}"`, `maxlength="16"` e `required`, e o botão "Comprar"
  - o script `/assets/purchase-form.js` na página, e `curl -s -o /dev/null -w '%{http_code}\n' "$WEB/assets/purchase-form.js"` mostra 200
- **matriz:** M5

#### `C06` — o visitante é levado a entrar
- **dado:** `N=$(nome Visita); E=$(id "$(publicado "$N")")`
- **quando:** `abrir visitante "/events/$E"`
- **então:**
  - 200, com `$N` e "Para comprar, entre ou crie uma conta.", sem campo `name="cardNumber"`
  - links para `/login?next=%2Fevents%2F$E` e para `/signup?next=%2Fevents%2F$E`
- **matriz:** M6

#### `C07` — depois de entrar ou criar conta, volta ao evento
- **dado:** `E=$(id "$(publicado "$(nome Volta)")"); P=$(participante x); N="n.$(node -p 'crypto.randomUUID().slice(0, 8)')@example.com"`
- **quando:** `entrar v "$P" senha-de-teste "/events/$E"; curl -s -w "$FIM" -c "$W/w.cookies" --data-urlencode name=Novo --data-urlencode "email=$N" --data-urlencode password=senha-de-teste --data-urlencode "next=/events/$E" "$WEB/signup"`
- **então:**
  - as duas: 303 para `$WEB/events/$E`
  - `abrir v "/events/$E"` e `abrir w "/events/$E"` mostram o campo `name="cardNumber"`
- **matriz:** M9

#### `C08` — o organizador não compra
- **dado:** `N=$(nome Organiza); E=$(id "$(publicado "$N")")`
- **quando:** `abrir a "/events/$E"`
- **então:**
  - 200, com `$N` e "Só participantes compram ingressos.", sem campo `name="cardNumber"`
- **matriz:** M7

#### `C09` — evento que não está à venda
- **dado:** `participante p >/dev/null; R=$(nome Rascunho); RE=$(id "$(rascunho "$R")"); C=$(nome Começou); CE=$(id "$(publicado "$C" 5 100,00 "$(em 15)")"); sleep 16`
- **quando:** `for e in "$RE" "$CE" evt_naoexiste0000000 '%E2%9C%93'; do abrir p "/events/$e"; done`
- **então:**
  - as quatro: 404, com "Este evento não está à venda.", sem `$R` e sem `$C`
- **matriz:** M8

### Comprar

#### `C10` — compra pela vitrine
- **dado:** `participante p >/dev/null; E=$(id "$(publicado "$(nome Compra)" 2)")`
- **quando:** `vitrine p "$E" 4000000000000003`
- **então:**
  - 303 para `$WEB/my-tickets?ticket=tkt_…`
  - `vagas "$E"` mostra 1
- **matriz:** M10

#### `C11` — Meus ingressos logo depois da compra
- **dado:** `participante p >/dev/null; N=$(nome Pendente); E=$(id "$(publicado "$N" 5 100,00 2099-01-31T21:00)"); T=$(vitrine p "$E" 4000000000000003 | tkt); K=$(ingresso "$T" | campo .code)`
- **quando:** `abrir p "/my-tickets?ticket=$T"`
- **então:**
  - 200, com "Compra recebida."
  - o ingresso com `$N`, "31/01/2099 às 21:00", "Pendente", `$K` e "Pagamento em análise. Recarregue a página para ver o resultado."
  - `ingresso "$T"` mostra `{"ticketId":"$T","code":"$K","eventId":"$E","status":"pending","checkedIn":false}` com 200
- **matriz:** M21, M24

#### `C12` — final 0001 fica confirmado
- **dado:** `participante p >/dev/null; E=$(id "$(publicado "$(nome Aprova)")"); T0=$(agora); T=$(vitrine p "$E" 4000000000000001 | tkt); ingresso "$T" | campo .status` mostra `pending`
- **quando:** `esperar "$T" confirmed 5 "$T0"`
- **então:**
  - `confirmed em <ms>`, com no máximo 5000 ms
  - `ingresso "$T"` mostra `"status":"confirmed"` e `"checkedIn":false`, com 200
  - `abrir p /my-tickets` mostra o ingresso com "Confirmado" e sem "Pagamento em análise"
- **matriz:** M19

#### `C13` — final 0002 fica recusado e a vaga volta
- **dado:** `participante p >/dev/null; E=$(id "$(publicado "$(nome Recusa)" 1)"); T0=$(agora); T=$(vitrine p "$E" 4000000000000002 | tkt); vagas "$E"` mostra 0
- **quando:** `esperar "$T" declined 5 "$T0"`
- **então:**
  - `declined em <ms>`, com no máximo 5000 ms
  - `vagas "$E"` mostra 1
  - `abrir p /my-tickets` mostra o ingresso com "Recusado"
- **matriz:** M20

#### `C14` — cartão inválido
- **dado:** `participante p >/dev/null; N=$(nome Cartão); E=$(id "$(publicado "$N")")`
- **quando:** `for c in '' 123 40000000000000011 '4000 0000 0000 0001' 4000-0000-0000-01 400000000000000a; do vitrine p "$E" "$c"; done; curl -s -w "$FIM" -X POST -b "$W/p.cookies" -H "Referer: $WEB/events/$E" -d 'outro=1' "$WEB/events/$E/purchases"`
- **então:**
  - as sete respostas: 422, com `$N` e "Informe os 16 números do cartão.", e o campo `name="cardNumber"` sem `value` preenchido
  - `vagas "$E"` mostra 5
  - `abrir p /my-tickets` mostra "Você ainda não comprou nenhum ingresso."
- **matriz:** M11, M22

#### `C15` — esgotado no envio
- **dado:** `participante p >/dev/null; N=$(nome Último); E=$(id "$(publicado "$N" 1)"); abrir p "/events/$E" | grep -q 'name="cardNumber"' && echo sim` mostra `sim`; depois, `comprar "$E" 4000000000000003` com 202
- **quando:** `for c in 4000000000000001 123; do vitrine p "$E" "$c"; done`
- **então:**
  - as duas: 422, com `$N` e "Ingressos esgotados", sem campo `name="cardNumber"` e sem "Informe os 16 números do cartão."
  - `abrir p /my-tickets` não mostra `$N`
- **matriz:** M13

#### `C16` — o evento deixou de estar à venda
- **dado:** `participante p >/dev/null; CE=$(id "$(publicado "$(nome Começa)" 5 100,00 "$(em 15)")"); RE=$(id "$(rascunho "$(nome Rascunho)")"); sleep 16`
- **quando:** `for e in "$CE" "$RE" evt_naoexiste0000000; do vitrine p "$e" 4000000000000001; vitrine p "$e" 123; done`
- **então:**
  - as seis respostas: 404, com "Este evento não está mais à venda."
  - `abrir p /my-tickets` mostra "Você ainda não comprou nenhum ingresso."
- **matriz:** M12

#### `C17` — sem sessão, vai para a entrada
- **dado:** `E=$(id "$(publicado "$(nome Sessão)")"); participante q >/dev/null; enviar q /logout` com 303 (o arquivo de cookies de `q` guarda a sessão encerrada)
- **quando:** `for s in visitante q; do vitrine "$s" "$E" 4000000000000001; done`
- **então:**
  - as duas: 303 para `$WEB/login?next=%2Fevents%2F$E`
  - `vagas "$E"` mostra 5
- **matriz:** M14

#### `C18` — organizador não compra, nem enviando direto
- **dado:** `E=$(id "$(publicado "$(nome Direto)")")`
- **quando:** `vitrine a "$E" 4000000000000001`
- **então:**
  - 403, com "Esta área é só para participantes."
  - `vagas "$E"` mostra 5
- **matriz:** M15

#### `C19` — vitrine e API disputam as mesmas vagas
- **dado:** `participante p >/dev/null`; em cada rodada, um evento novo e uma pasta vazia para as respostas: `E=$(id "$(publicado "$(nome Rajada)" 5)"); R=$(mktemp -d)`
- **quando:** em 3 rodadas: `for i in $(seq 15); do (vitrine p "$E" 4000000000000003 | tail -n1 | cut -d' ' -f1 > "$R/v$i") & (comprar "$E" 4000000000000003 | tail -n1 > "$R/a$i") & done; wait; cat "$R"/* | sort | uniq -c`
- **então:**
  - em cada rodada, as 303 e as 202 somam exatamente 5, e as 422 e as 409 somam exatamente 25
  - em cada rodada, `vagas "$E"` mostra 0
- **matriz:** M16

### Meus ingressos

#### `C20` — só os ingressos do participante
- **dado:** `P1=$(participante p1); participante p2 >/dev/null; N=$(nome Meus); E=$(id "$(publicado "$N")"); T1=$(vitrine p1 "$E" 4000000000000003 | tkt); T2=$(vitrine p2 "$E" 4000000000000003 | tkt); K1=$(ingresso "$T1" | campo .code); K2=$(ingresso "$T2" | campo .code); K3=$(comprar "$E" 4000000000000003 "$P1" | campo .code)`
- **quando:** `abrir p1 "/my-tickets?ticket=$T2"`
- **então:**
  - 200, com `$K1`
  - sem `$K2`, sem `$K3` e sem "Compra recebida."
- **matriz:** M23, M24

#### `C21` — do mais recente ao mais antigo
- **dado:** `participante p >/dev/null; A=$(nome Primeiro); B=$(nome Segundo); EA=$(id "$(publicado "$A")"); EB=$(id "$(publicado "$B")"); vitrine p "$EA" 4000000000000003 >/dev/null; vitrine p "$EB" 4000000000000003 >/dev/null`
- **quando:** `abrir p /my-tickets`
- **então:**
  - 200, com `$B` antes de `$A`, os dois com "Pendente"
  - links para `/events/$EA` e `/events/$EB`
- **matriz:** M21

## Mapeamento

| Critério | Itens |
|---|---|
| CA-24 | C01, C02, C06, C07, C17 |
| CA-25 | C05, C10, C14 |
| CA-26 | C04, C15, C19 |
| CA-27 | C11, C12, C13, C21 |
| CX-01 | Gates, C10 |
| CX-03 | C17, C18, C20 |
| CX-06 | C02 |
| CX-10 | C04, C10, C11, C12, C13, C19 |
