---
name: sdd
description: Fluxo spec-driven deste projeto, em rodadas de perguntas com o usuário, do rascunho até a feature avaliada (rascunho.txt → briefing → PRD → arquitetura → spec e contrato por feature → plano → implementação → avaliação independente → entrega), retomável pelo docs/sdd/ESTADO.md. Use quando o usuário digitar /sdd ou pedir para começar, continuar ou ver o status do fluxo SDD, do briefing, do PRD, da arquitetura, da spec, do contrato, do plano, da implementação, da avaliação de uma feature ou da entrega.
argument-hint: "[fase] [alvo] [foco] — vazio continua de onde parou · briefing · prd · arquitetura · spec F01 · plano F01 · implementar F01 | F01-T02 · avaliar F01 · entregar · status"
---

# SDD — planejamento em rodadas

O objetivo é transformar o rascunho do usuário em documentos curtos e decididos, até chegar a etapas que cabem numa sessão e a features aprovadas por quem não as implementou. O peso está no planejamento: o usuário toma as decisões que importam, eu busco os fatos e proponho o resto, e nada do que eu assumo fica escondido.

Dois cuidados guiam tudo: gastar pouco contexto e pouca atenção (cada fase lê só o documento anterior e o estado) e não criar documentos que alguém precise manter depois.

## Onde as coisas ficam

```
docs/
  rascunho.txt              # do usuário
  referencias/
    <sistema-ou-assunto>/   # ex.: api-cadastro/ com README.md, payloads, status codes
  sdd/                      # o que o fluxo gera
    ESTADO.md
    briefing.md
    prd.md                  # só no fluxo completo
    arquitetura.md          # só se surgir decisão que vale para 2+ features
    features/F01-<nome-curto>/
      spec.md
      contrato.md           # o que o avaliador exercita
      plano.md              # etapas
      avaliacoes/           # um relatório novo por avaliação, nunca editado
    entrega/                # relatório da verificação final, um por execução
```

A divisão é simples: em `docs/` fica o material do usuário, em `docs/sdd/` fica o que eu produzo. Os modelos de cada documento estão em `modelos/`, nesta pasta da skill.

**O `rascunho.txt` é a fonte original do usuário: só leia, nunca edite.** Tudo o que eu produzo vai para outros arquivos.

## Referências

Material detalhado de consulta fica em `docs/referencias/`, separado dos documentos do fluxo. Exemplos: documentação de uma API, payloads de exemplo, URLs por ambiente, status codes, formato de eventos, como obter acesso.

- **Citar, não copiar.** Spec, arquitetura e plano apontam para o arquivo (e a seção, quando der). Os documentos do fluxo ficam curtos, e o detalhe existe num lugar só.
- **Ler sob demanda.** Abra uma referência só quando a fase ou etapa precisar daquele detalhe, e de preferência só a parte necessária. É isso que evita carregar a documentação inteira a cada execução.
- **Material do usuário é só leitura,** como o rascunho. Referência que eu monto (por exemplo, o resumo de uma API descoberta no código) começa com uma linha dizendo de onde veio a informação.
- **Faltou referência?** Se a spec depende de um contrato que ninguém documentou (payload, status codes, formato de evento), peça ao usuário na rodada. É um fato que só ele tem.
- **Segredos nunca entram em arquivo.** Token, senha e chave não são gravados. A referência diz só onde obtê-los: nome da variável de ambiente, cofre ou responsável.

## Como começar

Argumentos desta execução: $ARGUMENTS

| Argumento | O que fazer |
|---|---|
| vazio | Ler `docs/sdd/ESTADO.md` e seguir o "Próximo". Sem `ESTADO.md`, começar pelo briefing |
| `briefing`, `prd`, `arquitetura` | Fase correspondente |
| `spec F01` | Spec e contrato daquela feature |
| `plano F01` | Plano em etapas daquela feature |
| `implementar F01` ou `implementar F01-T02` | Próxima etapa pronta da feature, ou a etapa citada |
| `avaliar F01` | Avaliação independente da feature contra o contrato (`fases/avaliar.md`) |
| `entregar` | Verificação final da entrega, depois do último merge (`fases/entregar.md`) |
| `status` | Mostrar o estado e as perguntas pendentes, sem mudar nada |

Texto depois da fase é foco ou restrição para esta execução (por exemplo `spec F01 priorizar os casos de erro`).

Antes de trabalhar numa fase, leia `fases/<fase>.md` e o modelo dela em `modelos/`. Leia só o que a fase pede como entrada, mais o `ESTADO.md`. Não precisa reconstruir a conversa anterior: os documentos aprovados carregam tudo o que a próxima fase usa.

