# Contrato — F07 Cancelamento de evento

**Status:** aprovado
> **Pronto quando:** CA-29, CA-30, CA-36, CX-01, CX-08, CX-12, CX-14 e CX-16 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01 a F07.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. A porta do produto livre: a de `CATRACA_PORT`, se definida (AGENTS.md, "Mais de um checkout"), ou a 8081; se outro checkout da Catraca a usa, `npm run down` nele.

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens.
- As contas dos dados iniciais, com as senhas da seção "Credenciais" do `README.md` do clone: organizador A (`$EMAIL_A`, `$SENHA_A`), organizador B (`$EMAIL_B`, `$SENHA_B`) e participante (`$EMAIL_P`, `$SENHA_P`).
- As sessões `a`, `b` e `p`, abertas uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"; entrar b "$EMAIL_B" "$SENHA_B"; entrar p "$EMAIL_P" "$SENHA_P"`, os três com 303.
- Participantes novos, criados pelo cadastro dentro de cada item que compra pela vitrine (`participante`), para cada item ter os próprios ingressos.

**Configuração:** os endereços (README, "Endereços"), a chave de parceiro (README, "Credenciais") e as funções abaixo, em bash. `abrir`, `entrar`, `enviar`, `nome` e `em` são as do contrato da F03; `rascunho`, `publicado`, `id`, `api`, `comprar`, `ingresso`, `campo`, `vagas`, `agora` e `esperar`, as do contrato da F04; `participante`, `vitrine` e `tkt`, as do contrato da F05; `vendido`, `confirmado` e `checkin`, as do contrato da F06. `corrida` e `situacao` são novas. As de pedido mostram o corpo e, na última linha, o status e, nas páginas, o endereço do redirecionamento. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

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
# vendido <id do evento> <cartão>: compra pela API e guarda o ticketId em $T e o código em $C
vendido() { local r; r=$(comprar "$1" "$2"); T=$(echo "$r" | campo .ticketId); C=$(echo "$r" | campo .code); }
# confirmado <id do evento>: compra com o final 0001 e espera o confirmed, até 10 s; $T e $C como em "vendido"
confirmado() { vendido "$1" 4000000000000001; esperar "$T" confirmed 10 >/dev/null; }
# checkin <sessão> <endereço de gestão> <código>: o check-in pela página de gestão, com o Referer dela, seguindo o redirecionamento; a última linha mostra o status final, o endereço final e quantos redirecionamentos houve
checkin() { curl -s -L -w '\n%{http_code} %{url_effective} %{num_redirects}\n' -b "$W/$1.cookies" -H "Referer: $WEB$2" --data-urlencode "code=$3" "$WEB$2/check-ins"; }
# corrida <id do evento> <endereço de gestão>: 10 compras pela API, com o final 0001, e o cancelamento pelo organizador A, todos ao mesmo tempo; mostra o status do cancelamento e a contagem dos status das compras, e guarda em $TS os ticketIds das compras aceitas
corrida() { local R i; R=$(mktemp -d); for i in $(seq 10); do comprar "$1" 4000000000000001 "c$i@example.com" > "$R/$i" & done; enviar a "$2/cancellation" | tail -n1 > "$R/cancelamento" & wait; echo "cancelamento: $(cut -d' ' -f1 "$R/cancelamento")"; for i in $(seq 10); do tail -n1 "$R/$i"; done | sort | uniq -c; TS=$(for i in $(seq 10); do head -n1 "$R/$i" | grep -o 'tkt_[A-Za-z0-9_-]*'; done); }
# situacao: a contagem dos status, na API, dos ingressos de $TS
situacao() { local t; for t in $TS; do ingresso "$t" | campo .status; done | sort | uniq -c; }
```

**Verificação:** por HTTP e pela leitura do `README.md`; a evidência é a saída do comando. Nas páginas, conta o texto visível e, nos formulários e links, o endereço de destino. Nas respostas da API, conta o JSON exato: os mesmos campos e valores, em qualquer ordem de chave. Nenhum navegador é necessário.

**Ordem:** Gates vem primeiro, com nada no ar. Os itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/cancellation/` e nenhum teste falho (matriz: M26).

