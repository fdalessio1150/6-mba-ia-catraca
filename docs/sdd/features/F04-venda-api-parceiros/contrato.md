# Contrato — F04 Venda pela API de parceiros

**Status:** aprovado
> **Pronto quando:** CA-17 a CA-23, CA-35, CX-01, CX-04 e CX-05 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01, a F02, a F03 e a F04.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. Nenhum outro checkout da Catraca com o produto no ar na porta 8081 (se houver, `npm run down` nele).

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens, menos no "quando" de C20.
- O organizador A dos dados iniciais, com o e-mail e a senha da seção "Credenciais" do `README.md` do clone (`$EMAIL_A`, `$SENHA_A`), e a sessão `a`, aberta uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"`, com 303. Só ele cria eventos.

**Configuração:** os endereços (README, "Endereços"), a chave de parceiro (README, "Credenciais") e as funções abaixo, em bash. `abrir`, `entrar`, `enviar` e `nome` são as do contrato da F03. As de pedido mostram o corpo e, na última linha, o status (nas páginas, também o endereço do redirecionamento).

```bash
export WEB=http://localhost:8081 API=http://localhost:8081
export KEY='<a chave de parceiro do README>'
FIM='\n%{http_code} %{redirect_url}\n'
# abrir <sessão> <endereço>
abrir()  { curl -s -w "$FIM" -b "$W/$1.cookies" "$WEB$2"; }
# entrar <sessão> <e-mail> <senha>
entrar() { curl -s -w "$FIM" -c "$W/$1.cookies" --data-urlencode "email=$2" --data-urlencode "password=$3" "$WEB/login"; }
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
# comprar <id do evento> <cartão> [e-mail]
comprar() { api POST "/api/partner/events/$1/purchases" "{\"buyerEmail\":\"${3-cliente@example.com}\",\"cardNumber\":\"$2\"}"; }
# ingresso <ticketId>
ingresso() { api GET "/api/partner/tickets/$1"; }
# campo <expressão>: aplica a expressão ao JSON da primeira linha da entrada (ex.: campo .status)
campo()  { head -n1 | node -e "const v = JSON.parse(require('fs').readFileSync(0, 'utf8'))$1; console.log(typeof v === 'string' ? v : JSON.stringify(v))"; }
# vagas <id do evento>: o availableSeats dele na listagem, ou "ausente"
vagas()  { api GET /api/partner/events | campo ".find(e => e.id === '$1')?.availableSeats ?? 'ausente'"; }
# agora: o instante atual, em milissegundos
agora()  { node -p 'Date.now()'; }
# esperar <ticketId> <status> <segundos> [início]: consulta o ingresso a cada 0,1 s até o status ou o limite, contados do início (um "agora" guardado antes; sem ele, a hora da chamada); mostra o último status e os milissegundos desde o início
esperar() { T0=${4-$(agora)} node -e 'const [id, want, lim] = process.argv.slice(1), t0 = +process.env.T0; (async () => { let s; for (;;) { s = (await (await fetch(`${process.env.API}/api/partner/tickets/${id}`, { headers: { "X-Api-Key": process.env.KEY } })).json()).status; if (s === want || Date.now() - t0 >= lim * 1000) break; await new Promise(r => setTimeout(r, 100)); } console.log(`${s} em ${Date.now() - t0} ms`); })()' "$1" "$2" "$3"; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas respostas da API, conta o JSON exato: os mesmos campos e valores, em qualquer ordem de chave. Nas páginas, conta o texto visível.

**Ordem:** Gates vem primeiro, com nada no ar. Depois do `npm run up`, C03 roda antes de qualquer item que publique evento. Os outros itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/partner-api/`, um teste com `CA-35` no nome e nenhum teste falho (matriz: M31).

## Itens

### Chave