Uma fase só começa se o documento de entrada estiver com `Status: aprovado`. Se não estiver, diga o que falta e ofereça terminar a fase anterior.

## Fluxos

| Fluxo | Caminho | Quando recomendar |
|---|---|---|
| Completo | rascunho → briefing → PRD → arquitetura (se proposta) → spec e contrato por feature → plano → implementação → avaliação → entrega | Sistema novo, várias features ou integração nova |
| Resumido | rascunho → briefing → spec e contrato → plano → implementação → avaliação → entrega | Mudança no que já existe, uma feature, sem integração nova |

A escolha é uma pergunta da primeira rodada do briefing, com a minha recomendação, e fica no `ESTADO.md`. Se no resumido aparecer uma segunda feature ou uma integração nova, proponha trocar para o completo.

## O loop de rodadas

É o coração da skill e vale para todas as fases de planejamento.

1. **Ler** a entrada da fase. Se o documento da fase já existe, continue dele: "Em aberto" e "Assumido" mostram onde parou.
2. **Escrever** o documento com o que já se sabe, seguindo o modelo.
3. **Classificar** cada ponto não resolvido:

   | Tipo | O que fazer |
   |---|---|
   | Fato que dá para descobrir (referências, código, documentação, ambiente) | Buscar sozinho, começando pelas referências citadas. Para busca ampla, use um subagente Explore e traga só a conclusão |
   | Coisa simples e fácil de reverter | Decidir e registrar em "Assumido" |
   | Ambiguidade, regra de negócio, escopo, contrato de integração, algo difícil de reverter | Perguntar na rodada |

   Assumir é permitido, assumir escondido não é: o usuário precisa ver e poder trocar cada suposição.

4. **Montar a rodada** com todas as perguntas que já dá para responder agora. Uma pergunta cuja resposta depende de outra ainda aberta espera a rodada seguinte, porque perguntar antes seria chutar o contexto dela.
5. **Gravar** as perguntas em "Em aberto" no documento e mostrá-las no chat. Gravar é o que permite retomar depois de um `/clear`.
6. **Integrar as respostas:** cada resposta vira texto no lugar certo do documento e a pergunta sai de "Em aberto". "Decide você" vira item de "Assumido" com o motivo. Reescreva a seção afetada: o documento descreve o estado atual, nunca a conversa.
7. **Repetir:** respostas novas destravam perguntas novas. O loop termina quando não sobra pergunta bloqueante e o "Pronto quando" do modelo está atendido.
8. **Atualizar o `ESTADO.md`** no fim de cada rodada.

Formato da rodada no chat:

```
Rodada 2 — spec F01 (2 perguntas)

P-04 [bloqueante] Quando o nome diverge do da Receita, o cadastro é atualizado?
  A) Não atualiza e marca para revisão · B) Atualiza mesmo assim
  Recomendo A: evita gravar dado possivelmente errado; a revisão é barata.

P-05 Qual log registrar quando o cliente não é encontrado?
  A) WARN com o id do cliente · B) INFO com o id do cliente
  Recomendo A: é situação inesperada que alguém deve olhar.

Assumido nesta rodada: A3 — timeout da consulta de cadastro = 5s.
Responda "sim" para aceitar todas as recomendações, ou por pergunta ("P-04: B").
```

- **Opções:** 2 por pergunta. Uma terceira só se o usuário pedir, ou se reduzir a duas for enganoso.
- **Bloqueante:** marque `[bloqueante]` quando a resposta muda escopo, comportamento ou a divisão em features ou etapas.
- **Recomendação:** sempre presente, com o motivo em uma linha. "Sim" aceita todas.

## Fechar uma fase

1. **Revisão de prontidão.** Chame um subagente (general-purpose) com o prompt de `revisao.md`. Ele lê o documento como se fosse fazer a próxima fase, sem poder falar com ninguém. É o teste mais barato de que o documento se sustenta sozinho.
2. **Separar o que voltar:**
   - o que já foi respondido: corrigir o texto;
   - o que é menor: registrar em "Assumido";
   - o que só o usuário decide: uma última rodada.
3. **Pedir aprovação explícita.** Com o "aprovado":
   - `Status: aprovado` no documento;
   - `ESTADO.md` atualizado;
   - indicar o próximo comando e sugerir `/clear` antes dele, porque o documento aprovado já carrega o que a próxima fase precisa.

## Exigências de entrega

Quando a fonte impõe artefatos, nomes ou critérios de entrega (um enunciado, um contrato com cliente), o briefing lista cada um em "Exigências de entrega", com a fase ou feature que vai atendê-lo. Toda fase lê essa seção e, ao fechar, confere as exigências que apontam para ela. O mínimo é o que a fonte exige; ir além entra só como proposta explícita, dizendo que não foi pedido, com custo e ganho.