## Itens

### Cancelar

#### `C01` — o botão fica na página de gestão do publicado
- **dado:** `G=$(publicado "$(nome Botão)")`
- **quando:** `abrir a "$G"`
- **então:**
  - 200, com a seção "Cancelar evento" e um link para `$G/cancellation`
- **matriz:** M1

#### `C02` — a confirmação avisa e não cancela
- **dado:** `G=$(publicado "$(nome Confirma)")`, `E=$(id "$G")`
- **quando:** `abrir a "$G/cancellation"`
- **então:**
  - 200, com "Cancelar é irreversível: o evento sai da vitrine e da API de parceiros, não vende mais e não pode ser editado nem publicado de novo. Os ingressos confirmados serão estornados e os pendentes, cancelados."
  - um formulário que envia, por POST, a `$G/cancellation`, com o botão "Sim, cancelar o evento", e o link "Voltar sem cancelar", para `$G`
  - `vagas "$E"` mostra 5: o evento continua à venda
- **matriz:** M2

#### `C03` — confirmar cancela o evento
- **dado:** `G=$(publicado "$(nome Cancela)")`, `E=$(id "$G")`, sem ingressos
- **quando:** `enviar a "$G/cancellation"`
- **então:**
  - a última linha é `303 $WEB$G?notice=cancelled`
  - `abrir a "$G?notice=cancelled"` mostra "Evento cancelado. Os ingressos confirmados foram estornados e os pendentes, cancelados." e o status "Cancelado"
  - `vagas "$E"` mostra `ausente`
- **matriz:** M3, M5

#### `C04` — em até 10 s, confirmados estornados e pendentes cancelados
- **dado:** `G=$(publicado "$(nome Estorno)")`, `E=$(id "$G")`; `confirmado "$E"; T1=$T`; `vendido "$E" 4000000000000003; T2=$T`; `vendido "$E" 4000000000000002; T3=$T; esperar "$T3" declined 10 >/dev/null`; o cancelamento vem antes de 30 s da compra de `$T2`
- **quando:** `T0=$(agora); enviar a "$G/cancellation"`
- **então:**
  - `esperar "$T1" refunded 10 "$T0"` mostra `refunded em` menos de 10000 ms
  - `esperar "$T2" cancelled 10 "$T0"` mostra `cancelled em` menos de 10000 ms
  - `ingresso "$T3" | campo .status` mostra `declined`
- **matriz:** M3
- **nota:** CA-30 e CX-12, "em até 10 s, a consulta mostra refunded e cancelled".

#### `C05` — a resposta do gateway que chega depois não muda o status
- **dado:** `G=$(publicado "$(nome Tardio)")`, `E=$(id "$G")`; `T0=$(agora); vendido "$E" 4000000000000003`; logo em seguida, `enviar a "$G/cancellation"`, com 303
- **quando:** `esperar "$T" confirmed 45 "$T0"`
- **então:**
  - mostra `cancelled em` 45000 ms ou mais: em 45 s da compra, passada a resposta do final 0003 (30 a 40 s, rascunho), o ingresso nunca ficou `confirmed`
- **matriz:** M13

#### `C06` — o ingresso que passou pelo check-in também é estornado
- **dado:** `G=$(publicado "$(nome Usado)")`, `E=$(id "$G")`; `confirmado "$E"`; `checkin a "$G" "$C"` mostra "Entrada liberada"
- **quando:** `enviar a "$G/cancellation"`
- **então:**
  - `esperar "$T" refunded 10` mostra `refunded`
  - `ingresso "$T" | campo .checkedIn` mostra `true`
- **matriz:** M3, M12

