# F01 — <nome>

**Status:** em planejamento | aprovado | implementado
> **Pronto quando:** nenhuma célula da matriz tem "?"; todo CA e CX citado em "Cobre" aparece em alguma linha da matriz; todo item de "Provê" e "Consome" tem interface em "Interfaces"; o contrato da feature está pronto; nenhuma pergunta bloqueante em aberto.

## Em aberto

## Assumido

## Contexto
- **Cobre:** <no completo: CAs da feature, CXs atribuídos a ela, regras citadas (R.., RN..); no resumido: "briefing.md">
- **Provê:** <cada item da linha da feature no PRD → onde fica (rota, tabela, caso de uso) → quem consome; "—" se nada>
- **Consome:** <cada item → a interface do provedor que vai usar, citando a spec dele; "—" se nada>
- **Jornadas:** <passos que esta feature cobre, ex.: J1.3–4; "—" no resumido>
- **Contrato:** `contrato.md` nesta pasta
- **Referências:** <ex.: `docs/referencias/api-cadastro/` (payloads, status codes); "nenhuma">

## Fluxo
<!-- Entrada → processamento → saída, em passos numerados, como você explicaria o que precisa ser feito. Aqui vale termo técnico (rota, tela, evento, tabela, job). Desvios como 2a, 2b. -->
- **Entrada:** <de onde vem o dado: tela, rota, evento, agendamento>
- **Saída:** <o que devolve, grava, publica ou mostra>
1. 
2. 
   2a. 

## Matriz de decisão
<!-- Uma linha por combinação de situação e respostas que leva a um resultado diferente. "?" = pergunta em aberto. Colunas adaptáveis à feature; uma coluna "Métrica / log" só quando a feature tem processamento que precisa ser acompanhado. -->

| # | Situação | <Consulta A> | <Consulta B> | Ação | Resultado |
|---|---|---|---|---|---|
| M1 | | | | | |

Cada linha é um caso de teste.

## Regras desta feature
<!-- Só as que não estão no PRD. -->

| ID | Regra | Exemplo |
|---|---|---|
| RN-xx | | |

## Decisões técnicas
<!-- Componentes, interfaces e dados só desta feature, com o porquê das escolhas que não são óbvias. O que vale para várias features está em arquitetura.md e é citado pelo ID (D1). -->

### Interfaces
<!-- Rotas, telas, formulários, payloads e mensagens que esta feature cria ou muda: quem pode chamar (visitante, participante, organizador dono, parceiro com chave) e a resposta para quem não pode; entrada, saída e erros com status. Exemplo de payload só quando ajuda; o contrato da API de parceiros cita o rascunho. -->

### Dados
<!-- Tabelas, colunas, tipos, restrições e índices que esta feature cria ou muda, e as migrações. -->
