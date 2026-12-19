# Catraca — guia dos agentes

MVP de venda de ingressos para eventos pequenos: vitrine, gestão de eventos e API de parceiros. Construído por agentes, com spec, contrato e avaliação independente por feature. Como rodar e por que cada decisão foi tomada: `README.md`.

## Comandos

Rodam na raiz do checkout. Precisam de Docker (Compose 2.20 ou mais novo), Git e Node.js 22.13 ou mais novo.

| Comando | O que faz |
|---|---|
| `npm run up` | Sobe o produto em `http://localhost:8081`: imagem, banco, migração, dados iniciais e app. Rodar de novo recria só o que mudou |
| `npm run down` | Derruba o produto e os gates deste checkout; os dados ficam |
| `npm run down -- --wipe-data` | O mesmo, apagando os dados e as imagens deste checkout |
| `npm run gates` | Verificadores e todos os testes, num ambiente próprio que ele sobe e derruba; não mexe no produto no ar |
| `npm run compose -- <args>` | `docker compose` no projeto do produto deste checkout |

- Comandos iguais no mesmo checkout esperam um pelo outro, e o `npm run down` espera os dois: o aviso "Esperando outro comando" não é erro.
- Suba só pelo `npm run up`: o `docker compose up` direto pula a migração.
- Para ler a saída do compose, use `npm run -s compose -- …`; sem o `-s`, o npm põe o cabeçalho dele na saída.
  - SQL no banco do produto: `npm run -s compose -- exec -T db psql -U catraca -d catraca -tAc "select 1"`
  - Logs: `npm run -s compose -- logs app`
  - Parar e voltar o app: `npm run compose -- stop app` e `npm run compose -- start app`
- Testes que não precisam do ambiente, depois de um `npm ci`: `npx vitest run src tests/architecture tests/scripts`.

### Quando os gates falham

A saída diz o que falhou e o caminho do log dos containers, em `logs/gates/`. O volume do banco fica até os próximos gates, que o descartam. Para abri-lo:

```bash
P=$(npm run -s compose -- config | sed -n 's/^name: //p')
docker run -d --rm --name catraca-investiga -v "$P-gates_pgdata:/var/lib/postgresql/data" postgres:17-alpine
docker exec -it catraca-investiga psql -U catraca -d catraca
docker stop catraca-investiga   # antes dos próximos gates, que apagam o volume
```

### Mais de um checkout (worktrees)

- Containers, banco e imagem são separados por checkout; só a porta do produto disputa. Em cada worktree, `export CATRACA_PORT=<porta livre>` antes dos comandos. Os gates escolhem as portas sozinhos.
- Antes de remover, renomear ou mover a pasta, rode `npm run down -- --wipe-data` nela: o nome do projeto vem do caminho, e o ambiente antigo ficaria para trás.

## Mapa dos artefatos

| Onde | O que é |
|---|---|
| `AGENTS.md` | Este guia; o `CLAUDE.md` aponta para ele |
| `README.md` | Como rodar, endereços, credenciais das contas iniciais e decisões |
| `docs/rascunho.txt` | O enunciado: regras R01–R13, contrato da API de parceiros, gateway simulado e fluxo do avaliador |
| `docs/sdd/ESTADO.md` | Status de cada feature, relatório mais recente e próximo passo |
| `docs/sdd/briefing.md` | Problema, escopo e exigências de entrega |
| `docs/sdd/prd.md` | Features, dependências, waves e critérios de aceite |
| `docs/sdd/arquitetura.md` | Decisões e padrões que valem para todas as features |
| `docs/sdd/features/` | Uma pasta por feature: `spec.md`, `contrato.md`, `plano.md` e os relatórios, em `avaliacoes/` |
| `.claude/skills/sdd/` | A skill do fluxo (`/sdd`) |

## Onde fica o código

As dependências apontam para `app`. Detalhes e nomes dos arquivos: `docs/sdd/arquitetura.md`, "Organização".

