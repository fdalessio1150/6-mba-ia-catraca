# Fase: implementar uma etapa

- **Entrada:** `plano.md`, `spec.md` e `contrato.md` da feature, `docs/sdd/arquitetura.md` (se existir), as "Notas" do plano e as referências citadas na spec, só as dos sistemas que esta etapa toca
- **Saída:** código e testes, status da etapa, notas
- **Uma etapa por sessão.** O contexto limpo a cada etapa é o que mantém a qualidade até a última.

## Antes da primeira etapa da feature

- A feature trabalha na branch do plano (`feat/Fnn-<nome-curto>`), criada a partir da `main` atualizada, e entra na `main` por PR.
- Commit, push e PR só com autorização do usuário. Uma autorização pode valer para a feature inteira, se ele disser.

## Escolher a etapa

A citada no argumento, ou a primeira `a fazer` cujas dependências estão `feitas`. Diga qual é antes de começar. Marque como `em andamento` e atualize o `ESTADO.md`.

## Fazer

1. Para cada linha da matriz que a etapa cobre, escreva primeiro o teste que descreve aquela linha e veja ele falhar. Um teste que nunca falhou não prova nada.
2. Implemente o mínimo para passar, seguindo as convenções que o projeto já usa.
3. Rode os testes da feature a cada passo e os gates do projeto no fim da etapa.
4. Marque a etapa como `feita`.

## Quando aparece algo que a spec não previu

A spec ainda pode mudar enquanto a feature está em construção:
- **Caso novo simples:** acrescente a linha na matriz, registre em "Assumido" na spec e avise o usuário.
- **Decisão de comportamento:** pare e pergunte, no formato de rodada.
- **Contrato:** não muda sem aprovação do usuário. Se a linha nova precisa de item no contrato, proponha na rodada.

Não decida comportamento em silêncio só porque já está no código.

## Notas

Em "Notas" do plano, uma linha por aprendizado que vale para as próximas etapas, só a conclusão. Exemplo: "A API de cadastro exige o parâmetro xpto." Não descreva as tentativas até chegar nela.

## Fechar

- **ESTADO.md:** atualize e sugira `/clear` seguido de `/sdd` para a próxima etapa.
- **Fim da feature:** quando a última etapa ficar `feita`:
  - gates passando e tudo commitado na branch;
  - a spec ganha `Status: implementado` e congela;
  - `ESTADO.md` com a feature em `avaliando` e próximo `avaliar Fnn`. Quem implementou não avalia.

## Wave em paralelo

Quando uma wave tem duas ou mais features para fazer ao mesmo tempo:

1. **Planejar antes, na `main`:** spec, contrato e plano de todas as features da wave aprovados e commitados antes de abrir as branches. Planejamento é sequencial; implementação é paralela.
2. **Uma worktree por feature:** `git worktree add ../<repo>-Fnn -b feat/Fnn-<nome-curto>`. Em cada uma, uma sessão própria do agente rodando `/sdd implementar Fnn`.
3. **Começar juntas de verdade:** cada branch faz o primeiro commit logo no início, e as sessões trabalham ao mesmo tempo. A prova do paralelismo é que o primeiro commit de cada PR é anterior ao último commit dos outros.
4. **ESTADO.md só na `main`:** nas worktrees, as sessões atualizam só o plano da própria feature. A sessão principal atualiza o `ESTADO.md` depois dos merges, para não gerar conflito nesse arquivo.
5. **Avaliar na branch, integrar por PR:** cada feature é avaliada na própria branch e entra por PR. Conflito de merge se resolve no PR; depois do último merge, rode os gates na `main`.
