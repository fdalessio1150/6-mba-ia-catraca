import { readFileSync } from 'node:fs';
import ejs from 'ejs';
import type { FastifyReply } from 'fastify';
import type { Viewer } from '@/in/http/pages/viewer.js';

const notFoundMessage = 'Página não encontrada.';
const failureMessage = 'Não foi possível concluir. Tente de novo.';

function compileView(file: string): ejs.TemplateFunction {
  return ejs.compile(readFileSync(new URL(`../views/${file}`, import.meta.url), 'utf8'));
}

// Compiled here, and not by `reply.view`: Fastify refuses a malformed address before any plugin runs.
const layout = compileView('layout.ejs');
const errorView = compileView('error.ejs');

export function renderErrorPage(message: string, viewer: Viewer): string {
  return layout({ title: message.replace(/\.$/, ''), viewer, body: errorView({ message }) });
}

function sendErrorPage(reply: FastifyReply, status: number, message: string): void {
  void reply
    .code(status)
    .header('Cache-Control', 'no-store')
    .type('text/html; charset=utf-8')
    .send(renderErrorPage(message, reply.locals?.viewer ?? { kind: 'unknown' }));
}

export function sendNotFoundPage(reply: FastifyReply, status: 400 | 404 = 404): void {
  sendErrorPage(reply, status, notFoundMessage);
}

export function sendFailurePage(reply: FastifyReply, status: number): void {
  sendErrorPage(reply, status, failureMessage);
}

/** Only an error of Fastify itself, such as a body too large, chooses its status. */
export function errorStatus(error: unknown): number {
  if (error instanceof Error && 'code' in error && 'statusCode' in error) {
    const { code, statusCode } = error;
    if (typeof code === 'string' && code.startsWith('FST_') && typeof statusCode === 'number') {
      return statusCode;
    }
  }
  return 500;
}
