import type { FastifyReply, FastifyRequest } from 'fastify';

const page = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Catraca</title>
  </head>
  <body>
    <h1>Catraca</h1>
    <p>Em breve, os eventos à venda aparecem aqui.</p>
  </body>
</html>
`;

/** Provisional page, replaced by the showcase of F05. */
export class HomeHandler {
  readonly handle = (_request: FastifyRequest, reply: FastifyReply): void => {
    void reply.type('text/html; charset=utf-8').send(page);
  };
}