| Pasta | O que tem |
|---|---|
| `src/app/<contexto>/` | Regras, casos de uso e portas, sem HTTP, framework ou SQL |
| `src/in/` | Entradas (`http/`, `worker/`): convertem o pedido, chamam o caso de uso e convertem a resposta |
| `src/in/http/browser/` | Scripts de tela, servidos em `/assets/`, com `tsconfig.json` próprio. A conta, sem nada do navegador, fica em `masks/`, com teste unitário |
| `src/out/` | Saídas (`postgres/`, `gateway/`): implementam as portas |
| `src/main.ts`, `src/migrate.ts` | Os únicos que montam as peças, por construtor |
| `src/env.ts` | O único que lê `process.env` |
| `db/migrations/` | SQL, em `AAAAMMDDhhmmss_<nome>.sql` |
| `scripts/` | Os comandos acima, só com módulos do Node. Mudou uma função exportada do `lib.mjs`, mude também o `lib.d.mts` |
| `src/**/*.spec.ts` | Testes unitários, ao lado do arquivo testado |
| `tests/feature/` | Testes pela borda HTTP, contra o ambiente dos gates |
| `tests/db/` | Testes que precisam do banco, sem passar pelo HTTP |
| `tests/restart/` | Testes que param ou sobem containers; rodam sozinhos, no fim, e deixam tudo no ar |
| `tests/_shared/` | Endereço do ambiente, cliente do banco e falsos |

## Regras do projeto

**Fluxo**
- O trabalho segue o `/sdd`; o próximo passo está em `docs/sdd/ESTADO.md`. Cada feature numa branch própria, integrada à `main` por PR, com os gates passando antes.
- `docs/rascunho.txt` é só leitura. Relatório de avaliação commitado nunca é editado.
- Quem implementou uma feature não a avalia.

**Idioma**
- Em inglês: código, URLs, tabelas e colunas, logs e variáveis de ambiente. Em português: textos da tela, documentos e mensagens de commit.
- As mensagens fixas e o contrato da API ficam exatamente como no rascunho.

**Testes e verificadores**
- Teste e assert existentes não se removem nem se afrouxam para os gates passarem. Comportamento que muda vem de uma spec nova.
- A configuração dos verificadores (ESLint, dependency-cruiser, knip, `tsconfig`) também não se afrouxa, nem com `eslint-disable`, `@ts-ignore` ou `@ts-expect-error`. Se o verificador parece errado, pare e pergunte.
- Regra nova em verificador: viole-a de propósito num clone descartável e veja o gate reprovar; regra mal configurada passa calada.
- Cada teste cria os próprios dados e apaga só o que criou; não conta com banco limpo nem com a ordem dos testes.
- A correção de um item reprovado pelo avaliador vem com um teste que falhava antes dela.

**Código e banco**
- Migração já aplicada não se edita, renomeia nem apaga: mudança é outra migração. O `npm run up` recusa a que mudou ou sumiu, inclusive ao voltar para uma branch que não a tem; aí, `npm run down -- --wipe-data`.
- Migração não leva `begin`, `commit`, `rollback` nem `create index concurrently`: cada arquivo já roda numa transação, desfeita inteira se algo falhar.
- `catch` só com `instanceof` da classe esperada, relançando o resto.
- Segredo, cartão e senha nunca vão para log ou arquivo. Erro só vai para o log pelo `describeError` (`src/describe-error.ts`); no log do Fastify, ele já é aplicado à chave `err`.
- Nada de arquivo temporário na raiz do projeto.

## Skills

As da tabela são de terceiros e não ficam no repositório: se estiverem instaladas, carregue a skill antes do trabalho; sem elas, valem a arquitetura e este guia. Onde uma skill contradiz a arquitetura, vale a arquitetura; as exceções conhecidas estão em `docs/sdd/arquitetura.md`, "Skills".

| Trabalho | Skill |
|---|---|
| Rotas, hooks, validação e logs do Fastify | `fastify` |
| Node em geral: erros, streams, desligamento | `node` |
| Tipos difíceis do TypeScript | `typescript-magician` |
| SQL, migrações, índices, travas e transações | `supabase-postgres-best-practices` |
| Telas e formulários | `ui-ux-pro-max` |
