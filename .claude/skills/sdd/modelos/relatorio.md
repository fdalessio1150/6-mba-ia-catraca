# Avaliação — F01 <nome>

- **Data:** <saída de `date`, com segundos e fuso>
- **Commit avaliado:** <hash completo> (<branch>)
- **Ferramenta:** <ex.: Claude Code>
- **Modelo:** <id do modelo>
- **Avaliador:** <ex.: subagente novo, de contexto vazio; não implementou a feature>
- **Contrato:** <caminho do contrato.md>, no commit avaliado
- **Veredito:** aprovado | reprovado — <n> passou · <n> não passou · <n> bloqueado, de <total>
<!-- Aprovado só se todos os gates e todos os itens do contrato passaram, numa avaliação completa. Este arquivo não é alterado depois de commitado: uma nova avaliação gera um relatório novo. -->

## Ambiente

- `git rev-parse HEAD` no clone novo: <hash>
- Versões das ferramentas que o AGENTS.md exige: <ferramenta e versão>
- Pré-requisitos do contrato: <um ✓ ou ✗ por pré-requisito>

## Gates
<!-- Rodados antes dos itens, na ordem do contrato. Subida que falha conta como gate. No primeiro que falhar, a avaliação para: todos os itens ficam "bloqueado" e o veredito é reprovado. -->

| Gate | Resultado | Evidência |
|---|---|---|
| <nome> | passou | ver E-G1 |

## Parte 1 — Contrato

| Item | Veredito | Evidência |
|---|---|---|
| C01 | passou | ver E-C01 |

### Evidências
<!-- Para cada linha do "então", o trecho da saída real que a prova: comando exato e saída (resposta HTTP, linha de log, conteúdo do arquivo). Copie a saída, sem resumir nem montar JSON. Corte, sem esconder o que importa. Item bloqueado cita o pré-requisito ou o item de que dependia. -->

**E-C01**
```
$ <comando>
<saída>
```

Item que não passou ganha também:
- esperado: <linha do "então">
- observado: <o que a saída mostrou>

## Parte 2 — Contraprova
<!-- Uma rodada, guiada pelas regras R e pelos critérios cross-feature: variações das situações, entradas no limite, repetição, concorrência. Não muda o veredito da Parte 1. -->

| # | Tentativa | Resultado | Achado |
|---|---|---|---|
| 1 | | | não |

## Achados
<!-- O que a contraprova encontrou de errado ou não previsto, ambiguidades do contrato e erros inesperados no log, uma linha cada, com a evidência. "nenhum" se não houver. -->