#### `C01` — sem chave ou com chave errada
- **dado:** `E=$(id "$(publicado "$(nome Chave)")")`
- **quando:** `for h in "X-Nada: 1" "X-Api-Key: errada" "X-Api-Key;"; do curl -s -w '\n%{http_code}\n' -H "$h" "$API/api/partner/events"; curl -s -w '\n%{http_code}\n' -H "$h" -H 'Content-Type: application/json' -d '{"buyerEmail":"a@example.com","cardNumber":"4000000000000001"}' "$API/api/partner/events/$E/purchases"; curl -s -w '\n%{http_code}\n' -H "$h" "$API/api/partner/tickets/tkt_naoexiste0000000"; done`
- **então:**
  - as nove respostas são `{"error":"unauthorized"}` com 401
  - `vagas "$E"` mostra 5
- **matriz:** M1

#### `C02` — a chave vem antes do corpo
- **dado:** `E=$(id "$(publicado "$(nome Corpo)")")`
- **quando:** `for b in '{' '{"cardNumber":"123"}' ''; do curl -s -w '\n%{http_code}\n' -H 'Content-Type: application/json' -d "$b" "$API/api/partner/events/$E/purchases"; done`
- **então:**
  - as três respostas são `{"error":"unauthorized"}` com 401
- **matriz:** M1

#### `C26` — a chave está no README
- **dado:** o clone
- **quando:** `grep -n -- "$KEY" README.md`
- **então:**
  - mostra a linha da chave de parceiro na seção "Credenciais"
- **matriz:** M1

### Listar

#### `C03` — nenhum evento à venda
- **dado:** o produto recém-subido do clone, sem nenhum evento publicado (Ordem)
- **quando:** `api GET /api/partner/events`
- **então:**
  - `[]` com 200
- **matriz:** M4

#### `C04` — rascunho fica fora; publicado aparece
- **dado:** `R=$(id "$(rascunho "$(nome Rascunho)")"); N=$(nome Publicado); P=$(id "$(publicado "$N" 2 100,00 2099-01-31T21:00)"); A=$(id "$(publicado "$(nome Antes)" 2 100,00 2098-06-01T21:00)")`
- **quando:** `api GET /api/partner/events`
- **então:**
  - 200, sem nenhum item com o id `$R`
  - o item de `$P` é exatamente `{"id":"<$P>","name":"<$N>","startsAt":"2099-01-31T21:00:00-03:00","priceCents":10000,"availableSeats":2}`, sem outros campos
  - o item de `$A` vem antes do de `$P`, e em toda a lista cada `startsAt` é igual ou posterior ao do item anterior
- **matriz:** M2, M3

#### `C05` — evento que já começou sai da venda
- **dado:** `E=$(id "$(publicado "$(nome Comeca)" 5 100,00 "$(em 20)")")`, e `vagas "$E"` mostra 5; depois, `sleep 25`
- **quando:** `comprar "$E" 4000000000000001`
- **então:**
  - `{"error":"event_not_available"}` com 404
  - `vagas "$E"` mostra `ausente`
- **matriz:** M3, M8

### Comprar

#### `C06` — compra válida responde pendente na hora
- **dado:** `E=$(id "$(publicado "$(nome Compra)" 5)")`
- **quando:** `time comprar "$E" 4000000000000001`
- **então:**
  - 202, com exatamente os campos `ticketId`, `code` e `status`, e `status` `pending`
  - o `real` do `time` fica abaixo de 1 s: a compra não espera o gateway
  - `ticketId` começa com `tkt_`; `code` tem 8 caracteres, só letras maiúsculas e números, sem 0, O, 1 e I
  - `vagas "$E"`, logo em seguida, mostra 4
- **matriz:** M6

#### `C07` — a mesma compra duas vezes
- **dado:** `E=$(id "$(publicado "$(nome Repete)" 5)")`
- **quando:** `comprar "$E" 4000000000000001; comprar "$E" 4000000000000001`
- **então:**
  - os dois dão 202, com `ticketId` diferentes e `code` diferentes
  - `vagas "$E"` mostra 3
- **matriz:** M12

