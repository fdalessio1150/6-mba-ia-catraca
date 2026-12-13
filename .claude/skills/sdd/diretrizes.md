# Diretrizes de engenharia

Estas diretrizes são a forma de trabalhar do usuário. São linhas de raciocínio, não tecnologia, e funcionam como **sugestão, não como regra**. A arquitetura (ou a spec, quando não há arquitetura) decide, para cada uma, se ela se aplica ao projeto e como vira um padrão concreto, e diz o porquê. O que a fonte exige prevalece sempre.

Cada diretriz traz a ideia, onde ela serve e o que fazer onde não serve.

## Convenções de interface

**Ideia:** toda interface tem entrada e saída definidas e segue um estilo único: os mesmos nomes, tipos e formatos em todo o projeto. Não é preciso escrever o documento formal (YAML, schemas); o que importa é seguir as convenções.

**Onde serve:** API HTTP baseada em recursos, interna ou externa. Aqui as referências são as convenções de design REST (as que guias como o do Google e o do Zalando seguem) e o OpenAPI como forma de descrever:
- recurso no plural;
- nada de verbo na URL (uma ação vira recurso, ex.: `POST /events/{id}/cancellation`);
- um só estilo de nome de campo;
- tipos e formatos consistentes (dinheiro, data, ID);
- um formato único de erro.

Se a fonte fixa um contrato, as convenções dele valem para o projeto todo, em vez de começar um estilo novo.

**Onde não serve, e o que fazer:**
- GraphQL, gRPC ou mensageria: siga as convenções próprias de cada um (para eventos, o AsyncAPI). A ideia de entrada e saída explícitas e estilo único continua valendo.
- CLI ou biblioteca: a interface são os comandos, as opções ou as funções públicas. Valem os nomes consistentes e as saídas e erros previsíveis.

## Responsabilidades

**Ideia:** cada parte tem uma responsabilidade clara, e cada regra de negócio mora num lugar só, com quem é dono dela. É DDD como linha de raciocínio, não modelagem tática completa.

**Onde serve:** praticamente qualquer projeto.

**Onde não serve, e o que fazer:** quando o domínio é complexo (muitas regras que se cruzam, linguagem própria do negócio), vale aprofundar o DDD: contextos delimitados, agregados que protegem invariantes, linguagem do domínio nos nomes. Isso só entra se a regra que ele protege existir de verdade.

## Organização

**Ideia:** separar no mínimo três partes:
- **entrada:** o que recebe pedidos (telas, rotas, consumidores de fila);
- **saída:** o que fala com fora (banco, gateway, fila, serviços externos);
- **aplicação:** as regras de negócio, sem depender da entrada nem da saída.

Dentro disso, a organização é flexível e simples. É a hexagonal simplificada: nada de camadas nem abstrações que ninguém usa.

**Onde serve:** serviço com regra de negócio e entrada e saída externas.

**Onde não serve, e o que fazer:**
- Script, CRUD sem regra ou pipeline de dados: uma organização por etapa ou por recurso basta. A separação in/out/app só criaria indireção.
- Front-end: siga a estrutura do framework e separe a tela do estado e das chamadas externas.
- Framework que impõe estrutura: siga o framework e aplique a separação só onde houver regra de negócio.
- Porta e adaptador só onde existe fronteira externa real ou mais de uma implementação (ex.: um serviço simulado e o real).

## Operação

**Ideia:** twelve-factor no que for relevante:
- configuração por variável de ambiente;
- serviços de apoio (banco, fila) ligados por configuração;
- paridade entre ambientes via containers;
- processos descartáveis;
- logs na saída padrão;
- seed e migração como processos administrativos que podem rodar de novo sem erro.

**Onde serve:** serviço que roda em servidor ou container.

**Onde não serve, e o que fazer:**
- Biblioteca, CLI, app mobile ou desktop: valem só a configuração fora do código e o segredo fora do repositório.
- Sem deploy no escopo: os fatores de build, release, escala e porta ficam de fora.

## Testes

**Ideia:** pirâmide de testes:
- **base:** testes unitários das regras da aplicação;
- **meio:** testes de componente por contexto, feitos pela borda (entrada e saída), não pelas classes internas;
- **topo:** testes e2e dos fluxos ponta a ponta, com tudo no ar.

Quando o e2e roda a stack inteira pela interface real (ex.: HTTP), o teste de integração vira uma camada opcional: não é descartado, e entra onde o e2e não alcança ou fica caro. Atrasos simulados (ex.: de um gateway) ficam configuráveis no ambiente de testes, desde que o modo padrão siga a fonte.

**Onde serve:** projeto com regra de negócio própria.

**Onde não serve, e o que fazer:**
- Pouca regra e muita integração (orquestra serviços, CRUD): o peso vai para os testes de componente e de integração, num formato de troféu ou de favo de mel, e os unitários ficam só onde há lógica.
- e2e lento ou instável (depende de terceiro, demora minutos): mantenha os testes de integração e deixe poucos e2e, só nos fluxos críticos.
- Front-end: os testes de componente da tela fazem o papel principal.

## Processamento observável

**Ideia:** nada de caixa-preta. Quando uma entrada passa por várias peças (fila, worker, sistema externo), o planejamento prevê como ver o estado de cada etapa. Assim, o teste e o avaliador conseguem dizer onde algo parou, e não só que o resultado final veio errado.

**Onde serve:** fluxo com várias etapas ou assíncrono.

**Como aplicar, em ordem de preferência:**
1. O estado aparece no próprio domínio (ex.: o status de um pedido).
2. Logs com um identificador que acompanha a entrada de ponta a ponta.
3. Métricas por etapa: quantos itens estão em cada estado e quanto cada etapa demora.
4. Uma rota de inspeção, só onde o domínio não mostra o estado (ex.: uma resposta que chegou e foi ignorada de propósito), ligada por configuração e desligada fora do ambiente de testes.

**Onde não serve:** fluxo síncrono simples, em que a resposta já mostra o resultado.
