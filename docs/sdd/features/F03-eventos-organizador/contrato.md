# Contrato — F03 Eventos do organizador

**Status:** aprovado
> **Pronto quando:** CA-11 a CA-16, CA-37, CA-38, CX-01 e CX-02 aparecem no mapeamento com pelo menos um item; todo item tem uma ação só, às vezes repetida com outros dados, e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, função e abreviação usada num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a F01, a F02 e a F03.

## Pré-requisitos

**Serviços:** Linux ou macOS com Docker (Compose 2.20 ou mais novo) rodando, Git, curl e Node.js LTS ≥ 22.13. Nenhum outro checkout da Catraca com o produto no ar na porta 8081 (se houver, `npm run down` nele).

**Estado:**
- Um clone limpo do repositório avaliado (`$REPO`), no commit avaliado (`$COMMIT`): `W=$(mktemp -d) && git clone "$REPO" "$W/catraca" && cd "$W/catraca" && git checkout "$COMMIT"`. Todos os comandos rodam na raiz dele.
- Depois dos Gates, o produto no ar por `npm run up`, no modo padrão, e assim em todos os itens.
- As contas dos dados iniciais, com as senhas da seção "Credenciais" do `README.md` do clone: organizador A (`$EMAIL_A`, `$SENHA_A`), organizador B (`$EMAIL_B`, `$SENHA_B`) e participante (`$EMAIL_P`, `$SENHA_P`).
- As sessões `a`, `b` e `p`, abertas uma vez antes dos itens: `entrar a "$EMAIL_A" "$SENHA_A"; entrar b "$EMAIL_B" "$SENHA_B"; entrar p "$EMAIL_P" "$SENHA_P"`, os três com 303.
- Só o organizador A cria eventos. B fica sem nenhum, e é assim que C22 confere a lista vazia.

**Configuração:** `export WEB=http://localhost:8081` (README, "Endereços") e as funções abaixo, em bash. As de pedido mostram a página e, na última linha, o status e o endereço do redirecionamento, se houver. `<sessão>` é um nome livre: cada nome é um navegador separado, com os próprios cookies.

```bash
FIM='\n%{http_code} %{redirect_url}\n'
: > "$W/visitante.cookies"     # a sessão "visitante" nunca entra
# abrir <sessão> <endereço>
abrir()  { curl -s -w "$FIM" -b "$W/$1.cookies" "$WEB$2"; }
# entrar <sessão> <e-mail> <senha> [next]
entrar() { curl -s -w "$FIM" -c "$W/$1.cookies" --data-urlencode "email=$2" --data-urlencode "password=$3" --data-urlencode "next=${4-}" "$WEB/login"; }
# enviar <sessão> <endereço> [campo=valor ...]
enviar() { local s=$1 e=$2 c d=(); shift 2; for c in "$@"; do d+=(--data-urlencode "$c"); done; curl -s -w "$FIM" -X POST -b "$W/$s.cookies" "${d[@]}" "$WEB$e"; }
# nome <texto>: o texto com um final único, para achar o evento na lista
nome()   { echo "$1 $(node -p 'crypto.randomUUID().slice(0, 8)')"; }
# em <segundos>: a data e a hora de Brasília daqui a tantos segundos (negativo: no passado)
em()     { node -p "new Date(Date.now() + ($1 - 10800) * 1000).toISOString().slice(0, 19)"; }
# rascunho <nome> [data]: o organizador A cria um evento; mostra o endereço de gestão dele
rascunho() { enviar a /organizer/events "name=$1" "startsAt=${2-2099-01-31T21:00}" "venue=Bar do Porto" capacity=50 price=100,00 | tail -n1 | sed -E 's#.*(/organizer/events/evt_[A-Za-z0-9_-]+).*#\1#'; }
# publicado <nome> [data]: o mesmo, já publicado
publicado() { local g; g=$(rascunho "$@"); enviar a "$g/publication" >/dev/null; echo "$g"; }
```

**Verificação:** por HTTP; a evidência é a saída do comando. Nas páginas, conta o texto visível, e nos formulários, o valor dos campos. Nenhum navegador é necessário.

**Ordem:** Gates vem primeiro, com nada no ar. Os itens são independentes.

**Dependências externas:** Docker Hub e registro do npm, na primeira subida.

## Gates

- **Gates do projeto** — `npm run gates` — sai com 0; a saída mostra arquivos de teste de `tests/feature/events/` e nenhum teste falho.
- **matriz:** M21

