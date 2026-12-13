# PRD — Catraca (MVP)

**Status:** aprovado
> **Pronto quando:** todo passo de toda jornada tem uma feature dona; toda feature declara o que provê e o que consome, e cada item consumido aparece com o mesmo nome no provê de quem o fornece; o grafo não tem ciclo e o diagrama bate com a tabela; a wave paralela não tem duas features de fundação; toda dependência do grafo tem pelo menos um critério cross-feature, com a feature cujo contrato o cobre; toda regra de R01 a R13 é citada em pelo menos um critério; as exigências E02, E03, E05 e E09 do briefing estão atendidas; nenhuma pergunta bloqueante em aberto. Depois dele vem a arquitetura.

<!-- Regras R01–R13, contrato da API de parceiros, gateway simulado e fluxo do avaliador ficam em docs/rascunho.txt e são citados, não copiados. -->

## Em aberto

## Assumido

- A1: Toda feature consome de F01 o "ambiente no ar com seed e gates", e a dependência aparece no grafo. Um único critério (CX-01) cobre as sete arestas que saem de F01, com um item no contrato de cada consumidor, em vez de sete linhas com o mesmo texto.
- A2: O e-mail identifica a conta, então não pode se repetir no cadastro (RN-01). A posse do e-mail não é verificada (fora de escopo).
- A3: Evento publicado não volta a rascunho; o que muda depois de publicar é edição (A4).
- A4: Enquanto o evento não está cancelado e não começou, os campos podem ser editados, respeitando R01, R03 e RN-04.
- A5: Comprar na vitrine exige participante logado; o visitante que tenta comprar é levado a entrar ou criar conta.
- A6: O README nasce na F01 (CA-06) e evolui com as features: cada uma atualiza o que muda nele, como as credenciais (F02 e F04) e o mapa dos artefatos. Os links dos PRs da wave paralela entram com a F07, a primeira feature depois dela, e o contrato da F07 confere (CA-36). A conferência completa das seções de E09 fica na verificação final (E11).
- A7: "Meus ingressos" mostra os ingressos em qualquer status.
- A8: Senha forte, com tamanho mínimo, letra maiúscula, minúscula, número e caractere especial; a regra aparece na tela de cadastro e na recusa, e as senhas da seed a seguem.
- A9: Sem eventos à venda, a listagem da API devolve uma lista vazia.
- A10: Corpo que não é JSON válido conta como pedido inválido (422).
- A11: O evento que já começou não aparece na listagem da API (RN-03); se o parceiro tentar comprar mesmo assim, com um id que guardou antes, a resposta é 404 com event_not_available.
- A12: Ao criar a conta, o participante já fica logado (o passo 5 do fluxo do avaliador cria a conta e compra em seguida).
- A13: No login, e-mail inexistente e senha errada recebem a mesma mensagem, para não revelar quais e-mails têm conta.
- A14: Compra na vitrine de evento que foi cancelado ou começou depois de a página abrir é recusada com um aviso de que o evento não está mais à venda.
- A15: Na vitrine, ao clicar em comprar, o botão mostra que está processando e fica desabilitado; em seguida, a pessoa vai para uma página que confirma a compra registrada, com o ingresso pendente e o código, avisando que o pagamento está em análise (não que foi aprovado).
- A16: "Meus ingressos" lista do mais recente para o mais antigo e não mostra se o ingresso passou pelo check-in.
- A17 (J1): A vitrine lista do evento mais próximo para o mais distante, e cada evento tem uma página própria com os detalhes e a compra.
- A18 (J1): Depois de entrar ou criar conta, o visitante volta ao evento que ia comprar.
- A19 (J1, J3): Sem login, endereço da área de organizador ou de "Meus ingressos" pede para entrar. Endereço de gestão de evento de outro organizador responde como "não encontrado", sem revelar que o evento existe.
- A20 (J3): Preço aceita centavos; não há limite de negócio para lotação e preço (limites técnicos ficam na spec).
- A21 (J3): Publicar exige data de início no futuro.
- A22 (J3): Cancelar pede confirmação, por ser irreversível; cancelar de novo não muda nada.
- A23 (J3): Check-in é aceito a qualquer momento, inclusive antes do dia do evento, e não se desfaz.
- A24 (J3): O mesmo código informado em duas portas ao mesmo tempo dá "Entrada liberada" uma vez só.
- A25 (J3): Operações simultâneas não furam as regras: compra ao mesmo tempo que o cancelamento nunca termina confirmada; redução de lotação ao mesmo tempo que uma compra nunca deixa ocupadas acima da lotação.
- A26 (J5): Resposta repetida do gateway para a mesma compra vale uma vez só.
- A27 (J6): A subida só termina quando o produto responde e não quebra se rodar de novo sem derrubar; derrubar sem nada no ar não dá erro; Docker parado ou porta ocupada geram mensagem que diz o que fazer.
- A28 (J5, J6): Pendente que sobreviveu a uma derrubada precisa receber uma resposta do gateway depois da subida; a demora da tabela não precisa ser preservada nem recomeçar exata.
- A29: O produto usa um fuso só, o horário de Brasília: a hora digitada, a hora mostrada e as comparações de "no futuro" e "já começou" (R01, RN-03, RN-05, A21) seguem esse fuso. O exemplo do contrato da API também usa -03:00.

