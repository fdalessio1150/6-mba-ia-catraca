import type { FastifyReply, FastifyRequest } from 'fastify';
import { defaultDestination } from '@/in/http/pages/destination.js';

export class MyEventsHandler {
  /** The address of the area has no page of its own. */
  readonly redirect = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.redirect(defaultDestination('organizer'), 303);

  /** Provisional page, with its content in F03. */
  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.view('my-events.ejs', { title: 'Meus eventos' });
}
