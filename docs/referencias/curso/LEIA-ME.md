# Material do curso

Cópia de referência, só para leitura. Não edite estes arquivos. Todo o material do curso fica aqui, num lugar só.

- **Origem:** https://github.com/devfullcycle/mba-ia-videomax-harness-scaffold, pastas `.claude/skills/`, `.claude/agents/`, `.claude/commands/` e o `AGENTS.md` da raiz
- **Commit:** `d77b9c95b1b2f1c4a06d9fd0f209b23079112ccc`

Nada daqui é usado como skill: tudo fica fora de `.claude/skills/`. A `clean-arch` serve de modelo para os verificadores dos gates; a organização do código segue a hexagonal simplificada da arquitetura (`docs/sdd/arquitetura.md`, "Organização"), e não as camadas dela. As outras não competem com o `/sdd` nas mesmas fases.

## O que tem aqui, por fase

| Fase | Arquivo | O que é |
|---|---|---|
| PRD | `prd-writer/SKILL.md` | PRD Writer |
| spec | `spec-writer/SKILL.md` e `references/` | Spec Writer, com os formatos de spec (`feature-template.md`) e de contrato (`contract-template.md`) |
| arquitetura e implementação | `clean-arch/` | Clean Architecture com DDD tático: regras, `references/` (estrutura de pastas, antipadrões, SOLID, composition root, repositório, testes…), linters, scripts dos gates e templates |
| implementação | `implement-feature/SKILL.md` | Implementação de uma feature a partir de spec, plano e contrato |
| implementação | `implement-and-evaluate/SKILL.md` e `references/` | Ciclo implementar → avaliar, com o modelo de diário |
| implementação (wave paralela) | `implement-and-evaluate-tmux/` e `commands/implement-and-evaluate-tmux.md` | Uma worktree e uma janela tmux por feature |
| avaliação | `evaluator/SKILL.md` e `references/` | Avaliador, padrões de verificação e modelo de relatório |
| avaliação | `agents/frontend-ui-design.md` | Critérios de avaliação de UI, com nota por dimensão |
| correção | `fix-runner/SKILL.md` | Correção dirigida pelo relatório de avaliação ou por conflito de merge |
| todas | `AGENTS-videomax.md` | AGENTS.md da raiz do projeto de exemplo |

## O que ficou no repositório de origem

Não copiado: são 19 MB, com vídeos, e código com Prisma que um agente poderia tomar como nosso numa busca. Consultar no commit acima, na fase indicada.

| Fase | Caminho | O que é |
|---|---|---|
| spec | `docs/F01…F12/spec.md`, `contract.md` | Specs e contratos reais do projeto de exemplo |
| plano | `docs/F*/plan.md` | Planos reais |
| plano e avaliação | `apps/backend/scripts/seed-*-contract.ts` | Dados de pré-requisito de cada contrato, criados por script |
| implementação | `apps/backend/src/` | A Clean Architecture aplicada, com `infra/worker/` |
| implementação (harness) | `scripts/` | Subir, parar, gates, banco e portas por branch (`resolve-env.sh`) |
| avaliação | `docs/F*/eval-report-*.md`, `eval-screenshots-*/` | Relatórios reais, com várias rodadas de correção |
| estado e implementação | `docs/prd_progress.json`, `docs/F*/orchestration-*.md` | Arquivo de estado e registros da orquestração |
| telas | `docs/design/design-system-pages/` | O design system em páginas |

A versão do repositório `videomax-mba-sdd-no-review` é anterior: tem PRD Writer e Spec Writer, mas não tem contrato nem avaliador.