## Problema e objetivo

O problema, o porquê e o resultado esperado estão no briefing. Este PRD corta o produto em features cujas ligações viram critérios verificáveis: cada falha da primeira tentativa (evento cancelado deixando entrar, estorno somado como receita, lotação estourada) corresponde aqui a um critério cross-feature (CX-12, CX-16, CX-18, CA-22).

## Atores e sistemas externos

| Quem / o quê | Papel |
|---|---|
| Visitante | Sem login, vê a vitrine |
| Participante | Cria conta, entra, sai, compra na vitrine e vê os próprios ingressos |
| Organizador | Conta da seed; cria, publica, edita, cancela e opera só os próprios eventos |
| Parceiro | Sistema externo que lista eventos, compra e consulta ingressos pela API, com chave |
| Gateway de pagamento simulado | Aprova ou recusa cada compra conforme o final do cartão, com demora (rascunho, "Gateway de pagamento simulado") |
| Avaliador ou agente | Sobe, testa e derruba o ambiente a partir de um clone limpo |

## Jornadas

### J1 — Visitante: ver a vitrine
1. Abre a vitrine sem entrar e vê os eventos à venda (publicados, não cancelados e que ainda não começaram), com nome, data e hora, local e preço, do mais próximo para o mais distante (R02, RN-03, A17).
   1a. Nenhum evento à venda: aviso de vitrine vazia.
   1b. Evento sem vaga: "Ingressos esgotados" no lugar da compra (R07).
   1c. Evento cancelado ou que começou depois de a página abrir: some ao recarregar; não há atualização automática (fora de escopo).
2. Abre a página do evento, com os detalhes e a compra (A17).
   2a. Endereço de evento inexistente, em rascunho, cancelado ou que já começou: aviso de que o evento não está à venda.
3. Escolhe comprar, é levado a entrar ou criar conta e, depois disso, volta ao evento (A5, A18).
4. Abre um endereço da área de organizador ou de "Meus ingressos": pede para entrar, sem exibir nada da área (R13, A19).

Cruza com: J3 (publicar e cancelar mudam a vitrine), J4 (vendas da API esgotam o evento), J2.

### J2 — Participante: criar conta e comprar
1. Cria a conta com nome, e-mail e senha forte (A8) e já fica logado (A12).
   1a. E-mail já usado por qualquer conta, inclusive de organizador: recusado (RN-01).
   1b. Senha fora do padrão: recusada, com a regra na tela (A8).
   1c. Campo vazio ou e-mail mal formado: recusado.
2. Se já tem conta, entra com e-mail e senha.
   2a. E-mail ou senha errados: recusado, com a mesma mensagem nos dois casos (A13).
3. Na vitrine, escolhe um evento à venda (R02, RN-03).
   3a. Evento sem vaga: "Ingressos esgotados" no lugar da compra (R07).
4. Compra um ingresso informando só o número do cartão, como na API (R06).
   4f. Organizador logado vê a vitrine, mas não compra (só participante compra).
   4a. Cartão sem 16 dígitos seguidos: a tela não deixa enviar, e o servidor rejeita antes de criar o ingresso.
   4b. A vaga acabou entre abrir a página e enviar: "Ingressos esgotados" como resposta (R07).
   4c. O evento foi cancelado ou começou entre abrir a página e enviar: compra recusada, com aviso de que não está mais à venda (R11, RN-03, A14).
   4d. A sessão expirou: pede para entrar de novo, sem criar ingresso.
   4e. Clique repetido: o botão mostra que está processando e fica desabilitado depois do primeiro envio (A15).
5. Vai na hora para a página de compra registrada, com o ingresso pendente, o código e o aviso de pagamento em análise, sem esperar o gateway (R06, R09, A15).

Cruza com: J4 (as mesmas vagas), J5 (resposta do pagamento), J7 (acompanhar o ingresso).

### J3 — Organizador: criar e operar os próprios eventos
1. Entra com a conta da seed.
   1a. E-mail ou senha errados: a mesma mensagem genérica (A13).
2. Vê a lista só dos próprios eventos, com o status de cada um, e abre a página de gestão de qualquer um deles (R04, R13).
   2a. Nenhum evento: lista vazia.
   2b. Eventos que já começaram e eventos cancelados continuam na lista (RN-03 só tira de venda).
3. Cria um evento com nome, data e hora de início, local, lotação e preço (R01), que nasce em rascunho (R02).
   3a. Data no passado (inclusive hoje, mais cedo), lotação que não seja inteira ou seja menor que 1, preço que não seja maior que zero, nome ou local vazios: rejeitado, dizendo qual campo (R01).
   3b. Preço com centavos (R$ 10,50) é aceito; não há limite de negócio para lotação e preço (A20).
4. Edita o evento (R01, R03, A4).
   4a. Lotação abaixo das vagas ocupadas: rejeitado; igual às ocupadas, aceito (R03, R05).
   4b. Lotação reduzida ao mesmo tempo que uma compra: as vagas ocupadas nunca passam da lotação (R03, R07, A25).
   4c. Preço novo vale só para as compras seguintes; um pendente comprado antes da mudança, se confirmado depois, conta com o preço antigo (R03, R12).
   4d. A nova data precisa estar no futuro (R01).
   4e. Evento que já começou não aceita edição; na gestão, ficam o check-in, o painel e o cancelamento (RN-05).
   4f. Com vagas ocupadas, data e local não mudam; para mudar, o organizador cancela o evento, o que estorna todo mundo, e cria outro (RN-04).
5. Publica: o evento passa a aparecer na vitrine e na API (R02).
   5a. Rascunho com data de início já passada: a publicação é recusada (A21).
6. Na página de gestão (R04), faz o check-in, isto é, a validação do ingresso na entrada do evento: informa o código e vê a mensagem da primeira situação verdadeira de R10.
   6a. Código com letras minúsculas ou espaços nas pontas vale como o código exato.
   6b. O mesmo código em duas portas ao mesmo tempo: só uma recebe "Entrada liberada"; a outra, "Ingresso já utilizado" (R10, A24).
   6c. Check-in antes do dia do evento é aceito; check-in feito não se desfaz (A23).
7. Acompanha o painel do evento, que muda ao recarregar a página (R12).
   7a. Evento sem vendas: tudo zero e vagas disponíveis igual à lotação (R05).
8. Cancela o evento (R11, RN-02), depois de confirmar que é irreversível (A22). Publicado: sai da vitrine e da API, não vende, não pode ser editado nem republicado; em até 10 s, confirmados viram estornados e pendentes viram cancelados. Rascunho: também pode ser cancelado, e não pode mais ser editado nem publicado.
   8a. Resposta do gateway que chega depois do cancelamento não muda nada (R11).
   8b. Compra ao mesmo tempo que o cancelamento: a compra é recusada ou o ingresso termina cancelado; nunca confirmado num evento cancelado (R11, A25).
   8c. Ingresso que já passou pelo check-in vira estornado e deixa de contar em Check-ins (R11, R12).
   8d. Cancelar de novo não muda nada (A22).
   8e. Evento que já começou também pode ser cancelado: é o jeito de estornar todo mundo quando algo dá errado depois do horário de início (R11).
9. Abre o endereço de gestão de um evento de outro organizador: não vê nenhum dado (nome, números ou ingressos) e não consegue operar, nem enviando a ação direto; a resposta é a de "não encontrado" (R13, A19).
10. Sai.

Cruza com: J1, J2 e J4 (vendas dos dois canais entram no painel, no check-in e no cancelamento), J5, J7.

### J4 — Parceiro: vender pela API
O parceiro é o sistema de outra empresa (ex.: um site de ingressos) que revende os eventos da Catraca aos clientes dele. Usa uma única chave, a do README, e fala com a Catraca só pelas três rotas do contrato fixo (rascunho, "API de parceiros"). Ninguém avisa o parceiro quando o pagamento é respondido: ele consulta o ingresso até ver o status final.
1. Lista os eventos à venda (publicados, não cancelados e que ainda não começaram), com o preço atual e as vagas disponíveis (R02, R05, RN-03).
   1a. Sem chave ou com chave inválida: 401 com unauthorized, nesta e nas outras duas rotas.
   1b. Nenhum evento à venda: lista vazia (A9).
   1c. Evento esgotado continua na lista, com 0 vagas (rascunho, passo 6); ingressos pendentes contam como vagas ocupadas (R05).
2. Compra um ingresso para um cliente, informando o e-mail dele e o cartão (R06). Recebe na hora o ingresso pendente, com id e código, sem esperar o gateway; vale o preço do momento da compra (R03, R09).
   2a. Erros, nesta ordem (rascunho, "API de parceiros"): pedido inválido (campo faltando, e-mail mal formado, cartão sem 16 dígitos, corpo que não é JSON, A10), com 422 e sem criar ingresso; evento inexistente, em rascunho, cancelado ou que já começou, inclusive se isso aconteceu entre a listagem e a compra, com 404 event_not_available (RN-03, A11); sem vaga, com 409 sold_out (R07).
   2b. Compras simultâneas pela API e pela vitrine disputam as mesmas vagas e nunca passam da lotação (R07).
   2c. Sem vaga agora, mas um pendente é recusado depois: a vaga volta, e uma nova tentativa pode dar certo (R08; rascunho, passo 8).
