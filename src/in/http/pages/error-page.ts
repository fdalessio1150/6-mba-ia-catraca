import { readFileSync } from 'node:fs';
import ejs from 'ejs';
import type { FastifyReply } from 'fastify';
import type { Role } from '@/app/accounts/account.js';
import { AppError, ContentionError, type ErrorCategory } from '@/app/shared/errors.js';
import type { Viewer } from '@/in/http/pages/viewer.js';

const notFoundMessage = 'Página não encontrada.';
/** A15 of the spec of F04. */
export const contentionMessage = 'Muita gente comprando este evento agora. Tente de novo em instantes.';
const failureMessage = 'Não foi possível concluir. Tente de novo.';
const foreignOriginMessage = 'Envio recusado: o formulário não veio de uma página da Catraca.';
const wrongRoleMessages: Readonly<Record<Role, string>> = {
  organizer: 'Esta área é só para organizadores.',
  participant: 'Esta área é só para participantes.',
};

function compileView(file: string): ejs.TemplateFunction {
  return ejs.compile(readFileSync(new URL(`../views/${file}`, import.meta.url), 'utf8'));
}

// Compiled here, and not by `reply.view`: Fastify refuses a malformed address before any plugin runs.
const layout = compileView('layout.ejs');
const errorView = compileView('error.ejs');

export function renderErrorPage(message: string, viewer: Viewer): string {
  return layout({ title: message.replace(/\.$/, ''), viewer, body: errorView({ message }) });
}

function sendErrorPage(reply: FastifyReply, status: number, message: string): FastifyReply {
  return reply
    .code(status)
    .header('Cache-Control', 'no-store')
    .type('text/html; charset=utf-8')
    .send(renderErrorPage(message, reply.locals?.viewer ?? { kind: 'unknown' }));
}

export function sendNotFoundPage(reply: FastifyReply, status: 400 | 404 = 404): void {
  sendErrorPage(reply, status, notFoundMessage);
}

/** `role` is the one that the area is for. */
export function sendWrongRolePage(reply: FastifyReply, role: Role): FastifyReply {
  return sendErrorPage(reply, 403, wrongRoleMessages[role]);
}

/** Sent before the session is read, so the header has only the name of the product. */
export function sendForeignOriginPage(reply: FastifyReply): FastifyReply {
  return sendErrorPage(reply, 403, foreignOriginMessage);
}

/** What the page says of a failure; the status is `errorStatus`. */
export function errorMessage(error: unknown): string {
  if (error instanceof ContentionError) {
    return contentionMessage;
  }
  return errorStatus(error) === 404 ? notFoundMessage : failureMessage;
}

export function sendFailurePage(reply: FastifyReply, error: unknown): void {
  sendErrorPage(reply, errorStatus(error), errorMessage(error));
}

const statusByCategory: Readonly<Record<ErrorCategory, number>> = {
  conflict: 422,
  // Passes by itself, and nothing in the form is wrong: not a 422.
  contention: 503,
  'not-found': 404,
  'rule-violated': 422,
};

/** Besides what a use case refuses, only an error of Fastify itself, such as a body too large, is not a 500. */
export function errorStatus(error: unknown): number {
  if (error instanceof AppError) {
    return statusByCategory[error.category];
  }
  // The deadline of the request, which the Unit of Work enforces (requestDeadline), answers as Fastify's own does.
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 503;
  }
  if (error instanceof Error && 'code' in error && 'statusCode' in error) {
    const { code, statusCode } = error;
    if (typeof code === 'string' && code.startsWith('FST_') && typeof statusCode === 'number') {
      return statusCode;
    }
  }
  return 500;
}