#### `C07` — o evento que já começou também é cancelado
- **dado:** `G=$(publicado "$(nome Começou)" 5 "100,00" "$(em 15)")`, `E=$(id "$G")`; `confirmado "$E"`; depois de `sleep 16`, `abrir a "$G"` mostra "O evento já começou e não pode mais ser editado." e o link para `$G/cancellation`
- **quando:** `enviar a "$G/cancellation"`
- **então:**
  - a última linha é `303 $WEB$G?notice=cancelled`
  - `esperar "$T" refunded 10` mostra `refunded`
- **matriz:** M1, M4

#### `C08` — cancelar de novo não muda nada
- **dado:** `G=$(publicado "$(nome Duas)")`, `E=$(id "$G")`; `confirmado "$E"`; `enviar a "$G/cancellation"`, com 303; `esperar "$T" refunded 10` mostra `refunded`
- **quando:** `enviar a "$G/cancellation"`
- **então:**
  - a última linha é `303 $WEB$G?notice=cancelled`
  - `ingresso "$T" | campo .status` mostra `refunded`
  - `abrir a "$G"` mostra o status "Cancelado"
- **matriz:** M6
- **nota:** PRD A22.

#### `C09` — rascunho não se cancela
- **dado:** `G=$(rascunho "$(nome Rascunho)")`; `abrir a "$G"` não tem link para `$G/cancellation`
- **quando:** `enviar a "$G/cancellation"`
- **então:**
  - a última linha começa com `422`, e a página mostra "Rascunho não se cancela: para tirá-lo da lista, exclua-o."
  - `abrir a "$G"` mostra o status "Rascunho"
- **matriz:** M7

### Fora da gestão

**Dado comum:** `N=$(nome Fora)`, `G=$(publicado "$N")`, `E=$(id "$G")`, e `enviar a "$G/cancellation"`, com 303.

#### `C10` — sai da listagem da API e não vende
- **dado:** (comum)
- **quando:** `comprar "$E" 4000000000000001`
- **então:**
  - `{"error":"event_not_available"}` e, na última linha, `404`
  - `vagas "$E"` mostra `ausente`
- **matriz:** M8, M9

#### `C11` — sai da vitrine
- **dado:** (comum)
- **quando:** `abrir visitante /`
- **então:**
  - 200, sem `$N`
  - `abrir visitante "/events/$E"` responde 404, com "Este evento não está à venda." e sem `$N`
- **matriz:** M8, M10

#### `C12` — compra pela vitrine de evento cancelado depois de a página abrir
- **dado:** `participante q >/dev/null`; `N=$(nome Aberta)`, `G=$(publicado "$N")`, `E=$(id "$G")`; `abrir q "/events/$E"` mostra o campo do cartão; depois, `enviar a "$G/cancellation"`, com 303
- **quando:** `vitrine q "$E" 4000000000000001`
- **então:**
  - a última linha começa com `404`, e a página mostra "Este evento não está mais à venda."
  - `abrir q /my-tickets` mostra "Você ainda não comprou nenhum ingresso."
- **matriz:** M10

#### `C13` — Meus ingressos mostra estornado e cancelado
- **dado:** `participante q >/dev/null`; `G=$(publicado "$(nome Meus)")`, `E=$(id "$G")`; `T1=$(vitrine q "$E" 4000000000000001 | tkt); esperar "$T1" confirmed 10 >/dev/null`; `T2=$(vitrine q "$E" 4000000000000003 | tkt)`; `K1=$(ingresso "$T1" | campo .code); K2=$(ingresso "$T2" | campo .code)`; `enviar a "$G/cancellation"`, com 303; `esperar "$T2" cancelled 10` mostra `cancelled`
- **quando:** `abrir q /my-tickets`
- **então:**
  - 200, com `$K1` e "Estornado" no mesmo ingresso
  - `$K2` e "Cancelado" no mesmo ingresso
  - nos dois, "O evento foi cancelado."
- **matriz:** M11