3. Entrega o código ao cliente, que o apresenta no check-in do evento (R09, R10).
4. Consulta o ingresso até ver o status final, confirmado ou recusado (R08); mais tarde, a consulta também mostra cancelado ou estornado, se o evento for cancelado (R11), e se o ingresso já passou pelo check-in.
   4a. Ingresso inexistente: 404 com ticket_not_found.
   4b. A consulta vale para ingresso de qualquer canal, inclusive os vendidos na vitrine (rascunho, "API de parceiros").
5. A compra não aparece em "Meus ingressos", mesmo com o e-mail de uma conta (rascunho, "API de parceiros"); nem o parceiro nem o cliente cancelam o ingresso (fora de escopo).

Cruza com: J2 (as mesmas vagas), J3 (painel, check-in e cancelamento contam a compra), J5.

### J5 — Gateway simulado: responder o pagamento
1. Recebe cada compra pendente, da vitrine ou da API, e responde conforme o final do cartão, com a demora da tabela do rascunho ("Gateway de pagamento simulado").
   1a. Final fora da tabela: recusado, em 2 a 5 s.
2. Aprovou: o ingresso fica confirmado. Recusou: fica recusado e a vaga é liberada (R08).
   2a. A resposta chega depois do cancelamento do evento: nada muda (R11).
   2b. A mesma resposta chega duas vezes: vale uma vez só (A26).
   2c. O produto é derrubado com compras ainda pendentes: depois de subir, elas recebem a resposta do gateway (RNF-02).

Cruza com: J2, J4, J3.8, J7.

### J6 — Avaliador ou agente: preparar e verificar o ambiente
1. Clona o repositório e lê o README e o AGENTS.md; a máquina tem só Docker, Git e Node.js LTS (RNF-01).
   1a. Docker parado ou porta do produto ocupada por outro programa: a subida falha com uma mensagem que diz o que fazer (A27).
2. Sobe tudo com um comando; o comando só termina quando o produto responde, com a seed carregada (A27).
   2a. Primeira subida, sem nada baixado: demora mais, mas não exige outro passo.
   2b. Subir de novo sem ter derrubado não quebra (A27).
3. Roda os gates: passam, com testes automatizados.
   3a. Falha: a saída diz qual teste falhou.
   3b. Os gates não dependem do produto no ar: sobem o que precisam, num ambiente separado, sem tocar nos dados do produto, e derrubam ao terminar.
4. Derruba: nenhuma porta do produto responde e nenhum container do projeto fica rodando, inclusive os que os gates usaram.
   4a. Derrubar sem nada no ar não dá erro (A27).
5. Sobe de novo: sem erro, sem duplicar a seed, e as contas da seed continuam funcionando.
   5a. Eventos, contas e ingressos criados antes de derrubar continuam lá (RNF-02).

Cruza com: todas (cada feature sobe e é testada por aqui).

### J7 — Participante: acompanhar os ingressos
1. Entra e abre "Meus ingressos".
   1a. Sem login (visitante ou sessão expirada): pede para entrar.
2. Vê cada ingresso seu, em qualquer status, com evento, status e código (R09, A7, A16).
   2a. Nenhum ingresso: aviso de lista vazia.
   2b. Pendente: recarregando a página, vê confirmado ou recusado (R08); não há atualização automática (fora de escopo).
   2c. Recusado: pode comprar de novo, se houver vaga.
   2d. Evento cancelado: o ingresso aparece estornado ou cancelado (R11).
   2e. Compras feitas pela API com o mesmo e-mail não aparecem (rascunho, "API de parceiros").
3. Sai.
   3a. Logado ou não, não acessa a área de organizador (R13).

Cruza com: J2, J5 (resposta do pagamento), J3.8 (cancelamento muda o status).

## Ciclo de vida

### Evento

| De | Para | Quando | Feature |
|---|---|---|---|
| — | rascunho | Organizador cria | F03 |
| rascunho | publicado | Organizador publica | F03 |
| publicado | cancelado | Organizador cancela (irreversível) | F07 |
| rascunho | cancelado | Organizador cancela (irreversível, RN-02) | F07 |

Rascunho e publicado aceitam edição (F03); cancelado não (F07). Publicado cuja data de início já passou continua publicado, mas sai de venda e não aceita edição (RN-03, RN-05).

### Ingresso