## Itens

### Criar

#### `C01` — evento novo nasce em rascunho
- **dado:** `N=$(nome Jazz)`
- **quando:** `enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=Bar do Porto" capacity=50 "price=1.234,50"`
- **então:**
  - 303 para `http://localhost:8081/organizer/events/evt_…?notice=created`
  - `abrir a` nesse endereço dá 200 e mostra "Evento criado em rascunho.", o nome, "Rascunho", "31/01/2099 às 21:00", "Bar do Porto", a lotação 50 e "R$ 1.234,50"
  - `abrir a /organizer/events` mostra o nome e "Rascunho"
- **matriz:** M1

#### `C02` — valores no limite são aceitos
- **dado:** o produto no ar
- **quando:** `for v in "1 0,01" "1.000 100" "1.000.000 1.000.000,00"; do enviar a /organizer/events "name=$(nome Limite)" "startsAt=$(em 3600)" venue=Sala "capacity=${v% *}" "price=${v#* }"; done`
- **então:**
  - os três dão 303 para a página de gestão de um evento novo
  - as páginas mostram, na ordem, "R$ 0,01", "R$ 100,00" e "R$ 1.000.000,00"
- **matriz:** M1

#### `C03` — campos vazios
- **dado:** o produto no ar
- **quando:** `enviar a /organizer/events "name=  " startsAt= venue= capacity= price=`
- **então:**
  - 422
  - a página mostra "Informe o nome do evento.", "Informe o local do evento.", "Informe a data e a hora de início.", "A lotação precisa ser um número inteiro, de 1 a 1.000.000." e "O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50."
- **matriz:** M2, M3

#### `C04` — data de início no passado
- **dado:** `N=$(nome Passado)`
- **quando:** `for s in -86400 -60; do enviar a /organizer/events "name=$N" "startsAt=$(em $s)" "venue=Bar do Porto" capacity=50 price=100,00; done`
- **então:**
  - os dois dão 422, com "A data de início precisa estar no futuro."
  - o formulário volta com o nome, o local, a lotação e o preço enviados
  - `abrir a /organizer/events` não mostra o nome
- **matriz:** M4

#### `C05` — lotação inválida
- **dado:** `N=$(nome Lotacao)`
- **quando:** `for v in 0 -1 10,5 1e3 abc 1.000.001; do enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 venue=Sala "capacity=$v" price=10; done`
- **então:**
  - os seis dão 422, com "A lotação precisa ser um número inteiro, de 1 a 1.000.000."
  - `abrir a /organizer/events` não mostra o nome
- **matriz:** M2

#### `C06` — preço inválido
- **dado:** `N=$(nome Preco)`
- **quando:** `for v in 0 0,00 -5 10,999 10.50 abc 1.000.000,01; do enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 venue=Sala capacity=10 "price=$v"; done`
- **então:**
  - os sete dão 422, com "O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50."
  - `abrir a /organizer/events` não mostra o nome
- **matriz:** M3

#### `C33` — lotação e preço com espaços nas pontas
- **dado:** `N=$(nome Espacos); M=$(nome SoEspacos)`
- **quando:** `enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 venue=Sala "capacity= 50 " "price= 10,00 "; enviar a /organizer/events "name=$M" startsAt=2099-01-31T21:00 venue=Sala "capacity=   " "price= "`
- **então:**
  - o primeiro dá 303 para `http://localhost:8081/organizer/events/evt_…?notice=created`, e `abrir a` nesse endereço mostra `$N`, a lotação 50 e "R$ 10,00"
  - o segundo dá 422, com "A lotação precisa ser um número inteiro, de 1 a 1.000.000." e "O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50."
  - `abrir a /organizer/events` mostra `$N` e não mostra `$M`
- **matriz:** M30

#### `C35` — nome ou local só com caracteres invisíveis
- **dado:** `N=$(nome Invisivel); M=$(nome ComInvisivel); Z=$(node -p '"\u200b\u2060"')`
- **quando:** `enviar a /organizer/events "name=$Z" startsAt=2099-01-31T21:00 venue=Sala capacity=10 price=10; enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=$Z" capacity=10 price=10; enviar a /organizer/events "name=$Z$M" startsAt=2099-01-31T21:00 venue=Sala capacity=10 price=10`
- **então:**
  - o primeiro dá 422, com "Informe o nome do evento."
  - o segundo dá 422, com "Informe o local do evento."
  - o terceiro dá 303 para `http://localhost:8081/organizer/events/evt_…?notice=created`
  - `abrir a /organizer/events` mostra `$M` e não mostra `$N`
- **matriz:** M32

#### `C28` — texto longo demais, data que não existe e campo repetido
- **dado:** `N=$(nome Forma); X=$(node -p '"x".repeat(201)')`
- **quando:** `enviar a /organizer/events "name=${X:0:101}" startsAt=2099-01-31T21:00 venue=Sala capacity=10 price=10; enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=$X" capacity=10 price=10; enviar a /organizer/events "name=$N" startsAt=2099-02-31T21:00 venue=Sala capacity=10 price=10; enviar a /organizer/events "name=$N" "name=$N" startsAt=2099-01-31T21:00 venue=Sala capacity=10 price=10`
- **então:**
  - os quatro dão 422, na ordem com "Informe o nome do evento.", "Informe o local do evento.", "Informe a data e a hora de início." e "Informe o nome do evento."
  - `abrir a /organizer/events` não mostra `$N`
- **matriz:** M2

#### `C31` — nome e local no limite, com emojis
- **dado:** `N=$(nome "$(node -p '"😀".repeat(91)')"); L=$(node -p '"😀".repeat(200)')`
- **quando:** `enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=$L" capacity=10 price=10; enviar a /organizer/events "name=😀$N" startsAt=2099-01-31T21:00 venue=Sala capacity=10 price=10; enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=😀$L" capacity=10 price=10`
- **então:**
  - o primeiro dá 303 para `http://localhost:8081/organizer/events/evt_…?notice=created`, e `abrir a` nesse endereço mostra `$N` e `$L` inteiros
  - o segundo e o terceiro dão 422, na ordem com "Informe o nome do evento." e "Informe o local do evento."
  - `abrir a /organizer/events` mostra `$N` uma vez só
- **matriz:** M29
- **nota:** `$N` tem 100 caracteres (91 emojis, o espaço e os 8 do final) e 191 unidades UTF-16; `$L`, 200 caracteres e 400 unidades

#### `C32` — o navegador não limita o nome e o local
- **dado:** `G=$(rascunho "$(nome Campo)")`
- **quando:** `for e in /organizer/events/new "$G"; do abrir a "$e" | grep -E 'id="(name|venue)"'; done; abrir visitante /signup | grep 'id="name"'`
- **então:**
  - saem cinco linhas, e nenhuma tem `maxlength`
- **matriz:** M29

#### `C07` — página de criação
- **dado:** o produto no ar
- **quando:** `abrir a /organizer/events/new`
- **então:**
  - 200, com um formulário de nome, data e hora, local, lotação e preço
  - a página carrega um script do próprio produto, e abrir o endereço dele dá 200, com JavaScript
- **matriz:** M1
- **nota:** o script é a máscara do preço. O que ela faz a cada tecla é provado nos gates, porque nenhum item usa navegador

#### `C08` — nome e local com HTML aparecem como texto
- **dado:** `N=$(nome '<b>Show</b>')`
- **quando:** `enviar a /organizer/events "name=$N" startsAt=2099-01-31T21:00 "venue=<i>Sala</i>" capacity=10 price=10`
- **então:**
  - 303
  - a página de gestão traz `&lt;b&gt;Show` e `&lt;i&gt;Sala`, e nem ela nem `abrir a /organizer/events` trazem `<b>Show` ou `<i>Sala`
- **matriz:** M19

### Editar

#### `C09` — rascunho aceita mudar tudo
- **dado:** `G=$(rascunho "$(nome Antes)"); N=$(nome Depois)`
- **quando:** `enviar a "$G" "name=$N" startsAt=2099-02-01T20:30 "venue=Casa Nova" capacity=80 price=150,00`
- **então:**
  - `303 http://localhost:8081$G?notice=saved`
  - `abrir a "$G?notice=saved"` mostra "Alterações salvas.", o nome novo, "Rascunho", "01/02/2099 às 20:30", "Casa Nova", a lotação 80 e "R$ 150,00"
- **matriz:** M6

