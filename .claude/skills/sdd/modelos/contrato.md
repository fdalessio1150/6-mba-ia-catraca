# Contrato — F01 <nome>

**Status:** em planejamento | aprovado
> **Pronto quando:** todo critério da feature no PRD (CA) e todo critério cross-feature atribuído a ela (CX) aparece no mapeamento com pelo menos um item; todo item tem uma ação só e resultado observável; os pré-requisitos bastam para alguém sem contexto subir o ambiente e chegar ao "dado" de cada item; toda conta, arquivo, atalho e abreviação usados num item está nos pré-requisitos, e todo pré-requisito é usado por algum item; o contrato roda só com a feature e as dependências dela no grafo.

<!-- Acordo entre quem implementa e quem avalia: é o que o avaliador exercita. Aprovado junto com a spec, antes do código. Depois de aprovado, só muda com aprovação do usuário, e a mudança vale para as avaliações seguintes. Depois de uma reprovação, um item só muda se contradiz outro item, os pré-requisitos ou o rascunho, nunca porque o código faz diferente. -->

## Pré-requisitos
<!-- O que precisa ser verdade antes dos itens, declarado como estado, não como passo a passo. Produzir isso faz parte da entrega da feature. Blocos sem conteúdo saem. Nenhum segredo: só onde obtê-lo. -->

**Serviços:** <o que precisa estar instalado ou no ar, e o comando que sobe (do AGENTS.md)>

**Estado:** <contas, registros, sessões que precisam existir; ex.: "o organizador A dos dados iniciais existe"; "Usado por: C03">

**Arquivos:** <arquivo que algum item usa: caminho, conteúdo; "Usado por: C03">

**Configuração:** <variáveis, portas, endereços (em variável, não fixos); abreviações de comando usadas nos itens; atalhos de teste, cada um um comando do AGENTS.md que funciona no modo padrão>

**Verificação:** <como os itens são conferidos: comando, HTTP, navegador; e a evidência esperada (saída, resposta, screenshot)>

**Ordem:** <só se os itens não puderem ser independentes: a sequência em que rodam, e por quê>

**Dependências externas:** <rede, serviço de terceiros, simulador>

## Gates
<!-- Rodam antes dos itens, nesta ordem. No primeiro que falhar, a avaliação para: os itens ficam "bloqueado". -->

- **<nome>** — `<comando>` — <o que passar quer dizer>

## Itens
<!-- Agrupados por capacidade. Cada item: uma ação só no "quando"; até ~5 resultados no "então", um por linha, observáveis por comando, resposta HTTP ou tela, com o valor exato quando a fonte fixa. O "dado" é o estado de partida; quem avalia decide como chegar nele, pelos pré-requisitos, e cada item se alcança sozinho. Resultado que depende de tempo tem limite e forma de esperar; efeito tardio fica em item próprio. Opcional por capacidade: "**Dado comum:**", e o item escreve "dado: (comum), e …". -->

### <Capacidade>

#### `C01` — <rótulo curto>
- **dado:** <estado de partida>
- **quando:** <uma ação: comando, pedido HTTP, passo na tela>
- **então:**
  - <resultado observável>
- **matriz:** M1
- **nota:** <opcional, uma linha>

## Mapeamento

| Critério | Itens |
|---|---|
| CA-01 | C01 |
| CX-01 | C01 |