## Avaliação independente

Quem implementou não avalia. Cada feature é avaliada contra o contrato por um subagente novo, de contexto vazio, em duas partes: o contrato (cada item com evidência, sem interpretar o gabarito) e uma rodada de contraprova (tentar quebrar fora do roteiro, guiada pelas regras e pelos critérios cross-feature). Cada avaliação gera um relatório novo, que não é editado depois de commitado. Detalhes em `fases/avaliar.md`.

## Git

Cada feature numa branch própria, integrada à `main` por PR. Commit, push e PR só com autorização do usuário; uma autorização pode valer para uma feature ou fase inteira, se ele disser.

## Regras dos documentos

- **Topo:** `Status` e `Pronto quando`. "Em aberto" e "Assumido" vêm logo depois. Ao criar o documento, ajuste o `Pronto quando` ao fluxo escolhido (ex.: "o PRD pode começar…" no completo), sem deixar as alternativas do modelo.
- **Uma informação, um lugar.** Documentos de baixo citam IDs (`CA-03`, `R07`, `D1`) em vez de copiar texto.
- **Criar uma vez, depois editar por seção.** O documento nasce do modelo numa única escrita. Depois disso, cada rodada altera só as seções afetadas, com edições pontuais; reescrever o arquivo inteiro gasta tokens e arrisca perder trechos.
- **Estado atual.** Reescrever o conteúdo da seção, nunca acrescentar histórico, datas ou "na rodada X". Notas e decisões guardam a conclusão, não o caminho até ela.
- **Sem enchimento.** Seção sem conteúdo real fica vazia em vez de ganhar texto para parecer completa.
- **Tamanho como guia.** Spec acima de ~300 linhas ou matriz acima de ~15 linhas é sinal para propor divisão, explicando por quê. Quem decide é o usuário.
- **Congelar ao concluir.** Quando a feature fica `concluída` (o relatório mais recente aprova tudo), a spec ganha `Status: implementado` e não é mais atualizada; o comportamento passa a ser garantido pelos testes. Mudança depois disso é planejamento novo (uma spec nova que cita a antiga), e não edição da antiga.
- **Contrato muda só com aprovação.** Depois de aprovado, o contrato só muda com o "sim" do usuário, e a mudança vale para as avaliações seguintes. Depois de uma reprovação, só se o item contradiz outro item, os pré-requisitos ou a fonte, nunca para o código passar.
- **Relatório é imutável.** Nunca edite um relatório de avaliação; nova avaliação, relatório novo.

## Arquitetura sob demanda

O `arquitetura.md` não é uma fase fixa. Proponha criá-lo ao fechar o PRD ou durante uma spec, ou adicionar a ele, quando aparecer uma decisão técnica que vale para duas ou mais features: stack, integração compartilhada, padrão de log, métrica, erro ou reprocessamento. Se uma decisão do desenho técnico de uma spec passar a valer para outra feature, ela sobe para a arquitetura e a spec passa a citá-la. Detalhes em `fases/arquitetura.md`.

## IDs

| Prefixo | O que é | Onde nasce |
|---|---|---|
| `P-01` | Pergunta em aberto | Qualquer documento |
| `A1` | Item assumido | Qualquer documento |
| `E01` | Exigência de entrega | Briefing |
| `R01` | Regra numerada pela própria fonte | Fonte (citada, nunca copiada) |
| `CA-01` | Critério de aceite de uma feature | PRD |
| `CX-01` | Critério cross-feature (uma dependência do grafo) | PRD |
| `RN-01` | Regra nova, que a fonte não traz | PRD, ou spec se for só daquela feature |
| `RNF-01` | Requisito não funcional | PRD |
| `D1` | Decisão de arquitetura | Arquitetura |
| `J1` | Jornada ponta a ponta de um ator | PRD |
| `F01` | Feature | PRD (no resumido, a única feature é F01) |
| `M1` | Linha da matriz de decisão | Spec |
| `C01` | Item do contrato | Contrato |
| `T01` | Etapa | Plano da feature |

Fora do próprio documento, use o prefixo da feature: `F01-M3`, `F01-C02`, `F01-T02`.

## ESTADO.md

Segue `modelos/ESTADO.md`: poucas linhas, sempre o estado atual. Atualize no fim de cada rodada, fase, etapa ou avaliação. A tabela de features (status e relatório mais recente de cada uma) é o arquivo de estado do projeto e precisa bater com a realidade. Ao ser chamado sem argumento, ele é a primeira e muitas vezes a única coisa que preciso ler para saber o próximo passo. Na wave paralela, ele só é atualizado na `main`; nas worktrees, o estado da feature fica no plano dela, e o `/sdd` é chamado sempre com argumento (`fases/implementar.md`).