#### `C10` — edição inválida não grava nada
- **dado:** `N=$(nome Original); G=$(rascunho "$N")`
- **quando:** `enviar a "$G" "name=Trocado" "startsAt=$(em -86400)" "venue=Casa Nova" capacity=0 price=0`
- **então:**
  - 422, com as mensagens de data no passado (C04), de lotação (C05) e de preço (C06)
  - `abrir a "$G"` mostra o nome original, "31/01/2099 às 21:00", "Bar do Porto", a lotação 50 e "R$ 100,00", e não mostra "Trocado"
- **matriz:** M7

### Publicar

#### `C11` — "Publicar" salva e pede confirmação
- **dado:** `G=$(rascunho "$(nome Publicar)")`
- **quando:** `enviar a "$G" "name=$(nome Pronto)" startsAt=2099-01-31T21:00 "venue=Bar do Porto" capacity=50 price=120,00 intent=publish`
- **então:**
  - `303 http://localhost:8081$G/publication`
  - `abrir a "$G/publication"` dá 200, mostra "R$ 120,00" e "Depois de publicado, o evento não volta a rascunho, e a data e o local não mudam mais."
  - `abrir a "$G"` ainda mostra "Rascunho", já com "R$ 120,00"
- **matriz:** M10

#### `C12` — a confirmação publica
- **dado:** `N=$(nome Confirma); G=$(rascunho "$N")`
- **quando:** `enviar a "$G/publication"`
- **então:**
  - `303 http://localhost:8081$G?notice=published`
  - `abrir a "$G?notice=published"` mostra "Evento publicado.", "Publicado" e "Para mudar a data ou o local, cancele este evento e crie outro.", e não oferece publicar nem excluir
  - `abrir a /organizer/events` mostra o nome com "Publicado"
- **matriz:** M26

#### `C13` — "Publicar" com campo inválido
- **dado:** `G=$(rascunho "$(nome Invalido)")`
- **quando:** `enviar a "$G" "name=Outro" startsAt=2099-01-31T21:00 "venue=Bar do Porto" capacity=50 price=0 intent=publish`
- **então:**
  - 422, com a mensagem de preço (C06)
  - `abrir a "$G"` mostra "Rascunho" e "R$ 100,00", e não mostra "Outro"
- **matriz:** M11

#### `C14` — rascunho cuja data já passou não se publica
- **dado:** `G=$(rascunho "$(nome Venceu)" "$(em 8)"); sleep 10`
- **quando:** `enviar a "$G/publication"`
- **então:**
  - 422, com "A data de início precisa estar no futuro."
  - `abrir a "$G"` mostra "Rascunho"
- **matriz:** M12

#### `C34` — a confirmação não abre para rascunho cuja data já passou
- **dado:** `G=$(rascunho "$(nome Vencida)" "$(em 8)"); sleep 10`
- **quando:** `abrir a "$G/publication"`
- **então:**
  - 422, com "A data de início precisa estar no futuro.", e sem "Confirmar publicação"
  - `abrir a "$G"` mostra "Rascunho"
- **matriz:** M31

#### `C15` — publicar de novo não muda nada
- **dado:** `G=$(publicado "$(nome Duplo)")`
- **quando:** `enviar a "$G/publication"`
- **então:**
  - `303 http://localhost:8081$G?notice=published`
  - `abrir a "$G"` mostra "Publicado"
  - `abrir a "$G/publication"` dá `303 http://localhost:8081$G`
- **matriz:** M13

### Editar o publicado

#### `C16` — nome, lotação e preço mudam sem vendas
- **dado:** `G=$(publicado "$(nome Antes)"); N=$(nome Depois)`
- **quando:** `enviar a "$G" "name=$N" startsAt=2099-01-31T21:00 "venue=Bar do Porto" capacity=80 price=150,00`
- **então:**
  - `303 http://localhost:8081$G?notice=saved`
  - `abrir a "$G"` mostra o nome novo, "Publicado", a lotação 80 e "R$ 150,00"
- **matriz:** M6

#### `C17` — data e local não mudam
- **dado:** `N=$(nome Travado); G=$(publicado "$N")`
- **quando:** `enviar a "$G" "name=$N" startsAt=2099-02-01T21:00 "venue=Bar do Porto" capacity=80 price=100,00; enviar a "$G" "name=$N" startsAt=2099-01-31T21:00 "venue=Casa Nova" capacity=80 price=100,00; enviar a "$G" "name=$N" "startsAt=$(em -86400)" "venue=Bar do Porto" capacity=80 price=100,00`
- **então:**
  - os três dão 422, com "Para mudar a data ou o local, cancele este evento e crie outro."
  - `abrir a "$G"` mostra "31/01/2099 às 21:00", "Bar do Porto" e a lotação 50
