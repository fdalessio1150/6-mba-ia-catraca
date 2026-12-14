# Fase: plano de uma feature

- **Entrada:** `spec.md` e `contrato.md` aprovados da feature e `docs/sdd/arquitetura.md`, se existir
- **Saída:** `docs/sdd/features/Fnn-*/plano.md`, a partir de `modelos/plano.md`
- **Próxima fase:** `implementar Fnn`

## Como quebrar em etapas

- **Fatias verticais.** Cada etapa entrega um comportamento funcionando de ponta a ponta (entrada até resultado), não uma camada solta como "criar a tabela" ou "criar o cliente HTTP". Uma fatia é verificável sozinha; uma camada não.
- **T01 é o caminho principal:** a linha mais simples da matriz funcionando de verdade. As etapas seguintes acrescentam linhas.
- **Cobertura:** toda linha da matriz, todo item do contrato e todo pré-requisito do contrato que a feature produz (estado, arquivo, atalho de teste) aparecem em alguma etapa. A etapa que cobre um item entrega também o comando do AGENTS.md que leva ao "dado" dele.
- **Tamanho:** cada etapa cabe numa sessão. Se a entrega precisa de um "e" juntando duas coisas que funcionam sozinhas, são duas etapas.
- **Dependências:** só as reais. Uma etapa sem dependência pode começar a qualquer momento.

## A rodada desta fase

Antes de gravar, mostre a quebra como uma rodada:
- a granularidade está boa (grossa ou fina demais)?
- as dependências estão certas?
- alguma etapa deve ser juntada ou dividida?

Itere até a aprovação.

## Cuidados

- Não há coluna "como verificar": a etapa está feita quando os testes das linhas da matriz que ela cobre passam. Quem verifica o contrato é o avaliador.
- **Etapa de correção** cita o relatório: `T0x — corrigir C03, C07 (avaliacoes/<arquivo>)`.
- Não repita a spec. A etapa cita linhas da matriz (`M1`) e itens do contrato (`C01`); a explicação está lá.

## Ao aprovar

`Status: aprovado`; `ESTADO.md` com a feature em `implementando` (quando a implementação começar) e próximo `implementar Fnn`. Se a feature for de uma wave em paralelo, veja "Wave em paralelo" em `fases/implementar.md` antes de começar.
