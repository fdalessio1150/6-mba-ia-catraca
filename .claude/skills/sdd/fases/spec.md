# Fase: spec e contrato de uma feature

- **Entrada:**
  - completo: a linha da feature no `docs/sdd/prd.md` aprovado, os passos de jornada e as transições do ciclo de vida que ela cobre, os CAs dela, os CXs atribuídos a ela e aqueles em que ela é provedora, as regras que eles citam e o "Guardado por feature" dela; a spec e o contrato aprovados de cada dependência (interfaces que ela vai consumir, convenções de contrato);
  - resumido: `docs/sdd/briefing.md` aprovado;
  - nos dois: `docs/sdd/arquitetura.md` (se não existir, `diretrizes.md` desta skill, aplicado como na fase de arquitetura), o código relacionado e as referências dos sistemas que a feature usa, lidas só na parte necessária.
- **Saída:** `docs/sdd/features/Fnn-<nome-curto>/spec.md` e `contrato.md`, a partir de `modelos/spec.md` e `modelos/contrato.md`
- **Próxima fase:** `plano Fnn`

## Antes de tudo

Confira no `ESTADO.md` que as dependências da feature no grafo estão `concluída`. Se não estão, avise e recomende esperar: a spec chutaria interfaces ainda não decididas.

## Ordem de trabalho

1. **Fluxo primeiro,** em texto: o detalhe técnico dos passos da jornada que a feature cobre, da entrada até a saída. Passos numerados do caminho principal, com os desvios como `2a`, `2b`. Exemplo de altitude: "recebe a compra pela rota → valida o cartão → reserva a vaga numa transação → responde pendente → pede a cobrança ao gateway sem esperar". É o jeito mais rápido de o usuário reconhecer se entendi.
2. **Matriz depois, derivada do fluxo:** uma linha para cada combinação de situação e respostas que leva a um resultado diferente. As colunas se adaptam à feature: uma coluna por sistema consultado ou condição relevante, mais ação, métrica ou log, e o que o chamador recebe.
3. **Célula com "?"** é uma pergunta: vai para "Em aberto" e entra na rodada.
4. **Decisões técnicas** só desta feature, com o porquê, incluindo "Interfaces" (rotas, telas, formulários, payloads, e quem pode chamar cada uma) e "Dados" (tabelas, colunas, restrições, índices), que são as decisões que mais escorregam para o código. Cada item de "provê" e "consome" da linha da feature no PRD vira interface concreta: rota, tabela ou caso de uso, e quem consome. É onde as features costumam quebrar quando se encontram.
5. **Contrato por último,** derivado dos critérios (a matriz ajuda a achar os casos): pré-requisitos declarados como estado, a seção "Gates" (que o avaliador roda antes dos itens) e itens em dado/quando/então, com uma ação só por item e resultados observáveis. Todo CA da feature e todo CX atribuído a ela aparece no mapeamento. Spec e contrato são aprovados juntos.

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
- **O contrato roda só com a feature e as dependências dela.** Na wave paralela, cada feature é avaliada na própria branch, sem a irmã. Se um caso da feature precisa de algo que só outra feature produziria, a feature entrega um mecanismo próprio, declarado nos pré-requisitos; o que é comportamento de outra feature fica no contrato dela.
- **Atalho de teste existe no produto no ar.** Todo atalho usado por um item (comando que muda estado, dado de pré-requisito) é um comando exato do AGENTS.md, funciona no ambiente subido pelo comando padrão, no modo padrão, e os gates o exercitam. Prefira item sem atalho: atalho que só existe no teste unitário reprova a avaliação.
- **Convenções iguais entre contratos.** Leia os contratos já aprovados e reutilize como chegar ao estado (dados iniciais, comando de banco, chamada à API), onde ficam os arquivos e as abreviações de comando. Convenção nova que vale para outras features sobe para a arquitetura ou o AGENTS.md.
- **O contrato descreve a borda.** Comandos do README e do AGENTS.md, rotas e telas; não cita tabela, classe ou log interno, para uma refatoração não exigir contrato novo.
- **Itens independentes.** Cada "dado" se alcança sozinho, pelos pré-requisitos. Encadear itens por uma "Ordem" só quando não há outro jeito (ex.: o harness), e aí a revisão simula a ordem.
- **Tempo:** resultado que depende de tempo tem limite e forma de esperar; efeito tardio (gateway, cancelamento) fica em item separado da resposta imediata.
- **Regras:** só as que não estão no PRD. As do PRD e da fonte são citadas em "Cobre".
- **Decisões técnicas:** se uma decisão daqui valer para outra feature, proponha subir para a arquitetura (`fases/arquitetura.md`).
- **Tamanho:** matriz acima de ~15 linhas ou spec acima de ~300 linhas é sinal para propor dividir a feature. Explique o corte sugerido; o usuário decide. No fluxo completo, a divisão também atualiza o PRD (features, grafo, critérios).

## Ao aprovar

Spec e contrato com `Status: aprovado`; `ESTADO.md` com a feature em `plano` e próximo `plano Fnn`.