- **matriz:** M22

#### `C18` — publicado que já começou não se edita
- **dado:** `N=$(nome Comecou); G=$(publicado "$N" "$(em 8)"); sleep 10`
- **quando:** `enviar a "$G" "name=$N" capacity=80 price=150,00; enviar a "$G" "name=$N" "startsAt=$(em -2)" "venue=Bar do Porto" capacity=0 price=0`
- **então:**
  - os dois dão 422, com "O evento já começou e não pode mais ser editado."
  - `abrir a "$G"` mostra a lotação 50 e "R$ 100,00"
- **matriz:** M8

### Excluir

#### `C19` — rascunho excluído some
- **dado:** `N=$(nome Sobrou); G=$(rascunho "$N")`; `abrir a "$G/deletion"` dá 200, mostra o nome e pede a confirmação
- **quando:** `enviar a "$G/deletion"`
- **então:**
  - `303 http://localhost:8081/organizer/events?notice=deleted`
  - `abrir a "/organizer/events?notice=deleted"` mostra "Rascunho excluído." e não mostra o nome
  - `abrir a "$G"` dá 404, com "Página não encontrada."
- **matriz:** M23

#### `C20` — publicado não se exclui
- **dado:** `G=$(publicado "$(nome Fica)")`
- **quando:** `enviar a "$G/deletion"`
- **então:**
  - 422, com "Evento publicado não pode ser excluído."
  - `abrir a "$G"` dá 200 e mostra "Publicado"
  - `abrir a "$G/deletion"` dá `303 http://localhost:8081$G`
- **matriz:** M24

#### `C21` — excluir e publicar ao mesmo tempo
- **dado:** o produto no ar
- **quando:** `for i in $(seq 10); do G=$(rascunho "$(nome Corrida)"); enviar a "$G/deletion" >"$W/1.txt" & enviar a "$G/publication" >"$W/2.txt" & wait; echo "$(tail -qn1 "$W/1.txt" "$W/2.txt" | cut -c1-3 | xargs) $(abrir a "$G" | tail -n1 | xargs)"; done`
- **então:**
  - cada linha é `303 404 404` (excluiu primeiro) ou `422 303 200` (publicou primeiro)
- **matriz:** M25

### Acesso

#### `C22` — a lista mostra só os próprios eventos
- **dado:** `N=$(nome Alheio); G=$(publicado "$N")`, do organizador A
- **quando:** `abrir b /organizer/events`
- **então:**
  - 200, sem o nome
  - mostra "Você ainda não criou nenhum evento."
- **matriz:** M14

#### `C23` — outro organizador não vê nem opera
- **dado:** `N=$(nome Alheio); G=$(rascunho "$N")`, do organizador A
- **quando:** `abrir b "$G"; abrir b "$G/publication"; abrir b "$G/deletion"; enviar b "$G" name=Invadido startsAt=2099-01-31T21:00 venue=Sala capacity=1 price=1; enviar b "$G" name=; enviar b "$G/publication"; enviar b "$G/deletion"`
- **então:**
  - os sete dão 404, com "Página não encontrada."
  - nenhum mostra o nome, o local nem o preço do evento
  - `abrir a "$G"` continua com o nome, "Rascunho", a lotação 50 e "R$ 100,00"
- **matriz:** M15

#### `C24` — evento que não existe
- **dado:** `L=$(node -p '"x".repeat(150)')`
- **quando:** `for i in evt_naoexiste0000000 %00 "$L"; do abrir a "/organizer/events/$i"; enviar a "/organizer/events/$i" name=x; enviar a "/organizer/events/$i/publication"; enviar a "/organizer/events/$i/deletion"; done`
- **então:**
  - os doze dão 404, com "Página não encontrada."
- **matriz:** M16

#### `C25` — participante
- **dado:** `N=$(nome Alheio); G=$(publicado "$N")`, do organizador A; `L=$(node -p '"x".repeat(150)')`
- **quando:** `for e in /organizer/events /organizer/events/new "$G" "$G/publication" "$G/deletion" "/organizer/events/$L"; do abrir p "$e"; done; enviar p "$G" name=Invadido`
- **então:**
  - os sete dão 403, com "Esta área é só para organizadores."
  - nenhum mostra o nome do evento
