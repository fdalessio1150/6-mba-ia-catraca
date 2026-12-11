# Fase: briefing

- **Entrada:** `docs/rascunho.txt` (só leitura)
- **Saída:** `docs/sdd/briefing.md`, a partir de `modelos/briefing.md`
- **Próxima fase:** `prd` (fluxo completo) ou `spec F01` (resumido)

## Antes de tudo

- Se `docs/rascunho.txt` não existe, peça ao usuário para criá-lo e pare. Ele escreve o rascunho, não eu. Se ele indicar outro caminho, use esse e anote no `ESTADO.md`.
- Crie o `ESTADO.md` a partir do modelo, com `Fase: briefing`.
- Se já existe código no repositório, dê uma olhada geral (estrutura e o que já faz) antes de perguntar: fato que o código responde não vira pergunta.

## O que cobrir

- O que é, em 2–3 linhas.
- Qual problema resolve e por que agora.
- Quem usa e quem é afetado.
- Resultado esperado observável: como saber que deu certo.
- O que fica de fora.
- Restrições já conhecidas: prazo, tecnologia obrigatória, integrações definidas.
- **Exigências de entrega,** quando a fonte impõe artefatos, nomes ou critérios (ex.: enunciado de desafio, contrato com cliente). Uma linha por exigência, citando a seção da fonte, com a fase ou feature que vai atendê-la. Cada fase confere as suas ao fechar.
- **Fluxo completo ou resumido.** Sempre na primeira rodada, com recomendação baseada no rascunho.

## Cuidados

- Mantenha as palavras do usuário sempre que possível; reorganize, não reescreva o sentido.
- Nada de requisito ou solução técnica aqui. Detalhe desse tipo que o rascunho já traga fica registrado em "Restrições conhecidas" (se for obrigatório) ou é guardado para o PRD ou a spec.
- Briefing é curto: uma página.

## Ao aprovar

Registre o fluxo escolhido no `ESTADO.md`. No resumido, a próxima fase é `spec F01`; dê um nome curto à feature a partir do briefing.
