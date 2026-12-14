# PRD — <nome>

**Status:** em planejamento | aprovado
> **Pronto quando:** todo passo de toda jornada tem uma feature dona; toda feature declara o que provê e o que consome, e cada item consumido aparece com o mesmo nome no provê de quem o fornece; o grafo não tem ciclo e o diagrama bate com a tabela; a wave paralela não tem duas features de fundação; toda dependência do grafo tem pelo menos um critério cross-feature, com a feature cujo contrato o cobre; toda regra da fonte é citada em pelo menos um critério; toda feature tem pelo menos um critério de sucesso e um de falha; nada em "Fora do escopo" contradiz features e critérios; as exigências de entrega que apontam para o PRD estão atendidas; nenhuma pergunta bloqueante em aberto.

<!-- Comportamento, sem termo técnico. O que vale para várias features fica aqui; o que é de uma só vai para "Guardado por feature". Critérios de aceite são o requisito: cada um é observável e dá para verificar por comando ou pela tela. -->

## Em aberto

## Assumido

## Problema e objetivo
<!-- Meia página no máximo. Cita o briefing em vez de repetir. -->

## Atores e sistemas externos

| Quem / o quê | Papel |
|---|---|
| | |

## Jornadas
<!-- Ponta a ponta, do ponto de vista de quem usa: o que a pessoa (ou o sistema externo) faz e o que vê, em passos numerados, com desvios como 3a. Cite as regras. Sem tecnologia. Termine com "Cruza com": onde outra jornada muda ou depende desta. -->

### J1 — <ator>: <objetivo>
1. 
   1a. 

Cruza com: 

## Ciclo de vida
<!-- Estados das coisas que várias features mudam (ex.: pedido, ingresso) e o que leva de um estado a outro. A coluna "Feature" mostra quem causa cada transição: transições de features diferentes sobre o mesmo estado são candidatas a critério cross-feature. -->

### <coisa>

| De | Para | Quando | Feature |
|---|---|---|---|
| — | | | F01 |

## Features
<!-- Cortadas das jornadas: cada feature cobre passos de uma ou mais jornadas. Consome inclui o que não é dado (ex.: participante logado). -->

| ID | Nome | O que entrega | Jornadas | Provê | Consome (de quem) | Wave |
|---|---|---|---|---|---|---|
| F01 | | | J1.1–3 | | — | 1 |

## Grafo de dependências
<!-- Seta do provedor para o consumidor. -->

```mermaid
graph LR
  F01[F01 Nome curto] --> F02[F02 Nome curto]
```

## Waves
<!-- Wave calculada: sem dependência = 1; senão, maior wave das dependências + 1. Features da mesma wave podem ir em paralelo, exceto as de fundação entre si. -->

| Wave | Features | Em paralelo? |
|---|---|---|
| 1 | F01 | — |

**Fundação:** <!-- features que montam a base que as outras usam sem citar; não vão em paralelo entre si. -->
- F01: <o que monta>

## Critérios de aceite por feature
<!-- Sucesso e falha (recusa, limite, estado inválido). -->

| ID | Feature | Critério | Regras |
|---|---|---|---|
| CA-01 | F01 | | R01 |

## Critérios cross-feature
<!-- Pelo menos um por dependência do grafo: prova que o que o provedor entrega chega e funciona no consumidor. "Contrato" diz qual feature cobre o critério no contrato dela. -->

| ID | Dependência | Critério | Regras | Contrato |
|---|---|---|---|---|
| CX-01 | F01 → F02 | | | F02 |

## Regras novas
<!-- Só as que a fonte não traz. Regras da fonte são citadas pelo ID dela (ex.: R07), nunca copiadas. -->

| ID | Regra | Exemplo |
|---|---|---|
| RN-01 | | |

## Requisitos não funcionais
<!-- Só os que valem para o sistema todo. -->

| ID | Requisito | Como medir |
|---|---|---|
| RNF-01 | | |

## Fora de escopo

## Guardado por feature
<!-- Detalhes que o usuário contou e são de uma feature só, nas palavras dele. Uma linha cada. -->
- F01:
