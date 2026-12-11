# Avaliação — F01 <nome>

- **Data:** <AAAA-MM-DD HH:MM, fuso>
- **Commit avaliado:** <hash completo> (<branch>)
- **Ferramenta:** <ex.: Claude Code>
- **Modelo:** <id do modelo>
- **Avaliador:** <ex.: subagente novo, de contexto vazio; não implementou a feature>
- **Contrato:** <caminho do contrato.md>, no commit avaliado
- **Veredito:** aprovado | reprovado
<!-- Aprovado só se todos os itens do contrato passaram. Este arquivo não é alterado depois de commitado: uma nova avaliação gera um relatório novo. -->

## Parte 1 — Contrato

| Item | Veredito | Evidência |
|---|---|---|
| C01 | passou | ver E-C01 |

### Evidências
<!-- Comando exato e saída relevante (resposta HTTP, log, caminho de screenshot). Corte a saída, sem esconder o que importa. -->

**E-C01**
```
$ <comando>
<saída>
```

## Parte 2 — Contraprova
<!-- Tentativas de quebrar a feature fora do roteiro do contrato: variações das situações, entradas no limite, repetição, concorrência, interação com outras features. Não muda o veredito da Parte 1. -->

| # | Tentativa | Resultado | Achado |
|---|---|---|---|
| 1 | | | não |

## Achados
<!-- Só o que a contraprova encontrou de errado ou não previsto, uma linha cada, com a evidência. "nenhum" se não houver. -->
