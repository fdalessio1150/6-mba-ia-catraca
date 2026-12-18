import type { Browser, Page } from './browser.js';
import { webUrl } from './stack.js';

/**
 * A purchase through the page of the event, as the browser of `browser` sends it: with the page in the `Referer`. `card`
 * ends in 0001 by default, which the gateway approves.
 */
export function purchaseOnShowcase(browser: Browser, eventId: string, card = '4000000000000001'): Promise<Page> {
  return browser.submit(
    `/events/${eventId}/purchases`,
    { cardNumber: card },
    { referer: `${webUrl()}/events/${eventId}` },
  );
}

/** A purchase that must be accepted: the id of the ticket, from the redirect to "Meus ingressos". */
export async function purchaseOnShowcaseOk(browser: Browser, eventId: string, card?: string): Promise<string> {
  const page = await purchaseOnShowcase(browser, eventId, card);
  const ticketId = /^\/my-tickets\?ticket=(tkt_[\w-]+)$/.exec(page.location ?? '')?.[1];
  if (page.status !== 303 || ticketId === undefined) {
    throw new Error(`The purchase was not accepted: ${page.status} ${page.location ?? ''}\n${page.html}`);
  }
  return ticketId;
}
