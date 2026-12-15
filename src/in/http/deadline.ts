import type { FastifyRequest } from 'fastify';

/**
 * The deadline of the request, for the Unit of Work to undo what the request did if it ended (spec of F04, "Prazo do
 * pedido"): a signal that aborts, with a `TimeoutError`, when the time of the route ends. `undefined` if the route has
 * none.
 *
 * Not `request.signal`: Fastify aborts it as soon as the body is read, and cancels the timer of `handlerTimeout` with it,
 * so a POST would have no deadline at all (found with Fastify 5.12.9 and Node 22; tested in deadline.spec.ts).
 */
export function requestDeadline(request: FastifyRequest): AbortSignal | undefined {
  const timeoutMs = request.routeOptions.handlerTimeout;
  return timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : undefined;
}
