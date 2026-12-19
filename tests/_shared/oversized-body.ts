import { request } from 'node:http';
import { webUrl } from './stack.js';

/** The limit of Fastify for a body, 1 MiB, which the product does not change. */
const bodyLimit = 1024 * 1024;

const answerDeadlineMs = 5_000;

/**
 * A POST that declares a body one byte above the limit and waits for the answer without sending it. The server refuses it
 * by the declared length and closes the connection, so whoever is still sending may get an EPIPE instead of the answer.
 * A server that accepted the length would wait for the body, and the deadline fails the test.
 */
export function postOversized(
  path: string,
  headers: Readonly<Record<string, string>>,
): Promise<Readonly<{ status: number | undefined; contentType: string | undefined; text: string }>> {
  return new Promise((resolve, reject) => {
    const sent = request(`${webUrl()}${path}`, {
      method: 'POST',
      agent: false,
      headers: { ...headers, 'Content-Length': String(bodyLimit + 1) },
    });
    sent.setTimeout(answerDeadlineMs, () => {
      sent.destroy(new Error(`No answer to the declared length in ${answerDeadlineMs} ms`));
    });
    sent.on('error', reject);
    sent.on('response', (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => {
        text += chunk;
      });
      response.on('error', reject);
      response.on('end', () => {
        resolve({ status: response.statusCode, contentType: response.headers['content-type'], text });
        // The body never goes, so the request would stay open.
        sent.destroy();
      });
    });
    sent.flushHeaders();
  });
}
