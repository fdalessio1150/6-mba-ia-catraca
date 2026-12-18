# Catraca

Venda de ingressos para eventos pequenos, como shows em bar, workshops e meetups: vitrine, gestão de eventos com check-in e uma API para parceiros venderem ingressos.

## Como rodar

Pré-requisitos, em Linux ou macOS:
- Docker rodando, com o Compose 2.20 ou mais novo
- Git
- Node.js LTS, 22.13 ou mais novo

```bash
git clone https://github.com/fdalessio1150/6-mba-ia-catraca.git
cd 6-mba-ia-catraca
npm run up
```

| Para | Comando |
|---|---|
| Subir | `npm run up` |
| Derrubar | `npm run down` |
| Rodar os gates (verificadores e testes) | `npm run gates` |

- A subida não precisa de `npm install` nem de outro passo. Ela termina quando o produto responde, com o banco migrado e os dados iniciais carregados. A primeira demora mais, porque baixa as imagens e os pacotes.
- Derrubar mantém os dados. Para apagá-los, junto com as imagens deste checkout: `npm run down -- --wipe-data` (com o `--` no meio; sem ele, o comando avisa e não faz nada).
- Os gates usam um ambiente próprio, que sobem e derrubam: rodam com o produto no ar ou não, sem mexer nos dados dele.
- Porta 8081 ocupada? Escolha outra, por exemplo `CATRACA_PORT=8090 npm run up`; os endereços abaixo mudam junto.

## Endereços

A interface e a API de parceiros ficam no mesmo endereço:

| Variável | Endereço |
|---|---|
| `$WEB` (produto) | `http://localhost:8081` |
| `$API` (API de parceiros) | `http://localhost:8081` |

## Credenciais

As contas dos dados iniciais, carregadas na subida:

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador.a@catraca.test` | `organizador-a-123` |
| Organizador B | `organizador.b@catraca.test` | `organizador-b-123` |
| Participante | `participante@catraca.test` | `participante-123` |

Organizador só existe nos dados iniciais; conta de participante se cria também em "Criar conta".

Chave de parceiro da API (`X-Api-Key`), a mesma para todo parceiro:

```
catraca-parceiro-local
```

## Mapa dos artefatos

| Artefato | Onde |
|---|---|
| Enunciado | `docs/rascunho.txt` |
| PRD | `docs/sdd/prd.md` |
| Arquitetura | `docs/sdd/arquitetura.md` |
| Arquivo de estado | `docs/sdd/ESTADO.md` |
| Guia dos agentes: comandos, regras e mapa | `AGENTS.md` |

Cada feature tem uma pasta com `spec.md`, `contrato.md`, `plano.md` e os relatórios de avaliação, em `avaliacoes/`. A pasta nasce com a spec da feature, e `avaliacoes/`, com a primeira avaliação.

| Feature | Pasta |
|---|---|
| F01 Ambiente e harness | `docs/sdd/features/F01-ambiente-harness/` |
| F02 Contas e acesso | `docs/sdd/features/F02-contas-acesso/` |
| F03 Eventos do organizador | `docs/sdd/features/F03-eventos-organizador/` |
| F04 Venda pela API de parceiros | `docs/sdd/features/F04-venda-api-parceiros/` |
| F05 Vitrine e Meus ingressos | `docs/sdd/features/F05-vitrine-meus-ingressos/` |
| F06 Check-in | `docs/sdd/features/F06-check-in/` |
| F07 Cancelamento de evento | `docs/sdd/features/F07-cancelamento-evento/` |
| F08 Painel do evento | `docs/sdd/features/F08-painel-evento/` |

A F05 e a F06 foram feitas em paralelo, uma worktree por feature, e cada uma entrou na `main` por um PR:

| Feature | PR |
|---|---|
| F05 Vitrine e Meus ingressos | https://github.com/fdalessio1150/6-mba-ia-catraca/pull/6 |
| F06 Check-in | https://github.com/fdalessio1150/6-mba-ia-catraca/pull/7 |

## Decisões

O resumo de cada uma; o raciocínio completo e as alternativas descartadas estão em `docs/sdd/arquitetura.md`, "Decisões" (D1 a D5).

### Stack (D2)

TypeScript no Node.js com Fastify, PostgreSQL com SQL escrito à mão e páginas HTML montadas no servidor.

- O Node é o único runtime que precisa estar na máquina, e uma linguagem só serve servidor, tela, testes e scripts.
- O PostgreSQL trava por linha e aceita conexões simultâneas, o que dá concorrência real para garantir R07.
- As partes críticas são SQL de qualquer jeito (travas e atualizações condicionais); um ORM só acrescentaria uma camada.
- Com o HTML montado no servidor, a tela se confere por HTTP, sem navegador.

### Um container, pronto para vários pods (D3)

O app roda num container só, com a porta publicada direto, no produto e nos gates. Ele não guarda estado em memória: sessão, cobrança pendente e trava ficam no banco, então as garantias abaixo valem também com vários pods. Réplicas e distribuição dos pedidos são da infraestrutura onde o app rodar, e deploy está fora do escopo.

### R07 sob concorrência: nunca vender além da lotação (D4)

A compra trava a linha do evento no banco (`SELECT … FOR UPDATE`), conta os ingressos pendentes e confirmados e só grava o novo se houver vaga, tudo na mesma transação. Compras simultâneas do mesmo evento entram em fila, e cada uma decide já vendo a anterior. Mudança de lotação, cancelamento, resposta do pagamento e check-in pegam a mesma trava. A trava dura milissegundos: enquanto o pagamento não é respondido, quem segura a vaga é o ingresso pendente.

### Resposta assíncrona do gateway (D5)

O gateway simulado faz parte do app. Na compra, ele decide pelo final do cartão o resultado e a hora da resposta, e essa cobrança é gravada na mesma transação do ingresso. Um worker no processo do app pega as cobranças vencidas (`FOR UPDATE SKIP LOCKED`, para dois pods não pegarem a mesma) e aplica o resultado só se o ingresso ainda estiver pendente. Por isso uma cobrança sobrevive a derrubar e subir o ambiente, e uma resposta repetida ou posterior ao cancelamento não muda nada.

### Avaliação isolada do implementador (D1)

Cada feature é avaliada por um agente novo, de contexto vazio, que não a implementou. Ele recebe o contrato, aprovado antes do código, o `AGENTS.md` e as regras citadas, e testa o sistema rodando a partir de um clone limpo, sem ver spec, plano nem código. Cada avaliação gera um relatório novo, com evidência por item, commitado sozinho e nunca editado.
