# Fase: implementar uma etapa

- **Entrada:** `plano.md`, `spec.md` e `contrato.md` da feature, `docs/sdd/arquitetura.md` (se existir), as "Notas" do plano e as referências citadas na spec, só as dos sistemas que esta etapa toca. Numa etapa de correção, também o relatório citado nela, só os itens que não passaram.
- **Saída:** código e testes, status da etapa, notas, um commit
- **Uma etapa por sessão.** O contexto limpo a cada etapa é o que mantém a qualidade até a última.

## Antes da primeira etapa da feature

- As features de que esta depende (grafo do PRD) estão `concluída` e na `main`.
- A feature trabalha na branch do plano (`feat/Fnn-<nome-curto>`), criada a partir da `main` atualizada, e entra na `main` por PR.
- Os gates do projeto (comando do AGENTS.md) passam na base da branch. Se não passa, é bloqueio levado ao usuário: não existe falha "pré-existente" que se carrega adiante.
- Commit, push e PR só com autorização do usuário. Uma autorização pode valer para a feature inteira, se ele disser.

## Escolher a etapa

A citada no argumento, ou a primeira `a fazer` cujas dependências estão `feitas`. Diga qual é antes de começar. Marque como `em andamento` no plano e, na `main`, no `ESTADO.md`.

## Fazer

1. Para cada linha da matriz que a etapa cobre, escreva primeiro o teste que descreve aquela linha e veja ele falhar. Um teste que nunca falhou não prova nada. Numa correção, o teste reproduz o item reprovado e falha antes do conserto.
2. Implemente o mínimo para passar, seguindo as convenções que o projeto já usa.
3. Rode os testes da feature a cada passo e os gates do projeto no fim da etapa. A configuração dos verificadores não se afrouxa para os gates passarem.
4. Depois de 3 tentativas sem progresso no mesmo erro, a etapa fica `bloqueada`, com o motivo, e vai ao usuário.
5. Marque a etapa como `feita` e faça um commit dela, adicionando os arquivos pelo nome; numa correção, a mensagem cita os itens.

## Quando aparece algo que a spec não previu

A spec ainda pode mudar enquanto a feature não está `concluída`, inclusive nas correções depois da avaliação:
- **Caso novo simples:** acrescente a linha na matriz, registre em "Assumido" na spec e avise o usuário.
- **Decisão de comportamento:** pare e pergunte, no formato de rodada.
- **Spec e contrato divergem:** o teste segue o contrato, que é o gabarito aprovado; a spec é corrigida e o usuário é avisado.
- **Contrato:** não muda sem aprovação do usuário. Se a linha nova precisa de item no contrato, proponha na rodada.

Não decida comportamento em silêncio só porque já está no código.

## Notas

Em "Notas" do plano, uma linha por aprendizado que vale para as próximas etapas, só a conclusão. Exemplo: "A API de cadastro exige o parâmetro xpto." Não descreva as tentativas até chegar nela.

## Fechar

- **ESTADO.md** (na `main`): atualize e sugira `/clear` seguido de `/sdd` para a próxima etapa.
- **Fim da feature:** quando a última etapa ficar `feita`:
  - gates passando e tudo commitado na branch;
  - cada pré-requisito e cada "dado" do contrato se alcança por um comando do AGENTS.md, sem ler código;
  - smoke no modo do avaliador: subir pelo comando do AGENTS.md, no modo padrão, exercitar um caminho feliz da feature pela borda e derrubar;
  - feature em `avaliando` e próximo `avaliar Fnn`. Quem implementou não avalia. A spec só congela quando a feature fica `concluída` (`avaliar.md`).

## Wave em paralelo

Quando uma wave tem duas ou mais features para fazer ao mesmo tempo:

1. **Planejar antes, na `main`:** spec, contrato e plano de todas as features da wave aprovados e commitados; a `main` publicada no repositório remoto, com acesso para abrir PR. Na `main`, as features da wave ficam `implementando`, com as branches no `ESTADO.md`, num commit. Planejamento é sequencial; implementação é paralela.
2. **Uma worktree por feature, fora do repositório:** `git worktree add ../<repo>-Fnn -b feat/Fnn-<nome-curto>`. Em cada uma, uma sessão própria rodando `/sdd implementar Fnn`, sempre com argumento: o "Próximo" do `ESTADO.md` da worktree não é atualizado.
3. **Trabalhar ao mesmo tempo de verdade:** um commit por etapa nas duas branches, com as sessões alternando as etapas; não termine uma feature antes de a outra ter commits. A prova do paralelismo é que o primeiro commit de cada PR é anterior ao último commit dos outros, e ela sai dos commits reais, sem commit de abertura vazio.
4. **ESTADO.md só na `main`:** nas worktrees, as sessões atualizam só o plano da própria feature. A sessão principal atualiza o `ESTADO.md` depois dos merges.
5. **Avaliar na branch, integrar por PR:** cada feature é avaliada na própria branch e entra por PR, com corpo curto: feature, links de spec, plano e contrato, relatório mais recente e veredito. O segundo PR faz `git fetch` e `git merge origin/main` na branch, resolve, roda os gates na branch e só então é mergeado. Nada de rebase, amend ou force push nas branches com PR: reescrever os commits muda as datas que provam o paralelismo. Depois do último merge, os gates rodam na `main`.
6. **Conflitos:** o que a spec ou o contrato fixam vence; acréscimos dos dois lados se unem, sem duplicar (ponto de montagem, rotas, dados iniciais, linhas do AGENTS.md e do README); mudança conflitante na mesma linha segue a spec da feature dona daquele código, e a escolha vai na mensagem do merge; conflito irreconciliável vai ao usuário. Se a resolução mexer em código da feature, e não só em imports, registro de rotas ou migrações, a feature é avaliada de novo no commit resolvido antes de `concluída`.
7. **Depois do merge:** derrubar o ambiente da worktree, apagando os dados dela, e `git worktree remove`; o ambiente de uma worktree esquecida continua rodando e aparece para quem verifica a entrega.
