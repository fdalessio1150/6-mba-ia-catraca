import type { Browser, Page } from './browser.js';

const eventFields = {
  name: 'Jazz no Porto',
  startsAt: '2099-01-31T21:00',
  venue: 'Bar do Porto',
  capacity: '50',
  price: '100,00',
};

type EventFields = typeof eventFields;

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