#### `C27` — Meus ingressos diz por que o ingresso foi recusado
- **dado:** `participante q >/dev/null`; `G=$(publicado "$(nome Recusa)")`, `E=$(id "$G")`; `T=$(vitrine q "$E" 4000000000000002 | tkt); esperar "$T" declined 10` mostra `declined`; `K=$(ingresso "$T" | campo .code)`
- **quando:** `abrir q /my-tickets`, e de novo depois de `enviar a "$G/cancellation"`, com 303
- **então:**
  - nas duas, 200, com `$K`, "Recusado" e "O pagamento foi recusado." no mesmo ingresso
  - na primeira, sem "O evento foi cancelado."
  - na segunda, com "O evento foi cancelado." no mesmo ingresso, depois de "O pagamento foi recusado."
- **matriz:** M27, M28

#### `C14` — compra ao mesmo tempo que o cancelamento nunca termina confirmada
- **dado:** em cada rodada, um evento novo: `G=$(publicado "$(nome Corrida)" 10)`, `E=$(id "$G")`
- **quando:** em 3 rodadas: `corrida "$E" "$G"`
- **então:**
  - em cada rodada, `cancelamento: 303`, e as 10 compras somam `202` e `404`, em qualquer proporção
  - em cada rodada, depois de `sleep 10`, `situacao` mostra só `cancelled` e `refunded`, nunca `confirmed` nem `pending`
- **matriz:** M14
- **nota:** CX-12, "compra ao mesmo tempo que o cancelamento nunca termina confirmada"; com 0 compras aceitas, `situacao` não mostra nada, e a rodada vale.

### Depois do cancelamento

**Dado comum:** `N=$(nome Depois)`, `G=$(publicado "$N")`, `E=$(id "$G")`, e `enviar a "$G/cancellation"`, com 303.

#### `C15` — a página de gestão não permite editar nem republicar
- **dado:** (comum)
- **quando:** `abrir a "$G"`
- **então:**
  - 200, com o status "Cancelado" e "O evento foi cancelado e não pode mais ser alterado."
  - nenhum formulário que envia a `$G`, e nenhum link nem formulário para `$G/publication`, `$G/deletion` ou `$G/cancellation`
- **matriz:** M15

#### `C16` — editar pelo envio direto é recusado
- **dado:** (comum)
- **quando:** `enviar a "$G" "name=Outro nome" "startsAt=2099-01-31T21:00" "venue=Bar do Porto" "capacity=5" "price=100,00"`
- **então:**
  - a última linha começa com `422`, e a página mostra "O evento foi cancelado e não pode mais ser alterado."
  - `abrir a "$G"` mostra `$N`, e não "Outro nome"
- **matriz:** M16

#### `C17` — republicar e excluir pelo envio direto são recusados
- **dado:** (comum)
- **quando:** `enviar a "$G/publication"`, e de novo com `"$G/deletion"`
- **então:**
  - nos dois, a última linha começa com `422`, e a página mostra "O evento foi cancelado e não pode mais ser alterado."
  - `abrir a "$G"` responde 200, com o status "Cancelado"
  - `vagas "$E"` mostra `ausente`
- **matriz:** M16

#### `C18` — "Meus eventos" mostra o cancelado
- **dado:** (comum)
- **quando:** `abrir a /organizer/events`
- **então:**
  - 200, com `$N` e o status "Cancelado"
- **matriz:** M18

### Check-in

#### `C19` — código de ingresso do evento cancelado
- **dado:** `G=$(publicado "$(nome Portaria)")`, `E=$(id "$G")`; `confirmado "$E"; C1=$C`; `checkin a "$G" "$C1"` mostra "Entrada liberada"; `confirmado "$E"; C2=$C`; `vendido "$E" 4000000000000003; C3=$C`; `enviar a "$G/cancellation"`, com 303; `abrir a "$G"` tem o campo `code` e o botão "Fazer check-in"
- **quando:** `checkin a "$G" "$C1"`, e de novo com `"$C2"` e com `"$C3"`
- **então:**
  - nas três, a última linha começa com `422`, e a página mostra "Evento cancelado", sem "Entrada liberada"
