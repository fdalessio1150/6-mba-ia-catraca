# Fase: entregar

- **Entrada:** `docs/sdd/briefing.md` ("Exigências de entrega"), `docs/sdd/ESTADO.md`, o README e a fonte, só nos trechos que as exigências citam (o roteiro de verificação final, se a fonte tiver um, e o que ela pede do entregável)
- **Saída:** um relatório novo em `docs/sdd/entrega/<AAAA-MM-DD-HHMMSS>-<commit curto>.md`, com uma linha por verificação e a evidência; e, se tudo passou, a entrega pronta
- **Quando:** depois do último merge na `main`, com todas as features `concluída`

## Por que assim

As features podem estar aprovadas, uma a uma, e a entrega ainda falhar onde elas se encontram, ou num artefato que nenhuma feature é dona: README, estado, PRs, repositório. A verificação final olha o todo, como quem recebe a entrega vai olhar.

## Verificações

Todas na `main`, a partir de um clone novo numa pasta vazia, no commit da entrega (`git rev-parse HEAD` como primeira evidência). O roteiro roda por um subagente novo, de contexto vazio, como na avaliação de feature (`fases/avaliar.md`), lendo só o README, o AGENTS.md e a fonte.

1. **Roteiro de verificação da fonte**, se houver: no modo padrão, cada passo conferido contra o texto da fonte; se a arquitetura o transformou em script, pelo script, e o texto continua sendo o gabarito. Passos de concorrência rodam várias vezes, com dados novos.
2. **Artefatos:** cada caminho do mapa do README existe; o histórico de cada relatório de avaliação mostra que ele não foi alterado depois do commit; os PRs pedidos estão visíveis, com o que a fonte exige deles.
3. **ESTADO.md:** toda feature `concluída`; cada caminho de relatório existe (`ls`), é o mais recente da pasta e tem veredito aprovado.
4. **README:** cada seção que as exigências pedem, com os comandos e valores que o roteiro usou.
5. **Exigências de entrega:** cada uma do briefing, com a evidência.
6. **Repositório:** no estado que a fonte pede (visibilidade, branch). Mudar a visibilidade é ação do usuário: peça a ele.

## Depois

- Algo falhou: vira correção na feature dona (etapa no plano dela, nova avaliação) ou no artefato, e a entrega roda de novo inteira. O relatório de entrega não é editado.
- Tudo passou: commit do relatório, com autorização do usuário, e `ESTADO.md` com a fase `entregue`.
