import { createHash, timingSafeEqual } from 'node:crypto';

function digest(text: string): Buffer {
  return createHash('sha256').update(text).digest();
}

/**
 * `sent` is the header as Fastify reads it: a header sent twice is joined, so it never equals a key. The digests have the
 * same size whatever was sent, so the time does not tell how much of the key was right.
 */
export function isPartnerKey(sent: string | undefined, expected: string): boolean {
  return timingSafeEqual(digest(sent ?? ''), digest(expected)) && sent !== undefined && sent !== '';
}

/** The header `X-Api-Key` of a request is the key: present once, and equal to the configured one (A1 of the spec of F04). */
export function hasPartnerKey(headers: Readonly<Record<string, unknown>>, expected: string): boolean {
  const sent = headers['x-api-key'];
  return isPartnerKey(typeof sent === 'string' ? sent : undefined, expected);
}

/** `/api` and what is under it, in the raw address, which may be malformed. Fastify tells `/API` apart, so it is not (A21). */
export function isApiAddress(url: string): boolean {
  const path = url.split('?', 1)[0];
  return path === '/api' || path?.startsWith('/api/') === true;
}
