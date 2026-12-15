import { webUrl } from './stack.js';

/** The key of the partner, fixed in compose.yaml and in the README (A1 and A19 of the spec of F04). */
export const partnerKey = 'catraca-parceiro-local';

export type ApiResponse = Readonly<{
  status: number;
  headers: Headers;
  /** The parsed JSON of the body; the text itself if it is not JSON. */
  body: unknown;
}>;

/** With the key, unless `key` says otherwise: `undefined` sends no header. A string body is sent as it is. */
export async function callApi(
  method: string,
  path: string,
  options: Readonly<{ key?: string | undefined; body?: unknown }> = {},
): Promise<ApiResponse> {
  // `key: undefined` is "no key", which a default value would turn into the right one.
  const key = 'key' in options ? options.key : partnerKey;
  const { body } = options;
  const headers = new Headers();
  if (key !== undefined) {
    headers.set('X-Api-Key', key);
  }
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${webUrl()}${path}`, {
    method,
    headers,
    ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: parse(text) };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export type ListedEvent = Readonly<{
  id: string;
  name: string;
  startsAt: string;
  priceCents: number;
  availableSeats: number;
}>;

/** The listing of the API with the key, which must answer 200. */
export async function listOnSale(): Promise<readonly ListedEvent[]> {
  const { status, body } = await callApi('GET', '/api/partner/events');
  if (status !== 200 || !Array.isArray(body)) {
    throw new Error(`The listing did not answer 200 with a list: ${status} ${JSON.stringify(body)}`);
  }
  return body as ListedEvent[];
}
