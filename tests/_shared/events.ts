import type { Browser, Page } from './browser.js';

/** What the form that creates an event receives, all valid. */
export const eventFields = {
  name: 'Jazz no Porto',
  startsAt: '2099-01-31T21:00',
  venue: 'Bar do Porto',
  capacity: '50',
  price: '100,00',
};

export type EventFields = typeof eventFields;

/** The start of an event in so many seconds, as the form sends it. Negative: in the past. */
export function startingIn(seconds: number): string {
  const brasiliaOffset = -3 * 3600;
  return new Date(Date.now() + (seconds + brasiliaOffset) * 1000).toISOString().slice(0, 19);
}

export type TestEvent = Readonly<{
  id: string;
  /** The address of its management page. */
  path: string;
  /** The answer of the form. */
  page: Page;
}>;

/** A new draft, created by the form of the product. `browser` is of an organizer, whose events go with the account. */
export async function createEvent(browser: Browser, chosen: Partial<EventFields> = {}): Promise<TestEvent> {
  const page = await browser.submit('/organizer/events', { ...eventFields, ...chosen });
  const path = page.location?.split('?')[0];
  const id = /^\/organizer\/events\/(evt_[\w-]+)$/.exec(path ?? '')?.[1];
  if (path === undefined || id === undefined) {
    throw new Error(`The form created no event: ${page.status}\n${page.html}`);
  }
  return { id, path, page };
}

/** Publishes a draft of the organizer of `browser`, which must be the owner. */
export async function publishEvent(browser: Browser, event: TestEvent): Promise<void> {
  const page = await browser.submit(`${event.path}/publication`);
  if (page.status !== 303) {
    throw new Error(`The event was not published: ${page.status}\n${page.html}`);
  }
}

/** A new event of the organizer of `browser`, already published. */
export async function publishedEvent(browser: Browser, chosen: Partial<EventFields> = {}): Promise<TestEvent> {
  const event = await createEvent(browser, chosen);
  await publishEvent(browser, event);
  return event;
}

/** A new event of the organizer of `browser`, published and then cancelled. */
export async function cancelledEvent(browser: Browser, chosen: Partial<EventFields> = {}): Promise<TestEvent> {
  const event = await publishedEvent(browser, chosen);
  const page = await browser.submit(`${event.path}/cancellation`);
  if (page.status !== 303) {
    throw new Error(`The event was not cancelled: ${page.status}\n${page.html}`);
  }
  return event;
}
