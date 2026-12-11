# PRD — <nome>

**Status:** em planejamento | aprovado
> **Pronto quando:** todo passo de toda jornada tem uma feature dona; toda feature declara o que provê e o que consome; toda dependência do grafo tem pelo menos um critério cross-feature, com a feature cujo contrato o cobre; toda regra da fonte é citada em pelo menos um critério; as exigências de entrega que apontam para o PRD estão atendidas; nenhuma pergunta bloqueante em aberto.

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
<!-- Cortadas das jornadas: cada feature cobre passos de uma ou mais jornadas. -->

| ID | Nome | O que entrega | Jornadas | Provê | Consome (de quem) | Wave |
|---|---|---|---|---|---|---|
| F01 | | | J1.1–3 | | — | 1 |

## Grafo de dependências
<!-- Seta do provedor para o consumidor. -->

```mermaid
graph LR
  F01 --> F02
```

## Waves
<!-- Uma wave só tem features cujas dependências estão todas em waves anteriores. Features da mesma wave podem ser implementadas em paralelo. -->

| Wave | Features | Em paralelo? |
|---|---|---|
| 1 | F01 | — |

## Critérios de aceite por feature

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