| De | Para | Quando | Feature |
|---|---|---|---|
| — | pendente | Compra pela API ou pela vitrine | F04, F05 |
| pendente | confirmado | Gateway aprova | F04 |
| pendente | recusado | Gateway recusa | F04 |
| pendente | cancelado | Evento cancelado | F07 |
| confirmado | estornado | Evento cancelado | F07 |

Check-in não é status: é uma marca à parte, que passa de "não" a "sim" no check-in de um ingresso confirmado (F06). Pendente tem dois donos de saída (F04 e F07): a resposta do gateway que chega depois do cancelamento não muda nada (CX-12).

## Features

| ID | Nome | O que entrega | Jornadas | Provê | Consome (de quem) | Wave |
|---|---|---|---|---|---|---|
| F01 | Ambiente e harness | Subir, derrubar e gates; seed; AGENTS.md e README | J6 | ambiente no ar com seed e gates | — | 1 |
| F02 | Contas e acesso | Conta de participante, entrar e sair, contas da seed, área de organizador fechada aos demais | J1.3–4, J2.1–2, J2.4d, J7.1, J7.3, J3.1, J3.10 | organizador logado; participante logado | ambiente no ar com seed e gates (F01) | 2 |
| F03 | Eventos do organizador | Criar, editar e publicar; lista dos próprios eventos; página de gestão de cada um | J3.2–5, J3.9 | evento publicado; edição de evento; página de gestão do evento | ambiente no ar com seed e gates (F01); organizador logado (F02) | 3 |
| F04 | Venda pela API de parceiros | As três rotas do contrato fixo, vagas, R07 sob concorrência e gateway simulado | J4, J5, J3.4a | compra de ingresso com vaga garantida; ingresso com código e status; resposta do gateway; vagas disponíveis; valor pago na compra | ambiente no ar com seed e gates (F01); evento publicado, edição de evento (F03) | 4 |
| F05 | Vitrine e Meus ingressos | Vitrine pública, compra pelo participante e "Meus ingressos" | J1.1–2, J2.3–5, J7.2 | vitrine de eventos à venda; Meus ingressos; compra pela vitrine | ambiente no ar com seed e gates (F01); participante logado (F02); evento publicado (F03); compra de ingresso com vaga garantida, ingresso com código e status, vagas disponíveis (F04) | 5 |
| F06 | Check-in | Check-in por código na página de gestão | J3.6, J4.3 | check-in de ingresso | ambiente no ar com seed e gates (F01); página de gestão do evento (F03); ingresso com código e status (F04) | 5 |
| F07 | Cancelamento de evento | Cancelar o evento e estornar ou cancelar os ingressos | J3.8, J7.2d, J5.2a | evento cancelado com ingressos estornados e cancelados | ambiente no ar com seed e gates (F01); evento publicado, edição de evento, página de gestão do evento (F03); ingresso com código e status, resposta do gateway (F04); vitrine de eventos à venda, Meus ingressos (F05); check-in de ingresso (F06) | 6 |
| F08 | Painel do evento | Os seis números de R12 na página de gestão | J3.7 | — | ambiente no ar com seed e gates (F01); página de gestão do evento (F03); ingresso com código e status, vagas disponíveis, valor pago na compra (F04); compra pela vitrine (F05); check-in de ingresso (F06); evento cancelado com ingressos estornados e cancelados (F07) | 7 |

## Grafo de dependências

```mermaid
graph LR
  F01 --> F02
  F01 --> F03
  F01 --> F04
  F01 --> F05
  F01 --> F06
  F01 --> F07
  F01 --> F08
  F02 --> F03
  F02 --> F05
  F03 --> F04
  F03 --> F05
  F03 --> F06
  F03 --> F07
  F03 --> F08
  F04 --> F05
  F04 --> F06
  F04 --> F07
  F04 --> F08
  F05 --> F07
  F05 --> F08
  F06 --> F07
  F06 --> F08
  F07 --> F08
```

## Waves

| Wave | Features | Em paralelo? |
|---|---|---|
| 1 | F01 | — |
| 2 | F02 | — |
| 3 | F03 | — |
| 4 | F04 | — |
| 5 | F05, F06 | Sim: a wave paralela exigida (E06). Vitrine e "Meus ingressos" de um lado, página de gestão do outro |
| 6 | F07 | — |
| 7 | F08 | — |

**Fundação:**
- F01: ambiente, comandos de subir, derrubar e gates, seed, AGENTS.md e README.
- F02: contas e login. F06, F07 e F08 não usam o login direto: chegam pela "página de gestão do evento", que a F03 só abre para o dono (CX-02).

## Critérios de aceite por feature

| ID | Feature | Critério | Regras |
|---|---|---|---|
| CA-01 | F01 | Em um clone limpo, o comando de subida deixa o produto acessível, com a seed carregada, sem nenhum outro passo | — |
| CA-02 | F01 | O comando de derrubar encerra tudo o que a subida iniciou: nenhuma porta do produto responde e nenhum container do projeto continua rodando | — |
| CA-03 | F01 | Depois de derrubar, subir de novo funciona sem erro, inclusive a seed, e os dados criados antes continuam lá | RNF-02 |
| CA-04 | F01 | O comando de gates roda testes automatizados e passa | — |
| CA-05 | F01 | O AGENTS.md da raiz tem os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o CLAUDE.md aponta para ele | — |
| CA-06 | F01 | O README tem Como rodar (pré-requisitos e os três comandos), Endereços, Mapa dos artefatos e Decisões: a stack e por quê, como R07 é garantida sob concorrência, como a resposta assíncrona do gateway funciona e como a avaliação é isolada do implementador | — |
| CA-07 | F02 | A seed cria o organizador A, o organizador B e um participante; rodar de novo não dá erro nem duplica contas; as credenciais estão no README | — |
| CA-08 | F02 | O visitante cria uma conta de participante com nome, e-mail e senha, entra e sai; e-mail já cadastrado e senha fora do padrão (A8) são recusados, e senha errada não entra | RN-01 |
| CA-09 | F02 | Os organizadores da seed entram e saem | — |
| CA-10 | F02 | Participante logado e visitante não acessam a área de organizador | R13 |
| CA-11 | F03 | O organizador cria um evento com nome, data e hora, local, lotação e preço; ele nasce em rascunho na lista do organizador | R01, R02 |
| CA-12 | F03 | Data de início no passado, lotação menor que 1 ou preço que não seja maior que zero é rejeitado, ao criar e ao editar | R01 |
| CA-13 | F03 | O organizador publica um rascunho e o evento passa a publicado | R02 |
| CA-14 | F03 | Num evento sem vendas, aumentar a lotação e mudar o preço é aceito | R03 |
| CA-15 | F03 | Cada evento tem uma página de gestão com endereço próprio | R04 |
| CA-16 | F03 | A lista mostra só os eventos do organizador logado; o endereço de gestão de um evento de outro organizador não exibe nenhum dado (nome, números ou ingressos) nem permite operar | R13 |
| CA-34 | F03 | Evento cuja data de início já passou não aceita edição | RN-05 |
| CA-17 | F04 | As três rotas seguem o contrato fixo: campos, status HTTP e códigos de erro (rascunho, "API de parceiros") | — |
| CA-18 | F04 | Sem chave ou com chave inválida, as três rotas respondem 401 com unauthorized; a chave de parceiro está no README | — |
| CA-19 | F04 | Uma compra válida responde 202 com pending, ticketId e um código único, sem esperar o gateway, e o availableSeats do evento cai na hora | R05, R06, R09 |
| CA-20 | F04 | Os erros da compra vêm na ordem do contrato: 422 invalid_request (campo faltando, e-mail mal formado, cartão sem 16 dígitos, sem criar ingresso), 404 event_not_available, 409 sold_out | R07 |
| CA-21 | F04 | No modo padrão, sem nenhuma chave de pagamento, o gateway segue a tabela do rascunho: final 0001 fica confirmed em até 5 s; 0002 e outros finais ficam declined; 0003 e 0004 respondem entre 30 e 40 s; a recusa devolve a vaga | R08 |
| CA-22 | F04 | Em eventos novos com lotação 5, 30 compras simultâneas resultam em exatamente 5 respostas 202 e 25 respostas 409, em várias rodadas seguidas | R07 |
| CA-23 | F04 | A consulta de um ingresso devolve status e checkedIn; ingresso inexistente responde 404 com ticket_not_found | R09 |
| CA-35 | F04 | Uma compra pendente no momento de derrubar recebe a resposta do gateway depois de subir de novo | R08, RNF-02 |
| CA-32 | F04 | Evento cuja data de início já passou sai da listagem da API, e a compra dele responde 404 com event_not_available | RN-03 |
| CA-24 | F05 | Sem login, a vitrine mostra os eventos à venda, e tentar comprar leva a entrar ou criar conta | R02 |
| CA-25 | F05 | O participante compra informando o cartão; cartão sem 16 dígitos é rejeitado antes de criar o ingresso | R06 |
| CA-26 | F05 | Evento sem vaga mostra "Ingressos esgotados", no lugar da compra ou como resposta à tentativa | R07 |
| CA-27 | F05 | "Meus ingressos" mostra evento, status (rótulo) e código de cada ingresso do participante | R09 |
| CA-33 | F05 | Evento cuja data de início já passou sai da vitrine e não pode ser comprado por ela | RN-03 |
| CA-28 | F06 | Na página de gestão, o código informado mostra a mensagem exata da primeira situação verdadeira de R10: código inexistente dá "Ingresso inválido para este evento"; pendente ou recusado dá "Ingresso não confirmado"; confirmado dá "Entrada liberada" e, na segunda vez, "Ingresso já utilizado", também quando as duas chegam ao mesmo tempo | R10 |
| CA-29 | F07 | O organizador cancela um evento publicado ou em rascunho, e o cancelamento é irreversível: o evento não pode ser editado nem publicado de novo | R11, RN-02 |
| CA-30 | F07 | Em até 10 s do cancelamento, os ingressos confirmados ficam estornados e os pendentes ficam cancelados | R11 |
| CA-36 | F07 | O README lista os links dos PRs da wave paralela (F05 e F06) no mapa dos artefatos | — |
| CA-31 | F08 | A página de gestão mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados, com as definições de R12 | R05, R12 |

