import { webUrl } from './stack.js';

/** What a real browser sends by itself with a form: see `submit`. */
export type FormSignals = Readonly<{ referer?: string; origin?: string; 'sec-fetch-site'?: string }>;

export type Page = Readonly<{
  status: number;
  /** Where the redirect leads, as in the header. */
  location: string | null;
  headers: Headers;
  html: string;
}>;

/** A browser with its own cookies. Does not follow redirects, so that a test can check them. */
export class Browser {
  readonly #cookies = new Map<string, string>();

  open(path: string): Promise<Page> {
    return this.#request(path, {});
  }

  /**
   * `referer` is the address of the page of the form, `origin` the start of it, and `sec-fetch-site` how it relates to
   * this one, which a real browser sends by itself.
   */
  submit(
    path: string,
    fields: Readonly<Record<string, string>> | URLSearchParams = {},
    headers: FormSignals = {},
  ): Promise<Page> {
    return this.#request(path, { method: 'POST', body: new URLSearchParams(fields), headers: { ...headers } });
  }

  cookie(name: string): string | undefined {
    return this.#cookies.get(name);
  }

  setCookie(name: string, value: string): void {
    this.#cookies.set(name, value);
  }

  async #request(path: string, init: Readonly<{ method?: string; body?: URLSearchParams; headers?: Record<string, string> }>): Promise<Page> {
    const cookie = [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const response = await fetch(`${webUrl()}${path}`, {
      ...init,
      redirect: 'manual',
      headers: cookie === '' ? { ...init.headers } : { ...init.headers, cookie },
    });
    for (const header of response.headers.getSetCookie()) {
      this.#store(header);
    }
    return {
      status: response.status,
      location: response.headers.get('location'),
      headers: response.headers,
      html: await response.text(),
    };
  }

  #store(header: string): void {
    const [pair = '', ...attributes] = header.split(';').map((part) => part.trim());
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator);
    const expires = attributes.find((attribute) => /^expires=/i.test(attribute))?.slice('expires='.length);
    if (expires !== undefined && Date.parse(expires) <= Date.now()) {
      this.#cookies.delete(name);
    } else {
      this.#cookies.set(name, pair.slice(separator + 1));
    }
  }
}
