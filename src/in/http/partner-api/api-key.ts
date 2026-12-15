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
