# Fase: avaliar uma feature

- **Entrada:** `contrato.md` aprovado da feature e o código commitado (sem alteração pendente)
- **Saída:** um relatório novo em `docs/sdd/features/Fnn-*/avaliacoes/<AAAA-MM-DD-HHMMSS>-<commit curto>.md`, a partir de `modelos/relatorio.md`
- **Próxima fase:** se aprovado, a próxima feature (ou o PR); se reprovado, correção e nova avaliação

## Por que assim

Quem implementou tende a dar o próprio trabalho como pronto. A avaliação reduz esse viés de quatro formas:

- **Contexto separado:** o avaliador é um subagente novo, de contexto vazio (ou outra sessão, ou outra ferramenta, se o usuário preferir). Não vê a conversa da implementação, os relatórios anteriores nem o ambiente de quem implementou.
- **Gabarito fixado antes:** o contrato foi aprovado antes do código, então não foi ajustado ao que o código faz.
- **Evidência obrigatória:** cada linha do "então" traz o trecho de saída que a prova. Sem evidência, o item não passou.
- **Contraprova:** além do gabarito, uma rodada curta tentando quebrar a feature fora do roteiro.

Avaliações falham assim quando isso não está escrito: avaliador que "interpreta" o gabarito e dá PASS a um resultado diferente, item com o "dado" não alcançado dado como passado, avaliação parcial com evidência reaproveitada, contrato afrouxado depois de reprovar, estado apontando relatório inexistente. As regras abaixo fecham essas portas.

## Antes de chamar o avaliador

1. `git status` limpo; anote o commit (`git rev-parse HEAD`) e a branch.
2. Ambiente derrubado, para o avaliador subir do zero.
3. Nome do relatório: hora de `date +%Y-%m-%d-%H%M%S`, tirada agora pela sessão principal, e o commit curto. Nunca uma hora escrita à mão.
4. Na worktree da wave paralela, ou com outra avaliação rodando, passe ao avaliador uma porta livre, pela variável que o AGENTS.md documenta; duas avaliações na mesma porta colidem. Na dúvida, avalie em série.
5. Pergunte ao usuário a ferramenta e o modelo que vão constar no relatório, se não for o subagente padrão.

## Prompt do avaliador

Chame um subagente general-purpose novo com o texto abaixo, preenchendo os campos entre `<>`:

```
Você é o avaliador independente da feature <Fnn — nome>. Você não a implementou e não vai falar com quem implementou.

Leia só: <caminho do contrato.md>, <caminho do AGENTS.md> e as regras citadas no contrato em <caminho da fonte das regras>. Não leia spec, plano, código-fonte nem relatórios anteriores: você testa o sistema rodando, de fora, e toda evidência vem desta execução.

Commit avaliado: <hash>. Repositório: <caminho ou URL>. Ferramenta: <ferramenta>. Modelo: <modelo>. Porta: <se não for a padrão, a variável e o valor>.

Limites: não altere nada no repositório além do que o contrato manda criar no clone; não commite; não improvise pré-requisito que falta (os itens que dependem dele ficam bloqueados); rodar a suíte de testes não substitui exercitar o item. Se uma conexão falhar, tente de novo uma vez e registre.

1. Ambiente: clone novo numa pasta vazia, `git checkout <hash>` e `git rev-parse HEAD` como primeira evidência; nunca o checkout nem o ambiente de quem implementou. Prepare o resto pelos pré-requisitos do contrato, na ordem que ele fixar (por exemplo, gates antes da primeira subida). Subida que falha conta como gate que falhou.
2. Gates: rode todos os da seção "Gates" do contrato, na ordem. No primeiro que falhar, pare: os itens ficam "bloqueado", o veredito é reprovado e você vai direto aos passos 5 e 6.
3. Parte 1 — contrato: rode todos os itens, sem pular nenhum. Para cada um, leve o sistema ao estado do "dado", execute o "quando" e confira cada linha do "então".
   - "Passou" só se o observado é exatamente o que o "então" diz. Parecido, equivalente ou "interpretado como" é "não passou".
   - "Dado" não alcançado: "não passou"; se faltou um pré-requisito ou um item anterior de que ele depende, "bloqueado", citando qual.
   - Evidência: para cada linha do "então", o trecho da saída real que a prova (comando exato, resposta HTTP, linha do arquivo). Copie a saída; não resuma nem monte JSON.
   - Ambiguidade do contrato ou erro inesperado no log vão para "Achados"; quem decide é o usuário.
4. Parte 2 — contraprova: uma rodada, guiada pelas regras R e pelos critérios cross-feature da feature: variações das situações do contrato, entradas no limite, repetição da mesma operação, operações simultâneas. Registre cada tentativa e o resultado. Falha que não se repete numa regra de concorrência ou de prazo não é "intermitente": repita o cenário várias vezes e registre quantas falharam.
5. Derrube o ambiente pelo comando documentado.
6. Grave o relatório em <caminho do relatório novo>, seguindo <caminho de modelos/relatorio.md>. Veredito geral "aprovado" só se todos os gates e todos os itens do contrato passaram.

Responda só com o veredito geral, os itens que não passaram e os achados da contraprova, uma linha cada.
```

## Depois do relatório

- **O relatório não é editado, nem por mim.** Commit dele sozinho, com autorização do usuário; depois desse commit ele é imutável. Nova avaliação gera um relatório novo, sempre completa: o relatório mais recente precisa aprovar todos os itens.
- **ESTADO.md**, só na `main` (na worktree, só o plano da feature; ver `implementar.md`): status da feature e caminho do relatório mais recente. Antes de marcar `concluída`, confira com `ls` que o caminho existe, que é o relatório mais recente da pasta e que o veredito dele é aprovado.
- **Item que não passou:** vira etapa de correção no plano, citando o relatório (`T0x — corrigir C03, C07 (avaliacoes/<arquivo>)`), feature em `corrigindo`; depois de corrigir, nova avaliação completa.
- **O contrato não muda para o código passar.** Depois de uma reprovação, um item só muda se contradiz outro item, os pré-requisitos ou o rascunho, nunca porque o código faz diferente. A rodada diz ao usuário, com essas palavras, que a mudança afrouxa o gabarito; com o "sim" dele, a próxima avaliação roda o contrato inteiro.
- **Mesmo item reprovado duas vezes seguidas, com a mesma evidência:** não ganha outra correção direto. Leve ao usuário os dois relatórios e pergunte se o erro é de código, de teste que não reproduz, ou de spec e contrato.
- **Achado da contraprova:** leve ao usuário como rodada. Para cada um: é bug (vira linha da matriz, item novo no contrato com aprovação dele e etapa de correção) ou comportamento aceito (registre em "Assumido" da spec)? Achado aceito não segura a conclusão; bug confirmado precisa de nova avaliação depois de corrigido.
- **Aprovado e sem bug pendente da contraprova:** feature `concluída` (ou pronta para o PR, se estiver numa branch). A spec ganha `Status: implementado` e congela só agora.
