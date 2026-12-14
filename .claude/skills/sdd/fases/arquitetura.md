# Fase: arquitetura (sob demanda)

- **Entrada:** `docs/sdd/prd.md` aprovado; do briefing, "Restrições conhecidas" e as exigências de entrega que apontam para a arquitetura; `diretrizes.md` desta skill; o código (se existir) e, quando a decisão vem de uma spec, a spec de origem
- **Saída:** `docs/sdd/arquitetura.md`, a partir de `modelos/arquitetura.md`
- **Próxima fase:** a que estava em andamento quando a arquitetura foi chamada (normalmente `spec` da próxima feature)

## Quando existe

Só quando aparece uma decisão técnica que vale para duas ou mais features. Pode nascer de duas formas:

- **Depois do PRD,** quando integrações ou padrões compartilhados já estão claros.
- **Durante uma spec,** quando uma decisão do desenho técnico passa a valer para outra feature. Nesse caso, a decisão sobe para cá e a spec passa a citá-la (`D2`) em vez de repetir o texto.

## O que cobrir

- Visão em diagrama de texto: componentes e setas.
- Componentes com a responsabilidade de cada um.
- Integrações: o que cada sistema troca e o que fazer se ele falhar. A coluna "Se falhar" é obrigatória; é a pergunta que mais evita surpresa depois.
- Padrões para o sistema todo: logs, métricas, tratamento de erro, reprocessamento, configuração. Uma linha cada.
- Decisões: só as difíceis de reverter, que surpreenderiam quem lê depois e vieram de uma escolha real entre alternativas. O resto não precisa de registro.
- Skills: com a stack decidida, as skills que os agentes carregam em cada tipo de trabalho (linguagem e framework, banco, tela, arquitetura). Ver "Skills da stack".

## Cuidados

- Nada que seja de uma feature só; isso fica no desenho técnico da spec dela.
- Prefira o que o projeto já usa. Se não há código, pergunte as restrições de tecnologia antes de propor stack.
- Recomende pelos critérios do projeto (restrições da fonte, requisitos, critérios de aceite, esforço), dizendo qual critério pesou. Preferência pessoal, minha ou presumida do usuário, não é argumento.
- **Diretrizes** (`diretrizes.md`) são sugestões do usuário, não regras. Para cada uma, diga se se aplica e como vira padrão concreto em "Padrões para o sistema todo"; onde não serve, use a alternativa que ela mesma indica.
- Componente que a fonte não exige (fila, cache, serviço a mais) entra só como proposta explícita, com o custo e o ganho.
- Se as exigências de entrega pedem justificativas técnicas (ex.: uma seção "Decisões" no README), elas saem daqui: cada uma vira uma decisão `D` com o porquê.

## Skills da stack

1. Comece pelo material de referência do usuário (`docs/referencias/`, repositórios de exemplo que ele indicou): leia as skills e os `references/` que ele traz, não só o `SKILL.md`.
2. Depois, busque fora para o que faltar, uma área por vez.
3. Critérios: autor ou mantenedor reconhecido na área; estrelas do repositório da skill, não de uma coleção que a inclui; conteúdo que bate com a arquitetura; nenhum hook ou script que rode sozinho.
4. Leia cada candidata antes de propor e mostre, por área, a recomendada, a alternativa e onde cada uma contradiz a arquitetura. O usuário escolhe.
5. As escolhidas vão para `.claude/skills/` do projeto, com a licença. A seção "Skills" da arquitetura diz quando usar cada uma e onde ela contradiz a arquitetura; nesses pontos, vale a arquitetura.

## Ao aprovar

No `ESTADO.md`, marque `Arquitetura: criada (D1–Dn)` e volte para a fase que estava em andamento.