## Critérios cross-feature

| ID | Dependência | Critério | Regras | Contrato |
|---|---|---|---|---|
| CX-01 | F01 → F02, F03, F04, F05, F06, F07, F08 | O que a feature entrega funciona no ambiente subido pelo comando único a partir de um clone limpo, e os testes automatizados dela rodam no comando de gates | — | Cada consumidor |
| CX-02 | F02 → F03 | Só organizador logado usa a área de organizador; participante logado e visitante não veem nenhum dado ao abrir a lista ou o endereço de gestão de um evento | R13 | F03 |
| CX-03 | F02 → F05 | Comprar na vitrine exige participante logado, e "Meus ingressos" mostra só os ingressos dele | R06, R09 | F05 |
| CX-04 | F03 → F04 | Rascunho não aparece na listagem da API e a compra dele responde 404 com event_not_available; publicado aparece com availableSeats igual à lotação e priceCents igual ao preço | R02, R05 | F04 |
| CX-05 | F03 → F04 | Com ingressos ocupando vagas, reduzir a lotação abaixo delas é rejeitado, inclusive ao mesmo tempo que uma compra; aumentar é aceito e a listagem da API mostra as vagas novas; data e local não mudam enquanto houver vagas ocupadas | R03, R05, RN-04 | F04 |
| CX-06 | F03 → F05 | Rascunho não aparece na vitrine; publicado aparece | R02 | F05 |
| CX-07 | F03 → F06 | O check-in acontece na página de gestão do próprio evento; código de um ingresso de outro evento, inclusive de outro organizador, dá "Ingresso inválido para este evento"; outro organizador, participante e visitante não fazem check-in no evento, nem chamando a ação direto | R10, R13 | F06 |
| CX-08 | F03 → F07 | Só o dono cancela: outro organizador, participante e visitante não cancelam o evento, nem chamando a ação direto; depois do cancelamento, a página de gestão não permite editar nem republicar o evento | R11, R13 | F07 |
| CX-09 | F03 → F08 | O painel aparece na página de gestão só para o dono: outro organizador, participante e visitante não veem nenhum número pelo endereço direto | R12, R13 | F08 |
| CX-10 | F04 → F05 | Compra na vitrine com final 0001 nasce pendente, ocupa vaga também para a API e fica confirmada em até 5 s; com final 0002 fica recusada e a vaga volta; quando a API esgota o evento, a vitrine mostra "Ingressos esgotados" | R05, R06, R07, R08 | F05 |
| CX-11 | F04 → F06 | Ingresso vendido pela API passa no check-in: confirmado dá "Entrada liberada", e a consulta da API passa a mostrar checkedIn true; pendente dá "Ingresso não confirmado" | R09, R10 | F06 |
| CX-12 | F04 → F07 | Após o cancelamento, o evento sai da listagem da API, a compra responde 404 com event_not_available e, em até 10 s, a consulta mostra refunded e cancelled; a resposta do gateway que chega depois (final 0003) não muda o status; compra ao mesmo tempo que o cancelamento nunca termina confirmada | R02, R05, R11 | F07 |
| CX-13 | F04 → F08 | Compras pela API contam no painel como pendentes, confirmadas e vagas ocupadas; recusadas não contam; a receita soma o preço vigente em cada compra, antes e depois de uma mudança de preço | R03, R05, R12 | F08 |
| CX-14 | F05 → F07 | O evento cancelado sai da vitrine e não pode ser comprado por ela; em "Meus ingressos", os ingressos dele aparecem estornados ou cancelados | R02, R11 | F07 |
| CX-15 | F05 → F08 | Compras pela vitrine contam no painel do mesmo jeito que as da API | R12 | F08 |
| CX-16 | F06 → F07 | Em evento cancelado, o check-in de um código confirmado mostra "Evento cancelado", ou a mensagem aparece no lugar do campo | R10, R11 | F07 |
| CX-17 | F06 → F08 | Check-ins conta os confirmados que passaram pelo check-in, e Confirmados continua contando esses ingressos | R12 | F08 |
| CX-18 | F07 → F08 | Depois do cancelamento, o painel mostra Confirmados 0, Pendentes 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados igual ao número de ingressos estornados | R05, R11, R12 | F08 |

