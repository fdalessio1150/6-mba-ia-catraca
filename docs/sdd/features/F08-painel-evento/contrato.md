# Contrato — F08 Painel do evento

**Status:** aprovado
> **Pronto quando:** CA-31, CX-01, CX-09, CX-13, CX-15, CX-17 e CX-18 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. A porta do produto livre: a de `CATRACA_PORT`, se definida (AGENTS.md, "Mais de um checkout"), ou a 8081; se outro checkout da Catraca a usa, `npm run down` nele.

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens.
- As contas dos dados iniciais, com as senhas da seção "Credenciais" do `README.md` do clone: organizador A (`$EMAIL_A`, `$SENHA_A`), organizador B (`$EMAIL_B`, `$SENHA_B`) e participante (`$EMAIL_P`, `$SENHA_P`).
- As sessões `a`, `b` e `p`, abertas uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"; entrar b "$EMAIL_B" "$SENHA_B"; entrar p "$EMAIL_P" "$SENHA_P"`, os três com 303.
- Um participante novo, criado pelo cadastro dentro do item que compra pela vitrine (`participante`). Usado por: C05.

**Configuração:** os endereços (README, "Endereços"), a chave de parceiro (README, "Credenciais") e as funções abaixo, em bash. São as dos contratos da F03 à F07, menos `numeros`, `painel` e `mudar`, que são novas. As de pedido mostram o corpo e, na última linha, o status e, nas páginas, o endereço do redirecionamento. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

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
# campo <expressão>: aplica a expressão ao JSON da primeira linha da entrada (ex.: campo .status)
campo()  { head -n1 | node -e "const v = JSON.parse(require('fs').readFileSync(0, 'utf8'))$1; console.log(typeof v === 'string' ? v : JSON.stringify(v))"; }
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
# vendido <id do evento> <cartão>: compra pela API e guarda o ticketId em $T e o código em $C
vendido() { local r; r=$(comprar "$1" "$2"); T=$(echo "$r" | campo .ticketId); C=$(echo "$r" | campo .code); }
# confirmado <id do evento>: compra com o final 0001 e espera o confirmed, até 10 s; $T e $C como em "vendido"
confirmado() { vendido "$1" 4000000000000001; esperar "$T" confirmed 10 >/dev/null; }
# checkin <sessão> <endereço de gestão> <código>: o check-in pela página de gestão, com o Referer dela, seguindo o redirecionamento; a última linha mostra o status final, o endereço final e quantos redirecionamentos houve
checkin() { curl -s -L -w '\n%{http_code} %{url_effective} %{num_redirects}\n' -b "$W/$1.cookies" -H "Referer: $WEB$2" --data-urlencode "code=$3" "$WEB$2/check-ins"; }
# numeros: os seis números do painel da página na entrada, numa linha, no texto visível e na ordem do rascunho; ou "sem painel"
numeros() { node -e 'const t = require("fs").readFileSync(0, "utf8").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); const m = t.match(/Confirmados [\d.]+ Pendentes [\d.]+ Check-ins [\d.]+ Vagas disponíveis [\d.]+ Receita R\$ [\d.]+,\d\d Estornados [\d.]+/); console.log(m ? m[0] : "sem painel")'; }
# painel <sessão> <endereço de gestão>: abre a página e mostra os números
painel() { abrir "$1" "$2" | numeros; }
# mudar <endereço de gestão> <lotação> <preço>: o organizador A muda a lotação e o preço de um evento criado por "publicado"; mostra a resposta inteira
mudar()  { enviar a "$1" "name=Evento mudado" "startsAt=2099-01-31T21:00" "venue=Bar do Porto" "capacity=$2" "price=$3"; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas páginas, conta o texto visível: no painel, cada rótulo seguido do valor, na ordem Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita, Estornados. Nenhum navegador é necessário.

**Ordem:** Gates vem primeiro, com nada no ar. Os itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/dashboard/` e nenhum teste falho (matriz: M16).

## Itens

### Números do painel

#### `C01` — evento publicado sem vendas
- **dado:** `G=$(publicado "$(nome Vazio)" 5)`; outro evento do mesmo organizador com uma venda: `confirmado "$(id "$(publicado "$(nome Vizinho)")")"`
- **quando:** `abrir a "$G"`
- **então:**
  - 200, com uma seção "Painel"
  - a mesma resposta, passada por `numeros`, mostra `Confirmados 0 Pendentes 0 Check-ins 0 Vagas disponíveis 5 Receita R$ 0,00 Estornados 0`
- **matriz:** M2, M9

#### `C02` — rascunho
- **dado:** `G=$(rascunho "$(nome Rascunho)" 5)`
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 0 Pendentes 0 Check-ins 0 Vagas disponíveis 5 Receita R$ 0,00 Estornados 0`
- **matriz:** M1

#### `C03` — compras pela API: confirmada, recusada e pendente
- **dado:** `G=$(publicado "$(nome Parceiro)" 5 "100,00")`, `E=$(id "$G")`; `confirmado "$E"`; `vendido "$E" 4000000000000002; esperar "$T" declined 10` mostra `declined`; por último, `vendido "$E" 4000000000000003`, há menos de 30 s
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 1 Pendentes 1 Check-ins 0 Vagas disponíveis 3 Receita R$ 100,00 Estornados 0`
- **matriz:** M3
- **nota:** CX-13: pendente ocupa vaga e não soma na receita; a recusada não conta em nada.

#### `C04` — a receita usa o preço de cada compra
- **dado:** `G=$(publicado "$(nome Preço)" 2 "100,00")`, `E=$(id "$G")`; `confirmado "$E"; confirmado "$E"`; `mudar "$G" 3 "150,00" | tail -n1` começa com `303`; `confirmado "$E"`
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 3 Pendentes 0 Check-ins 0 Vagas disponíveis 0 Receita R$ 350,00 Estornados 0`
- **matriz:** M4
- **nota:** os números do passo 9 do fluxo do avaliador (rascunho).

#### `C05` — vendas da vitrine contam como as da API
- **dado:** `participante q >/dev/null`; `G=$(publicado "$(nome Canais)" 5 "1234,50")`, `E=$(id "$G")`; `T=$(vitrine q "$E" 4000000000000001 | tkt); esperar "$T" confirmed 10` mostra `confirmed`; `confirmado "$E"`; por último, `vitrine q "$E" 4000000000000003 | tail -n1` começa com `303`, há menos de 30 s
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 2 Pendentes 1 Check-ins 0 Vagas disponíveis 2 Receita R$ 2.469,00 Estornados 0`
- **matriz:** M6

#### `C06` — pendente comprado antes da mudança de preço
- **dado:** `G=$(publicado "$(nome Antigo)" 5 "100,00")`, `E=$(id "$G")`; `T0=$(agora); vendido "$E" 4000000000000003`; logo em seguida, `mudar "$G" 5 "150,00" | tail -n1` começa com `303`, e `painel a "$G"` mostra `Confirmados 0 Pendentes 1` e `Receita R$ 0,00`; `esperar "$T" confirmed 45 "$T0"` mostra `confirmed`
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 1 Pendentes 0 Check-ins 0 Vagas disponíveis 4 Receita R$ 100,00 Estornados 0`
- **matriz:** M5
- **nota:** R12, "com o preço vigente no momento de cada compra".

#### `C07` — check-in
- **dado:** `G=$(publicado "$(nome Porta)" 5 "100,00")`, `E=$(id "$G")`; `confirmado "$E"; confirmado "$E"`; `painel a "$G"` mostra `Confirmados 2` e `Check-ins 0`
- **quando:** `checkin a "$G" "$C"`
- **então:**
  - a página mostra "Entrada liberada"
  - a mesma resposta, passada por `numeros`, mostra `Confirmados 2 Pendentes 0 Check-ins 1 Vagas disponíveis 3 Receita R$ 200,00 Estornados 0`
- **matriz:** M7

#### `C08` — evento cancelado
- **dado:** `G=$(publicado "$(nome Cancelado)" 5 "50,00")`, `E=$(id "$G")`; `confirmado "$E"; checkin a "$G" "$C"` mostra "Entrada liberada"; `confirmado "$E"`; `vendido "$E" 4000000000000002; esperar "$T" declined 10` mostra `declined`; `vendido "$E" 4000000000000003`; logo em seguida, `enviar a "$G/cancellation" | tail -n1` começa com `303`; depois, `sleep 10`
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 0 Pendentes 0 Check-ins 0 Vagas disponíveis 0 Receita R$ 0,00 Estornados 2`
- **matriz:** M8

#### `C09` — evento que já começou
- **dado:** `G=$(publicado "$(nome Começou)" 5 "100,00" "$(em 15)")`, `E=$(id "$G")`; `confirmado "$E"`; depois de `sleep 16`, `abrir a "$G"` mostra "O evento já começou e não pode mais ser editado."
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 1 Pendentes 0 Check-ins 0 Vagas disponíveis 4 Receita R$ 100,00 Estornados 0`
- **matriz:** M10

#### `C10` — depois de 30 compras simultâneas
- **dado:** `G=$(publicado "$(nome Rajada)" 5 "10,00")`, `E=$(id "$G")`; `{ for i in $(seq 30); do comprar "$E" 4000000000000001 "carga$i@example.com" | tail -n1 & done; wait; } | sort | uniq -c` mostra 5 respostas `202` e 25 `409`; depois, `sleep 10`
- **quando:** `painel a "$G"`
- **então:**
  - mostra `Confirmados 5 Pendentes 0 Check-ins 0 Vagas disponíveis 0 Receita R$ 50,00 Estornados 0`
- **matriz:** M11

#### `C11` — a página de uma edição recusada também mostra o painel
- **dado:** `G=$(publicado "$(nome Recusa)" 5 "100,00")`, `E=$(id "$G")`; `confirmado "$E"; confirmado "$E"`
- **quando:** `mudar "$G" 1 "150,00"`
- **então:**
  - a última linha começa com `422`
  - a mesma resposta, passada por `numeros`, mostra `Confirmados 2 Pendentes 0 Check-ins 0 Vagas disponíveis 3 Receita R$ 200,00 Estornados 0`
- **matriz:** M12

### Acesso

**Dado comum:** `N=$(nome Alheio)`, `G=$(publicado "$N" 5)`, do organizador A, `confirmado "$(id "$G")"`, e `painel a "$G"` mostra `Confirmados 1`.

#### `C12` — outro organizador
- **dado:** (comum)
- **quando:** `abrir b "$G"`
- **então:**
  - a última linha começa com `404`, e a página mostra "Página não encontrada."
  - sem `$N`, e a mesma resposta, passada por `numeros`, mostra `sem painel`
- **matriz:** M14

#### `C13` — participante
- **dado:** (comum)
- **quando:** `abrir p "$G"`
- **então:**
  - a última linha começa com `403`, e a página mostra "Esta área é só para organizadores."
  - sem `$N`, e a mesma resposta, passada por `numeros`, mostra `sem painel`
- **matriz:** M15

#### `C14` — visitante
- **dado:** (comum)
- **quando:** `abrir visitante "$G"`
- **então:**
  - a última linha começa com `303 $WEB/login`
  - sem `$N`, e a mesma resposta, passada por `numeros`, mostra `sem painel`
- **matriz:** M15

## Mapeamento

| Critério | Itens |
|---|---|
| CA-31 | C01, C02, C03, C04, C07, C08, C09, C10, C11 |
| CX-01 | Gates, C01 |
| CX-09 | C12, C13, C14 |
| CX-13 | C03, C04, C06 |
| CX-15 | C05 |
| CX-17 | C07 |
| CX-18 | C08 |
