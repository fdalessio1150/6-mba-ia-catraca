import { webUrl } from './stack.js';

/** The key of the partner, fixed in compose.yaml and in the README (A1 and A19 of the spec of F04). */
export const partnerKey = 'catraca-parceiro-local';

export type ApiResponse = Readonly<{
  status: number;
  headers: Headers;
  /** The parsed JSON of the body; the text itself if it is not JSON. */
  body: unknown;
}>;

/**
 * With the key, unless `key` says otherwise: `undefined` sends no header. A string body is sent as it is, and it is JSON
 * unless `contentType` says otherwise.
 */
export async function callApi(
  method: string,
  path: string,
  options: Readonly<{ key?: string | undefined; body?: unknown; contentType?: string }> = {},
): Promise<ApiResponse> {
  // `key: undefined` is "no key", which a default value would turn into the right one.
  const key = 'key' in options ? options.key : partnerKey;
  const { body } = options;
  const headers = new Headers();
  if (key !== undefined) {
    headers.set('X-Api-Key', key);
  }
  if (body !== undefined) {
    headers.set('Content-Type', options.contentType ?? 'application/json');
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

export type Purchase = Readonly<{ ticketId: string; code: string; status: string }>;

/** A purchase through the API. `card` ends in 0001 by default, which the gateway approves. */
export async function purchase(
  eventId: string,
  options: Readonly<{ card?: string; email?: string }> = {},
): Promise<ApiResponse> {
  return callApi('POST', `/api/partner/events/${eventId}/purchases`, {
    body: { buyerEmail: options.email ?? 'cliente@example.com', cardNumber: options.card ?? '4000000000000001' },
  });
}

/** A purchase that must answer 202. */
export async function purchaseOk(eventId: string, options: Parameters<typeof purchase>[1] = {}): Promise<Purchase> {
  const { status, body } = await purchase(eventId, options);
  if (status !== 202) {
    throw new Error(`The purchase did not answer 202: ${status} ${JSON.stringify(body)}`);
  }
  return body as Purchase;
}

/** The seats of an event in the listing, or `undefined` if it is not there. */
export async function availableSeatsOf(eventId: string): Promise<number | undefined> {
  return (await listOnSale()).find(({ id }) => id === eventId)?.availableSeats;
}

/** The status of a ticket as the API tells it. */
export async function ticketStatusOf(ticketId: string): Promise<string> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  if (status !== 200) {
    throw new Error(`The ticket ${ticketId} did not answer 200: ${status} ${JSON.stringify(body)}`);
  }
  return (body as { status: string }).status;
}

/**
 * Polls the ticket until it has `wanted` and returns the milliseconds since `since`. A status that is neither `pending` nor
 * `wanted` fails at once: it is the wrong answer, and waiting would only hide it.
 */
export async function waitForStatus(
  ticketId: string,
  wanted: 'confirmed' | 'declined',
  { since, timeoutMs = 10_000 }: Readonly<{ since: number; timeoutMs?: number }>,
): Promise<number> {
  while (Date.now() - since < timeoutMs) {
    const status = await ticketStatusOf(ticketId);
    if (status === wanted) {
      return Date.now() - since;
    }
    if (status !== 'pending') {
      throw new Error(`The ticket ${ticketId} went to ${status}, and ${wanted} was expected`);
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`The ticket ${ticketId} was still pending after ${timeoutMs} ms`);
}

/** A ticket bought through the API with the card that the gateway approves, already confirmed. */
export async function confirmedTicket(eventId: string): Promise<Readonly<{ ticketId: string; code: string }>> {
  const since = Date.now();
  const { ticketId, code } = await purchaseOk(eventId);
  await waitForStatus(ticketId, 'confirmed', { since });
  return { ticketId, code };
}
