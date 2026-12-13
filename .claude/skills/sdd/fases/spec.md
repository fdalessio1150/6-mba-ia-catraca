# Fase: spec e contrato de uma feature

- **Entrada:**
  - completo: a linha da feature no `docs/sdd/prd.md` aprovado, os passos de jornada e as transições do ciclo de vida que ela cobre, os CAs dela, os CXs atribuídos a ela, as regras que eles citam e o "Guardado por feature" dela;
  - resumido: `docs/sdd/briefing.md` aprovado;
  - nos dois: `docs/sdd/arquitetura.md` (se não existir, `diretrizes.md` desta skill, aplicado como na fase de arquitetura), o código relacionado e as referências dos sistemas que a feature usa, lidas só na parte necessária.
- **Saída:** `docs/sdd/features/Fnn-<nome-curto>/spec.md` e `contrato.md`, a partir de `modelos/spec.md` e `modelos/contrato.md`
- **Próxima fase:** `plano Fnn`

## Ordem de trabalho

1. **Fluxo primeiro,** em texto: o detalhe técnico dos passos da jornada que a feature cobre, da entrada até a saída. Passos numerados do caminho principal, com os desvios como `2a`, `2b`. Exemplo de altitude: "recebe a compra pela rota → valida o cartão → reserva a vaga numa transação → responde pendente → pede a cobrança ao gateway sem esperar". É o jeito mais rápido de o usuário reconhecer se entendi.
2. **Matriz depois, derivada do fluxo:** uma linha para cada combinação de situação e respostas que leva a um resultado diferente. As colunas se adaptam à feature: uma coluna por sistema consultado ou condição relevante, mais ação, métrica ou log, e o que o chamador recebe.
3. **Célula com "?"** é uma pergunta: vai para "Em aberto" e entra na rodada.
4. **Decisões técnicas** só desta feature, com o porquê.
5. **Contrato por último,** derivado da matriz e dos critérios: cada item é uma verificação por comando ou efeito observável, com o resultado esperado. Todo CA da feature e todo CX atribuído a ela aparece no mapeamento. Spec e contrato são aprovados juntos.

## Checklist para montar a matriz

Para não esquecer ramificações, percorra:

- Entrada válida e entrada inválida (ou incompleta).
- Para cada sistema consultado: sucesso, não encontrado, erro, indisponível ou lento.
- A mesma entrada chegando duas vezes (repetição, reprocessamento).
- Concorrência, quando duas operações podem mexer no mesmo dado.
- O que outra feature faz com o mesmo dado (cancelar, editar, consultar), olhando os CXs.
- Em cada linha: o que registrar (log, métrica) e o que o chamador recebe.

Nem todo item vira linha. Ele só vira linha se mudar o resultado.

## Cuidados

- **Cada linha da matriz é um caso de teste.** Escreva as linhas de forma que dê para testar: situação e respostas concretas, resultado observável.
- **O contrato é para quem não viu o código.** O avaliador recebe o contrato e o sistema rodando, nada mais. Pré-requisitos e verificações precisam bastar sozinhos: comandos completos, dados de onde vêm (ex.: seed), resultado exato quando a fonte fixa (mensagem, status, campo).
- **Regras:** só as que não estão no PRD. As do PRD e da fonte são citadas em "Cobre".
- **Decisões técnicas:** se uma decisão daqui valer para outra feature, proponha subir para a arquitetura (`fases/arquitetura.md`).
- **Tamanho:** matriz acima de ~15 linhas ou spec acima de ~300 linhas é sinal para propor dividir a feature. Explique o corte sugerido; o usuário decide. No fluxo completo, a divisão também atualiza o PRD (features, grafo, critérios).

## Ao aprovar

Spec e contrato com `Status: aprovado`; `ESTADO.md` com a feature em `plano` e próximo `plano Fnn`.