#### `C08` — corpo inválido
- **dado:** `E=$(id "$(publicado "$(nome Invalido)" 5)")`
- **quando:** `for b in '{"cardNumber":"4000000000000001"}' '{"buyerEmail":"a@example.com"}' '{"buyerEmail":"ana@","cardNumber":"4000000000000001"}' '{"buyerEmail":"a@example.com","cardNumber":"123"}' '{"buyerEmail":"a@example.com","cardNumber":"40000000000000011"}' '{"buyerEmail":"a@example.com","cardNumber":"4000 0000 0000 0001"}' '{"buyerEmail":"a@example.com","cardNumber":4000000000000001}' '[]' '{' ''; do api POST "/api/partner/events/$E/purchases" "$b"; done; curl -s -w '\n%{http_code}\n' -H "X-Api-Key: $KEY" -d 'buyerEmail=a@example.com&cardNumber=4000000000000001' "$API/api/partner/events/$E/purchases"`
- **então:**
  - as onze respostas são `{"error":"invalid_request"}` com 422
  - `vagas "$E"` mostra 5
- **matriz:** M7

#### `C09` — o corpo é conferido antes do evento
- **dado:** `E=$(id "$(publicado "$(nome Ordem)" 1)")`, e `comprar "$E" 4000000000000003` deu 202 (esgotado)
- **quando:** `for e in evt_naoexiste0000000 "$(id "$(rascunho "$(nome Rasc)")")" "$E"; do api POST "/api/partner/events/$e/purchases" '{"buyerEmail":"a@example.com","cardNumber":"123"}'; done`
- **então:**
  - as três respostas são `{"error":"invalid_request"}` com 422
- **matriz:** M7

#### `C10` — evento que não está à venda
- **dado:** `R=$(id "$(rascunho "$(nome Rasc)")")`
- **quando:** `for e in "$R" evt_naoexiste0000000 xyz %00; do comprar "$e" 4000000000000001; done`
- **então:**
  - as quatro respostas são `{"error":"event_not_available"}` com 404
  - `api GET /api/partner/events` continua sem o id `$R`
- **matriz:** M8

#### `C11` — esgotado
- **dado:** `E=$(id "$(publicado "$(nome Esgota)" 2)")`, e `comprar "$E" 4000000000000001; comprar "$E" 4000000000000003` deram 202
- **quando:** `comprar "$E" 4000000000000001`
- **então:**
  - `{"error":"sold_out"}` com 409
  - `vagas "$E"` mostra 0: o evento continua na listagem
- **matriz:** M5, M9

#### `C12` — 30 compras simultâneas não passam da lotação
- **dado:** o produto no ar
- **quando:** `for r in 1 2 3; do E=$(id "$(publicado "$(nome Rajada)" 5 10,00)"); seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/api/partner/events/$E/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c; echo "vagas: $(vagas "$E")"; done`
- **então:**
  - nas três rodadas, exatamente `5 202` e `25 409`
  - nas três, `vagas: 0`
- **matriz:** M10

### Consultar

#### `C13` — consulta do ingresso
- **dado:** `E=$(id "$(publicado "$(nome Consulta)")"); C=$(comprar "$E" 4000000000000003); T=$(echo "$C" | campo .ticketId)`
- **quando:** `ingresso "$T"`
- **então:**
  - 200, exatamente `{"ticketId":"<$T>","code":"<o code de $C>","eventId":"<$E>","status":"pending","checkedIn":false}`, sem outros campos
- **matriz:** M15

#### `C14` — ingresso que não existe
- **dado:** o produto no ar
- **quando:** `for t in tkt_naoexiste0000000 abc %00; do ingresso "$t"; done`
- **então:**
  - as três respostas são `{"error":"ticket_not_found"}` com 404
- **matriz:** M16

### Responder o pagamento

#### `C15` — final 0001 confirma em 2 a 5 s
- **dado:** `E=$(id "$(publicado "$(nome Rapido)")")`
- **quando:** `t0=$(agora); C=$(comprar "$E" 4000000000000001)`
- **então:**
  - `echo "$C"` mostra 202 com `status` `pending`
  - `esperar "$(echo "$C" | campo .ticketId)" confirmed 6 "$t0"` mostra `confirmed em <ms>`, com os milissegundos entre 2000 e 5000
- **matriz:** M17

#### `C16` — final 0002 e final fora da tabela recusam em 2 a 5 s
- **dado:** `E=$(id "$(publicado "$(nome Recusa)" 2)")`
- **quando:** `for c in 4000000000000002 4000000000000009; do t0=$(agora); C=$(comprar "$E" "$c"); echo "$C" | campo .status; esperar "$(echo "$C" | campo .ticketId)" declined 6 "$t0"; done`: a compra, repetida com cada cartão e acompanhada até a resposta (a espera só observa)
- **então:**
  - para cada cartão, `pending` e depois `declined em <ms>`, com os milissegundos entre 2000 e 5000
  - `vagas "$E"` mostra 2
- **matriz:** M18

#### `C17` — final 0003 confirma em 30 a 40 s
- **dado:** `E=$(id "$(publicado "$(nome Lento)")")`
- **quando:** `t0=$(agora); C=$(comprar "$E" 4000000000000003)`
- **então:**
  - `echo "$C"` mostra 202 com `status` `pending`
  - `esperar "$(echo "$C" | campo .ticketId)" confirmed 42 "$t0"` mostra `confirmed em <ms>`, com os milissegundos entre 30000 e 40000
- **matriz:** M19

#### `C18` — final 0004 recusa em 30 a 40 s
- **dado:** `E=$(id "$(publicado "$(nome LentoRecusa)" 1)")`
- **quando:** `t0=$(agora); C=$(comprar "$E" 4000000000000004)`
- **então:**
  - `echo "$C"` mostra 202 com `status` `pending`
  - `esperar "$(echo "$C" | campo .ticketId)" declined 42 "$t0"` mostra `declined em <ms>`, com os milissegundos entre 30000 e 40000
  - `vagas "$E"` mostra 1
- **matriz:** M20

#### `C19` — o pendente segura a vaga
- **dado:** `E=$(id "$(publicado "$(nome Segura)" 1)"); T=$(comprar "$E" 4000000000000004 | campo .ticketId)`
- **quando:** `comprar "$E" 4000000000000001`
- **então:**
  - `{"error":"sold_out"}` com 409
  - `ingresso "$T" | campo .status` mostra `pending`
- **matriz:** M9

#### `C27` — a vaga devolvida pela recusa vende de novo
- **dado:** `E=$(id "$(publicado "$(nome Devolve)" 1)"); T=$(comprar "$E" 4000000000000002 | campo .ticketId)`, e `esperar "$T" declined 6` mostra `declined`
- **quando:** `C=$(comprar "$E" 4000000000000001)`
- **então:**
  - `echo "$C"` mostra 202
  - `esperar "$(echo "$C" | campo .ticketId)" confirmed 6` mostra `confirmed`
  - `vagas "$E"` mostra 0
- **matriz:** M11, M18

#### `C20` — pendente sobrevive a derrubar e subir
- **dado:** `E=$(id "$(publicado "$(nome Queda)")"); t0=$(agora); T=$(comprar "$E" 4000000000000003 | campo .ticketId)`, e `ingresso "$T" | campo .status` mostra `pending`
- **quando:** `npm run down && npm run up`
- **então:**
  - os dois comandos saem com 0
  - logo em seguida, `ingresso "$T" | campo .status; echo $(( $(agora) - t0 ))` mostra `pending` e menos de 30000. Se passou de 30000, a máquina demorou demais para derrubar e subir, o item não conclui nada e é refeito uma vez
  - `esperar "$T" confirmed 45 "$t0"` mostra `confirmed`
- **matriz:** M23

### Editar com vagas ocupadas

#### `C21` — lotação abaixo das vagas ocupadas é recusada
- **dado:** `N=$(nome Reduz); G=$(publicado "$N" 2); E=$(id "$G")`, e `comprar "$E" 4000000000000001; comprar "$E" 4000000000000003` deram 202
- **quando:** `enviar a "$G" "name=$N" capacity=1 price=100,00`
- **então:**
  - 422, com "A lotação não pode ser menor que 2: é o número de ingressos vendidos ou com pagamento em análise."
  - `abrir a "$G"` mostra a lotação 2
  - `vagas "$E"` mostra 0