- **matriz:** M19
- **nota:** CX-16: `$C1` já passou pelo check-in e está estornado; `$C2` está estornado; `$C3` está cancelado.

#### `C20` — código de outro evento continua inválido
- **dado:** `G=$(publicado "$(nome Fechado)")`, `enviar a "$G/cancellation"`, com 303; outro evento, `E2=$(id "$(publicado "$(nome Aberto)")")`, e `confirmado "$E2"`
- **quando:** `checkin a "$G" "$C"`, e de novo com `ZZZZZZZZ`
- **então:**
  - nas duas, a última linha começa com `422`, e a página mostra "Ingresso inválido para este evento"
  - `ingresso "$T"` mostra `confirmed` e `checkedIn` `false`
- **matriz:** M20

### Acesso

**Dado comum:** `N=$(nome Alheio)`, `G=$(publicado "$N")`, `E=$(id "$G")`, do organizador A, e `confirmado "$E"`.

#### `C21` — outro organizador não cancela
- **dado:** (comum)
- **quando:** `enviar b "$G/cancellation"`
- **então:**
  - 404 com "Página não encontrada.", sem `$N`
  - `ingresso "$T" | campo .status` mostra `confirmed`, e `vagas "$E"` mostra 4
- **matriz:** M21

#### `C22` — outro organizador não abre a confirmação
- **dado:** (comum)
- **quando:** `abrir b "$G/cancellation"`
- **então:**
  - 404 com "Página não encontrada.", sem `$N`
- **matriz:** M21

#### `C23` — participante não cancela
- **dado:** (comum)
- **quando:** `enviar p "$G/cancellation"`
- **então:**
  - 403 com "Esta área é só para organizadores.", sem `$N`
  - `ingresso "$T" | campo .status` mostra `confirmed`, e `vagas "$E"` mostra 4
- **matriz:** M22

#### `C24` — visitante não cancela
- **dado:** (comum)
- **quando:** `enviar visitante "$G/cancellation"`
- **então:**
  - a última linha começa com `303 $WEB/login`
  - `ingresso "$T" | campo .status` mostra `confirmed`, e `vagas "$E"` mostra 4
- **matriz:** M22

#### `C25` — envio vindo de outro site
- **dado:** (comum)
- **quando:** `curl -s -w "$FIM" -X POST -b "$W/a.cookies" -H 'Origin: http://outro-site.example' "$WEB$G/cancellation"`
- **então:**
  - 403 com "Envio recusado: o formulário não veio de uma página da Catraca."
  - `ingresso "$T" | campo .status` mostra `confirmed`, e `vagas "$E"` mostra 4
- **matriz:** M23

### Entrega

#### `C26` — o README lista os PRs da wave paralela
- **dado:** o clone do commit avaliado
- **quando:** `sed -n '/^## Mapa dos artefatos/,/^## /p' README.md | grep -o 'https://github.com/fdalessio1150/6-mba-ia-catraca/pull/[0-9]*'`
- **então:**
  - mostra `https://github.com/fdalessio1150/6-mba-ia-catraca/pull/6` e `https://github.com/fdalessio1150/6-mba-ia-catraca/pull/7`
- **matriz:** M25

## Mapeamento

| Critério | Itens |
|---|---|
| CA-29 | C01, C02, C03, C09, C15, C16, C17 |
| CA-30 | C04, C06, C07 |
| CA-36 | C26 |
| CX-01 | Gates |
| CX-08 | C15, C16, C17, C21, C22, C23, C24, C25 |
| CX-12 | C04, C05, C10, C14 |
| CX-14 | C11, C12, C13 |
| CX-16 | C19, C20 |
| PRD A22 (cancelar de novo) | C08 |
| PRD J3.2b (cancelado na lista) | C18 |
| Spec A8 (o recusado diz o motivo) | C27 |
