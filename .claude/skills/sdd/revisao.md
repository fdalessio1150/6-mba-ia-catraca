# Prompt da revisão de prontidão

Usado no fechamento de cada fase. Chame um subagente general-purpose com o texto abaixo, preenchendo os campos entre `<>`.

```
Você vai executar a fase <próxima fase> de um projeto, partindo do documento <caminho do documento>. Esse documento é tudo o que você tem: não vai poder falar com quem o escreveu.
<Se a próxima fase usar outros documentos, liste aqui os caminhos para ler também.>

Antes, confira cada item do "Pronto quando" no topo do documento e aponte os que não estão atendidos, com o trecho que falta.

Depois, liste só as perguntas que você ainda precisaria ver respondidas para fazer essa fase bem: pontos em que teria que adivinhar e um palpite errado mudaria o resultado. Para cada uma, diga a pergunta e o que muda conforme a resposta. Ordene da mais importante para a menos.

Não liste:
- o que está na seção "Assumido" (são decisões registradas), a não ser que uma delas pareça arriscada; nesse caso, aponte o risco;
- o que o documento deixa explicitamente para uma fase seguinte;
- detalhes de redação.

Se nada importante faltar, responda apenas: "nada importante".
```

Próxima fase e entradas extras, por documento:

| Documento revisado | Próxima fase | Ler também |
|---|---|---|
| `briefing.md` | PRD (completo) ou spec da F01 (resumido) | — |
| `prd.md` | arquitetura ou spec da primeira feature | `arquitetura.md`, se existir |
| `arquitetura.md` | spec da primeira feature | `prd.md` |
| `features/Fnn/spec.md` + `contrato.md` | plano e implementação; para o contrato, avaliar sem ver o código, simulando a "Ordem", se houver, e conferindo os itens de cada CA contra o texto da fonte | linha da feature e critérios no `prd.md`; `arquitetura.md`, se existir |
| `features/Fnn/plano.md` | implementação da primeira etapa | `spec.md` e `contrato.md` da feature |

Passe só o documento revisado e o que a coluna "Ler também" lista. Não passe modelos nem instruções de fase: o "Pronto quando" do próprio documento já diz o que conferir. A fonte (ex.: `docs/rascunho.txt`) o revisor abre só no trecho que o documento cita, e só se precisar. Isso mantém a revisão barata.

Se o briefing tem "Exigências de entrega", passe também essa seção e peça para conferir as exigências que apontam para a fase revisada.