- **matriz:** M25

#### `C22` — lotação igual às ocupadas ou maior é aceita
- **dado:** `N=$(nome Ajusta); G=$(publicado "$N" 3); E=$(id "$G")`, e `comprar "$E" 4000000000000003` deu 202
- **quando:** `enviar a "$G" "name=$N" capacity=1 price=100,00; vagas "$E"; enviar a "$G" "name=$N" capacity=10 price=100,00; vagas "$E"`
- **então:**
  - o primeiro envio dá 303 para a gestão; `vagas` mostra 0
  - o segundo dá 303; `vagas` mostra 9
- **matriz:** M26

#### `C23` — redução da lotação ao mesmo tempo que uma compra
- **dado:** o produto no ar
- **quando:** `for i in $(seq 5); do N=$(nome Disputa); G=$(publicado "$N" 2); E=$(id "$G"); comprar "$E" 4000000000000003 >/dev/null; comprar "$E" 4000000000000001 >"$W/c.txt" & enviar a "$G" "name=$N" capacity=1 price=100,00 >"$W/e.txt" & wait; echo "$(tail -n1 "$W/c.txt") $(tail -n1 "$W/e.txt" | cut -c1-3) $(vagas "$E")"; done`
- **então:**
  - cada linha é `202 422 0` (a compra pegou a vaga) ou `409 303 0` (a lotação mudou primeiro)
- **matriz:** M27

#### `C24` — preço novo vale na listagem
- **dado:** `N=$(nome Preco); G=$(publicado "$N" 5 100,00); E=$(id "$G")`, e `comprar "$E" 4000000000000001` deu 202
- **quando:** `enviar a "$G" "name=$N" capacity=5 price=150,00`
- **então:**
  - 303 para a gestão
  - na listagem, o item de `$E` tem `priceCents` 15000 e `availableSeats` 4
- **matriz:** M28

### Outros endereços

#### `C25` — endereço fora das três rotas
- **dado:** o produto no ar
- **quando:** `for e in /api/partner/nada /api/partner/events/ /api/partner/%zz; do curl -s -w '\n%{http_code}\n' "$API$e"; api GET "$e"; done; api DELETE /api/partner/events`
- **então:**
  - sem a chave, as três respostas são `{"error":"unauthorized"}` com 401
  - com a chave, as quatro respostas são `{"error":"not_found"}` com 404
- **matriz:** M30

#### `C28` — id vazio na consulta do ingresso
- **dado:** o produto no ar
- **quando:** `curl -s -w '\n%{http_code}\n' "$API/api/partner/tickets/"; api GET /api/partner/tickets/`
- **então:**
  - sem a chave, a resposta é `{"error":"unauthorized"}` com 401
  - com a chave, a resposta é `{"error":"not_found"}` com 404
- **matriz:** M30

#### `C29` — endereço sob `/api` fora de `/api/partner/`
- **dado:** o produto no ar
- **quando:** `for e in /api /api/ /api/outro /api/outro/a/b; do curl -s -w '\n%{http_code}\n' "$API$e"; api GET "$e"; done; api POST /api/outro '{}'`
- **então:**
  - sem a chave, as quatro respostas são `{"error":"unauthorized"}` com 401
  - com a chave, as cinco respostas são `{"error":"not_found"}` com 404, em JSON, nenhuma página HTML
- **matriz:** M32

## Mapeamento

| Critério | Itens |
|---|---|
| CA-17 | C04, C06, C08, C10, C11, C13, C14 |
| CA-18 | C01, C02, C26 |
| CA-19 | C06, C07 |
| CA-20 | C08, C09, C10, C11 |
| CA-21 | C15, C16, C17, C18, C19, C27 |
| CA-22 | C12 |
| CA-23 | C13, C14 |
| CA-35 | C20 |
| CX-01 | Gates, C20 |
| CX-04 | C04, C10 |
| CX-05 | C21, C22, C23 |
| PRD A9, listagem vazia | C03 |
| RN-05 | C05 |
| Spec, regra "Endereço fora das três rotas" | C25, C28, C29 |
| R03, preço novo | C24 |