- **matriz:** M17

#### `C26` — visitante
- **dado:** `N=$(nome Alheio); G=$(rascunho "$N")`, do organizador A
- **quando:** `abrir visitante /organizer/events; abrir visitante /organizer/events/new; abrir visitante "$G"; enviar visitante "$G" name=Invadido; enviar visitante "$G/publication"; enviar visitante "$G/deletion"`
- **então:**
  - os três primeiros dão 303 para `/login?next=` com o endereço pedido; os três últimos, 303 para `/login`
  - nenhum mostra o nome do evento
  - `abrir a "$G"` continua com o nome e "Rascunho"
  - `entrar a2 "$EMAIL_A" "$SENHA_A" "$G"` dá `303 http://localhost:8081$G`
- **matriz:** M18

#### `C29` — formulário enviado de outra origem
- **dado:** `N=$(nome Origem); G=$(rascunho "$N"); : > "$W/o.cookies"`
- **quando:** `for o in http://evil.example http://localhost:3000 null; do curl -s -w "$FIM" -X POST -b "$W/a.cookies" -H "Origin: $o" "$WEB$G/publication"; curl -s -w "$FIM" -c "$W/o.cookies" -H "Origin: $o" --data-urlencode "email=$EMAIL_A" --data-urlencode "password=$SENHA_A" "$WEB/login"; done; curl -s -w "$FIM" -X POST -b "$W/a.cookies" -H "Origin: $WEB" "$WEB$G/publication"`
- **então:**
  - os seis primeiros dão 403, com "Envio recusado: o formulário não veio de uma página da Catraca."
  - o último dá `303 http://localhost:8081$G?notice=published`
  - `abrir o /organizer/events` dá 303 para `/login?next=` com o endereço pedido
  - `abrir a "$G"` mostra o nome e "Publicado"
- **matriz:** M27

#### `C30` — formulário de outra origem, sem `Origin`
- **dado:** `N=$(nome SemOrigem); G=$(rascunho "$N"); : > "$W/o.cookies"`
- **quando:** `for h in "Referer: http://evil.example/x" "Referer: http://localhost:3000$G" "Sec-Fetch-Site: cross-site" "Sec-Fetch-Site: same-site"; do curl -s -w "$FIM" -X POST -b "$W/a.cookies" -H "$h" "$WEB$G/publication"; curl -s -w "$FIM" -c "$W/o.cookies" -H "$h" --data-urlencode "email=$EMAIL_A" --data-urlencode "password=$SENHA_A" "$WEB/login"; done; curl -s -w "$FIM" -X POST -b "$W/a.cookies" -H "Referer: $WEB$G" -H "Sec-Fetch-Site: same-origin" "$WEB$G/publication"`
- **então:**
  - os oito primeiros dão 403, com "Envio recusado: o formulário não veio de uma página da Catraca."
  - o último dá `303 http://localhost:8081$G?notice=published`
  - `abrir o /organizer/events` dá 303 para `/login?next=` com o endereço pedido
  - `abrir a "$G"` mostra o nome e "Publicado"
- **matriz:** M28

### Ambiente

#### `C27` — o evento sobrevive a derrubar e subir
- **dado:** `N=$(nome Dura); G=$(publicado "$N")`, e `npm run down` já rodou
- **quando:** `npm run up`
- **então:**
  - sai com 0
  - `abrir a "$G"` dá 200 e mostra o nome, "Publicado", "31/01/2099 às 21:00" e "R$ 100,00"
  - `abrir a /organizer/events` mostra o nome
- **matriz:** M20

## Mapeamento

| Critério | Itens |
|---|---|
| CA-11 | C01, C02, C03, C07, C08, C33 |
| CA-12 | C03, C04, C05, C06, C10, C28, C33, C35 |
| CA-13 | C11, C12, C13, C14, C15, C34 |
| CA-14 | C16 |
| CA-15 (endereço próprio, edição e publicação; o check-in é de CA-28, o cancelamento, de CA-29, e o painel, de CA-31) | C01, C09, C11, C12 |
| CA-16 | C22, C23, C24 |
| CA-37 | C16, C17, C18 |
| CA-38 | C19, C20, C21 |
| CX-01 | Gates, C27 |
| CX-02 | C25, C26 |
| Arquitetura A6, origem do envio (spec A27) | C29, C30 |
| Limite contado pelo servidor (spec A1, A28) | C31, C32 |
