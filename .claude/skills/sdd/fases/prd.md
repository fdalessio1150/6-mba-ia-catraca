# Fase: PRD

- **Entrada:** `docs/sdd/briefing.md` aprovado (inclusive "Exigências de entrega", se houver) e o código, se já existir. A fonte (`docs/rascunho.txt`) só na parte que o briefing cita, como as regras com ID.
- **Saída:** `docs/sdd/prd.md`, a partir de `modelos/prd.md`
- **Próxima fase:** `arquitetura` (se proposta) ou `spec` da primeira feature

## Ordem de trabalho

1. **Jornadas primeiro.** Para cada ator, as jornadas ponta a ponta: o que faz, o que vê, o que acontece quando algo dá errado, com as regras citadas. É o ponto de partida para enxergar o produto inteiro antes de cortar, e o usuário valida rápido.
2. **Ciclo de vida** de cada coisa que várias jornadas mudam: estados e transições, e o que causa cada uma.
3. **Features cortadas das jornadas,** depois provê/consome, grafo, waves e critérios.

## O que cobrir

- Atores e sistemas externos com o papel de cada um.
- **Jornadas** (`J1`) e **ciclo de vida**, como acima. Onde duas jornadas se cruzam, ou duas features mudam o mesmo estado, nasce um critério cross-feature.
- **Features:** cada uma entrega algo que funciona e pode ser verificado sozinho, com ID, o que **provê** às outras e o que **consome** delas. Provê e consome falam de comportamento ou dado ("ingresso com status confirmado"), não de tecnologia. **Consome inclui o que não é dado:** se a feature não funciona sem outra (ex.: "participante logado", "ambiente no ar com seed"), isso entra no consome e no provê da outra. Nenhuma dependência fica implícita, nem login; assim toda dependência real está no grafo e ganha CX. Cada item consumido aparece com o mesmo nome no provê de quem o fornece.
- **Grafo e waves:** o grafo sai das colunas provê/consome, sem ciclo, e o diagrama bate com a tabela. A wave é calculada, não escolhida: sem dependência é wave 1; com dependências, é a maior wave entre elas + 1.
- **Fundação:** feature cujo propósito principal é montar a base que as outras usam sem citar (ambiente e harness, esqueleto, login). Features de fundação mexem nos mesmos arquivos: não vão em paralelo entre si, mesmo na mesma wave. A wave paralela exigida precisa de 2+ features que não são de fundação e mexem em partes diferentes do produto.
- **Critérios de aceite por feature (CA):** comportamento observável, verificável por comando ou pela tela, com as regras que ele prova. Cobrem o sucesso **e** a falha (recusa, limite, estado inválido).
- **Critérios cross-feature (CX):** pelo menos um por dependência do grafo, provando que o que o provedor entrega chega e funciona no consumidor. Cada CX diz em qual contrato vai ser coberto (normalmente o do consumidor). É aqui que se pega a falha "cada parte funciona sozinha, juntas não".
- **Regras:** se a fonte já numera regras (ex.: R01), cite esses IDs nos critérios e não as copie. Toda regra da fonte aparece em pelo menos um critério. `RN` só para regra nova.
- Requisitos não funcionais que valem para o sistema todo, cada um com "como medir".
- Fora de escopo.
- As exigências de entrega do briefing que apontam para o PRD. Exigência de ambiente ou harness (subir, derrubar, testes, seed, documentação de entrada) vira feature ou critério, para ter dono, contrato e avaliação como o resto.

## O teste da altitude

Para cada detalhe que aparecer, pergunte: se ele mudar, quantas features mudam junto?

- **Várias:** fica no PRD.
- **Uma só:** vai para "Guardado por feature", em uma linha, nas palavras do usuário. Não recuse o detalhe e não o expanda aqui; a spec daquela feature cuida dele.

É isso que impede o PRD de crescer até virar a spec de tudo.

## Cuidados

- **Sem termo técnico.** Nada de nomes de tecnologia, protocolo, tabela ou endpoint; isso vai para a arquitetura ou para as decisões técnicas da spec. Exceção: contrato externo fixo pela fonte (ex.: uma API que terceiros já usam) pode ser citado pela seção da fonte.
- **Divisão de features.** Se descrever uma feature exige um "e" juntando duas coisas que funcionam sozinhas, são duas features. Features que alteram o mesmo dado ao mesmo tempo são candidatas a CX.
- **Dependências suspeitas.** Feature sem dependência e sem dependente: pergunte se é isolada mesmo. Feature com 4+ dependências: confira se cada uma é real (não funciona sem ela) e não só "melhor fazer antes".
- **Arquitetura.** Ao fechar o PRD, verifique se há decisões técnicas que valem para 2+ features (stack, integração compartilhada, padrão de erro, processamento assíncrono). Se sim, proponha o `arquitetura.md` antes da primeira spec.

## Ao aprovar

Preencha a tabela de features do `ESTADO.md` (wave, status `a planejar`) e indique o próximo: `arquitetura` ou `spec F01`.
