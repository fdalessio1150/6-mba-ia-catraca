# Plano — F08 Painel do evento

**Status:** aprovado
> **Pronto quando:** toda linha da matriz, todo item do contrato e todo pré-requisito que a feature produz estão em alguma etapa, e cada etapa cabe numa sessão.

## Em aberto

## Assumido

- A1: A coluna "Contrato" traz o item na etapa em que ele passa por inteiro. Nenhum pré-requisito do contrato é novo: contas, sessões e funções usam o que F01 a F07 já entregam.
- A2: Os gates rodam no fim de toda etapa. A M16 e o item "Gates" ficam na T01, onde nascem os testes de `tests/feature/dashboard/`.
- A3: A T01 escreve a consulta inteira, com os seis números: é um `select` só, e parti-lo entre etapas criaria código provisório. Por isso os testes da T02 e da T03 podem passar de primeira. Para saber que eles pegam o erro, cada número é quebrado de propósito uma vez na consulta, sem commit, e o teste dele precisa falhar (ex.: somar o preço atual do evento, contar o estornado em Check-ins).
- A4: O `<dd>` de cada número do painel leva uma classe, `<dd class="number">`. Os testes da F03 à F07 procuram `<dd>50</dd>` na página de gestão para conferir a lotação; um `<dd>` sem classe no painel, com o mesmo valor em Vagas disponíveis, faria esses testes passarem mesmo com a lotação errada.
- A5: Sem wave paralela: a F08 é a única da wave 7, no checkout principal, com a porta padrão.
- A6: Autorizados para a F08: o commit deste plano na `main`, a branch e um commit por etapa. Push e PR dependem do usuário.

## Etapas

- **Branch:** `feat/F08-painel-evento` (wave 7)
- **Parte de:** `main` com F01 a F07 concluídas

| ID | Entrega | Matriz | Contrato | Depende de | Status |
|---|---|---|---|---|---|
| T01 | O painel na página de gestão, em qualquer status: `salesOf` no `TicketRepository`, no `ticket.pg.ts` (com a condição de vaga ocupada numa constante, usada também por `occupiedSeats`) e no falso; `app/dashboard/` com `dashboard.ts`, `get-dashboard.usecase.ts` e o `.dto.ts` irmão, com unitários; `ManageEventPage` no lugar de `sendManageEventPage` e `sendCancelledRefusal`, recebida pelos cinco handlers, e o `manage-event.handler.spec.ts` montando-a com os mesmos asserts; `dashboard.model.ts`, com unitário, e `dashboard.ejs` entre o check-in e a edição (A4); o bloco do Painel no `main.ts`; `tests/_shared/dashboard.ts`, que lê os seis números de uma página; primeiros testes em `tests/feature/dashboard/` | M1, M2, M3, M9, M16 | Gates, C01, C02, C03 | — | feita |
| T02 | Os números acompanham cada operação, provado por HTTP: mudança de preço e de lotação, pendente comprado antes da mudança, vitrine e API juntas, check-in, cancelamento, evento já começado, 30 compras simultâneas, e o painel nas recusas com 422 das cinco operações da gestão (A3) | M4, M5, M6, M7, M8, M10, M11, M12 | C04, C05, C06, C07, C08, C09, C10, C11 | T01 | a fazer |
| T03 | Acesso e disputa: outro organizador 404, participante 403 e visitante para a entrada, sem nome nem número; 5 rodadas abrindo a página durante compras e o cancelamento, com a conta fechando em toda resposta, e ao menos uma leitura com vendas antes do cancelamento e uma depois, para o teste não passar sem ter visto a mudança | M13, M14, M15 | C12, C13, C14 | T01 | a fazer |

## Notas

- `dashboardNumbers(page)`, em `tests/_shared/dashboard.ts`, devolve os seis números como texto, pelo rótulo; `undefined` se a página não tem painel, e erro se faltar um número ou a ordem mudar. `noSales` traz os cinco zeros, para somar só `Vagas disponíveis`.
- O final 0003 só é respondido depois de 3 s nos gates: comprado por último, ainda está pendente quando a página abre.
