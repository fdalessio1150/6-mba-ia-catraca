# Briefing — Catraca (MVP construído em modo agente)

**Status:** aprovado
> **Pronto quando:** o PRD pode começar sem voltar a perguntar o que é, para quem, por quê e o que fica de fora; essas respostas já estão aqui.

<!-- Gerado a partir de docs/rascunho.txt, que é o enunciado do desafio. As regras R01–R13, o contrato da API de parceiros, o gateway simulado, os critérios de aceite e o fluxo do avaliador ficam no rascunho e são citados de lá, não copiados. -->

## Em aberto

## Assumido

- A1: Este repositório (`origin` = `fdalessio1150/6-mba-ia-catraca` no GitHub) é o da entrega e precisa estar público no fim.
- A2: Regras, contrato da API, gateway simulado, critérios de aceite e fluxo do avaliador valem exatamente como no rascunho; os documentos do fluxo citam o rascunho (ex.: "rascunho, R07") em vez de copiar.
- A3: Seguimos com os modelos próprios do fluxo, porque o rascunho diz que o formato é livre. Se o material do curso (PRD Writer, Spec Writer, formato de contrato) aparecer, ele vai para `docs/referencias/curso/` e os modelos são comparados com ele.

## O que é

A Catraca vende ingressos para eventos pequenos: shows em bar, workshops, meetups. O MVP tem vitrine, compra com gateway de pagamento simulado, "Meus ingressos", gestão de eventos com check-in, cancelamento com estorno e painel, e uma API para parceiros venderem ingressos. É construído do zero, por agentes, a partir do brief.

## Problema e por que agora

A primeira tentativa em modo agente falhou na integração: cada feature funcionava sozinha, mas juntas não. Evento cancelado continuava deixando gente entrar, o painel somava estorno como receita e um show de 100 lugares vendeu 112 ingressos. O código foi descartado. Agora o MVP precisa sair com especificações que se conectam e com cada feature aprovada por um avaliador que não foi quem a implementou.

## Quem usa e quem é afetado

| Quem | Papel |
|---|---|
| Visitante | Sem login, vê a vitrine |
| Participante | Cria conta, entra, sai, compra e vê os próprios ingressos |
| Organizador | Vem dos dados iniciais; cria e opera só os próprios eventos |
| Parceiro | Sistema externo que vende pela API, autenticado por chave |
| Gateway de pagamento (simulado) | Sistema externo que aprova ou recusa a compra conforme o final do cartão, com demora (rascunho, "Gateway de pagamento simulado") |
| Avaliador do desafio | Roda o fluxo do avaliador a partir de um clone limpo e confere os artefatos |

## Resultado esperado

- O fluxo do avaliador (rascunho, passos 1 a 17) passa inteiro na `main`, a partir de um clone limpo, e o passo 18 confere os artefatos sem falha.
- Todas as exigências de entrega abaixo (E01–E11) atendidas.

## Fora do escopo

O mínimo é exatamente o que o rascunho pede. Ir além só entra como proposta explícita, marcada como "não pedido pelo desafio", com o custo e o ganho, e com aprovação do usuário.

Conforme o rascunho ("Fora de escopo"): deploy, gateway real, e-mail e notificações, app mobile e qualidade visual, cadastro de organizador pelo produto, mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante, atualização em tempo real e tratamento de fuso horário.

## Restrições conhecidas

- Tudo o que o rascunho exige é obrigatório: produto, artefatos, harness, avaliação e entrega.
- Esforço de referência: 8 a 12 horas, somando agentes e pessoa.
- Prazo: o quanto antes. O limite real é o tempo do usuário e o limite de uso do plano, então o mínimo exigido vem primeiro, e as sessões são curtas e retomáveis.
- Avaliação: por um subagente novo, de contexto vazio, no Claude Code.
- Features: no mínimo 5 (exigência) e no máximo 10. Cada feature custa spec, contrato, plano, avaliação e correções.
- Ferramentas: agente de código (Claude Code, Codex, Gemini CLI ou Cursor), Git e GitHub com PRs, Docker.
- O contrato da API de parceiros é fixo (rascunho, "API de parceiros").
- Garantir e provar R07 sob compras simultâneas faz parte do desafio.
- A stack é livre. A arquitetura entra logo depois do PRD, para decidir componentes (front, API, banco, processamento assíncrono do gateway) pelos critérios do desafio.

## Exigências de entrega

| ID | Exigência | Fonte (rascunho) | Onde |
|---|---|---|---|
| E01 | Repositório público no GitHub, tudo na `main` | Objetivo; Entregável | Entrega (`/sdd entregar`) |
| E02 | Produto conforme o brief: R01–R13, status do ingresso, gateway simulado e API de parceiros com contrato fixo | Comportamento esperado | Features do PRD |
| E03 | PRD com ≥5 features com ID, provê/consome, grafo, waves (uma com 2+ features), critérios por feature, ≥1 critério cross-feature por dependência, R01–R13 citadas em critérios e fora de escopo | Requisitos 1; Critérios "Especificação" | PRD |
| E04 | Spec (decisões técnicas), plano em etapas e contrato por feature; contrato com pré-requisitos, itens verificáveis e mapeamento de cada critério da feature; cada critério cross-feature em ≥1 contrato | Requisitos 2; Critérios "Especificação" | Spec e plano de cada feature |
| E05 | Harness: um comando sobe tudo de um clone limpo com dados iniciais; um derruba tudo; um roda os gates com testes automatizados e passa na `main`; dados iniciais com 2 organizadores e 1 participante, que roda de novo sem erro; modo simulado sem chave; `AGENTS.md` na raiz com comandos, regras e mapa dos artefatos, e o arquivo da ferramenta (ex.: `CLAUDE.md`) apontando para ele | Requisitos 3; Critérios "Ambiente e harness" | Feature(s) do PRD |
| E06 | Waves na ordem do PRD; ≥1 wave de 2+ features em paralelo, em branches separadas, integradas por PRs; o primeiro commit de cada PR é anterior ao último dos outros | Requisitos 4; Critérios "Paralelismo e entrega" | Implementação |
| E07 | Avaliação por agente de contexto separado; relatório novo por avaliação, nunca alterado depois do commit, com data, commit, ferramenta, modelo e veredito por item com evidência; o mais recente aprova tudo | Requisitos 5; Critérios "Avaliação e estado" | Avaliação de cada feature |
| E08 | Arquivo de estado com status e caminho do relatório mais recente de cada feature, batendo com a realidade (todas concluídas na entrega) | Requisitos 6 | `docs/sdd/ESTADO.md` |
| E09 | README com Como rodar, Endereços, Credenciais, Mapa dos artefatos (com os PRs da wave paralela) e Decisões (stack e por quê, R07 sob concorrência, resposta assíncrona do gateway, isolamento da avaliação) | Entregável | Feature do PRD; Decisões vêm da arquitetura |
| E10 | Runtime além do Node roda em container; a máquina do avaliador tem só Docker, Git e Node.js LTS | Tecnologias e restrições | Arquitetura |
| E11 | Fluxo do avaliador (passos 1–18) passa na `main`, a partir de um clone limpo, depois do último merge | Fluxo do avaliador; Dicas finais | Entrega (`/sdd entregar`) |
