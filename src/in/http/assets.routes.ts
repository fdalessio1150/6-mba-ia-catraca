import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

/** The scripts of browser/, for everyone. Outside the pages, so that a script does not look for a session. */
export function registerAssets(server: FastifyInstance): void {
  void server.register(fastifyStatic, {
    root: fileURLToPath(new URL('./browser', import.meta.url)),
    prefix: '/assets/',
    // One route for each file. Any other address reaches the "not found" of the pages.
    wildcard: false,
    index: false,
    decorateReply: false,
  });
}
