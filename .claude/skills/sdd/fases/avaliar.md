# Fase: avaliar uma feature

- **Entrada:** `contrato.md` aprovado da feature e o código commitado (sem alteração pendente)
- **Saída:** um relatório novo em `docs/sdd/features/Fnn-*/avaliacoes/<AAAA-MM-DD-HHMM>-<commit curto>.md`, a partir de `modelos/relatorio.md`
- **Próxima fase:** se aprovado, a próxima feature (ou o PR); se reprovado, correção e nova avaliação

## Por que assim

Quem implementou tende a dar o próprio trabalho como pronto. A avaliação reduz esse viés de quatro formas:

- **Contexto separado:** o avaliador é um subagente novo, de contexto vazio (ou outra sessão, ou outra ferramenta, se o usuário preferir). Não vê a conversa da implementação.
- **Gabarito fixado antes:** o contrato foi aprovado antes do código, então não foi ajustado ao que o código faz.
- **Evidência obrigatória:** cada veredito traz o comando e a saída. Sem evidência, o item não passou.
- **Contraprova:** além do gabarito, o avaliador tenta quebrar a feature fora do roteiro.

## Antes de chamar o avaliador

1. `git status` limpo; anote o commit (`git rev-parse HEAD`) e a branch.
2. Ambiente derrubado, para o avaliador subir do zero pelo comando documentado.
3. Pergunte ao usuário a ferramenta e o modelo que vão constar no relatório, se não for o subagente padrão.

## Prompt do avaliador

Chame um subagente general-purpose novo com o texto abaixo, preenchendo os campos entre `<>`:

```
Você é o avaliador independente da feature <Fnn — nome>. Você não a implementou e não vai falar com quem implementou.

Leia só: <caminho do contrato.md>, <caminho do AGENTS.md ou README com os comandos>, e as regras citadas no contrato em <caminho da fonte das regras>. Não leia spec, plano nem código-fonte: você testa o sistema rodando, de fora.

Commit avaliado: <hash> na branch <branch>. Ferramenta: <ferramenta>. Modelo: <modelo>.

1. Suba o ambiente pelo comando documentado, conforme os pré-requisitos do contrato.
2. Parte 1 — contrato: execute cada item. Veredito "passou" só com evidência que mostra o resultado esperado (comando exato e saída relevante, resposta HTTP, caminho de screenshot). Sem evidência, "não passou".
3. Parte 2 — contraprova: tente quebrar a feature fora do roteiro do contrato, guiado pelas regras: variações das situações do contrato, entradas no limite, repetição da mesma operação, operações simultâneas, interação com o que outras features fazem com os mesmos dados. Registre cada tentativa e o resultado.
4. Derrube o ambiente pelo comando documentado.
5. Grave o relatório em <caminho do relatório novo>, seguindo <caminho de modelos/relatorio.md>. Veredito geral "aprovado" só se todos os itens do contrato passaram.

Responda só com o veredito geral, os itens que não passaram e os achados da contraprova, uma linha cada.
```

## Depois do relatório

- **O relatório não é editado, nem por mim.** Commit dele sozinho, com autorização do usuário; depois desse commit ele é imutável. Nova avaliação gera um relatório novo.
- **ESTADO.md:** status da feature e caminho do relatório mais recente.
- **Item que não passou:** vira etapa de correção no plano (`T0x — corrigir C03`), feature em `corrigindo`; depois de corrigir, nova avaliação.
- **Achado da contraprova:** leve ao usuário como rodada. Para cada um: é bug (vira linha da matriz, item novo no contrato com aprovação dele e etapa de correção) ou comportamento aceito (registre em "Assumido" da spec)? A contraprova não muda o veredito do relatório, mas um bug confirmado precisa de nova avaliação depois de corrigido.
- **Aprovado e sem achado pendente:** feature `concluída` (ou pronta para o PR, se estiver numa branch).