## Regras novas

| ID | Regra | Exemplo |
|---|---|---|
| RN-01 | O e-mail não se repete entre contas | Criar uma segunda conta com o e-mail do participante da seed é recusado |
| RN-02 | O organizador também pode cancelar um evento em rascunho; como no publicado, é irreversível | Rascunho cancelado não pode ser editado nem publicado |
| RN-03 | Evento cuja data de início já passou sai da vitrine e da listagem da API e não aceita compras | Evento das 21h: às 21h01 não aparece mais e a compra pela API responde event_not_available |
| RN-04 | Enquanto houver vagas ocupadas, data e local do evento não mudam; lotação e preço seguem R03 | Evento com um ingresso pendente: mudar o local é recusado; aumentar a lotação é aceito |
| RN-05 | Evento cuja data de início já passou não aceita edição | Evento das 21h: às 21h01, qualquer edição é recusada |

## Requisitos não funcionais

| ID | Requisito | Como medir |
|---|---|---|
| RNF-01 | Quem roda o produto precisa só de Linux ou macOS, Docker, Git e Node.js LTS; qualquer outro runtime roda em container (E10) | Em uma máquina só com isso, o fluxo do avaliador passa a partir de um clone limpo (E11) |
| RNF-02 | Os dados sobrevivem a derrubar e subir de novo, e compras que estavam pendentes recebem a resposta do gateway depois da subida | Comprar com final 0003, derrubar logo em seguida, subir: o ingresso termina confirmado e os eventos e contas criados antes continuam lá |

## Fora de escopo

- Depois do MVP, ideias já levantadas:
  - proteção contra reenvio da mesma compra pela API, com uma chave do pedido;
  - organizador comprando na vitrine;
  - mostrar na vitrine quantas vagas restam;
  - mudar data ou local de evento com vendas, estornando e avisando quem comprou;
  - editar dados como a descrição depois do início do evento;
  - lista dos ingressos do evento na página de gestão.
- Tudo o que o rascunho lista em "Fora de escopo": deploy, gateway real, e-mail e notificações, app mobile e qualidade visual, cadastro de organizador, mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante, tempo real e fuso horário.
- Voltar um evento publicado para rascunho (A3).
- Desfazer um check-in; avisar participantes sobre mudança de data ou local (e-mail e notificações estão fora de escopo).
- Editar a conta, trocar ou recuperar a senha; bloquear o login depois de muitas tentativas erradas (depois do MVP).
- Limitar compras por comprador; o certo seria por CPF, e não por e-mail (depois do MVP). Hoje o mesmo e-mail compra o mesmo evento quantas vezes quiser.
- Verificar a posse do e-mail no cadastro (depois do MVP): exige enviar e-mail, que está fora de escopo, e o passo 5 do fluxo do avaliador cria a conta e compra na sequência.
- Mais de uma chave de parceiro, ou parceiro que só vê os próprios ingressos: a chave é uma só e consulta ingressos de qualquer canal (rascunho, "API de parceiros").
- Mostrar em "Meus ingressos" as compras feitas pela API, mesmo com o e-mail de uma conta (rascunho, "API de parceiros").

## Guardado por feature

- F02: senha no padrão de hoje: caractere especial, maiúscula, minúscula etc. (A8).
- F05: máscara no campo do cartão, que só aceita 16 números; o servidor continua validando, porque a API não tem tela e a tela pode ser contornada.
- F04, F05: testar RN-03 exige um evento com data de início já passada, que R01 não deixa criar pela tela.
- F06: código do check-in tolerante a minúsculas e espaços nas pontas.
- F03: testar RN-05 exige um evento com data de início já passada, como RN-03.
- F04: na concorrência, o usuário prefere o simples: lock otimista com retry de 3 vezes. Condição do desafio: a rajada dá exatamente 5 × 202 e 25 × 409, sempre. Todas as compras do evento disputam o mesmo contador de vagas, então 3 retries podem não bastar. O usuário também hesita em deixar a garantia só para o banco e quer, na arquitetura, um estudo do problema com 3 opções (ex.: operação condicional no banco, Redis), com custo de cada uma, para decidir.
- F04: o atraso do gateway pode ser configurável no ambiente de testes, desde que o modo padrão siga a tabela (rascunho, "Dicas finais").
- F04: garantir e provar R07 sob compras simultâneas faz parte do desafio; rodar a rajada várias vezes, em eventos novos (rascunho, R07 e "Dicas finais").
