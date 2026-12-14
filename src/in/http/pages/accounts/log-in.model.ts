import { z } from 'zod';
import { email } from '@/app/accounts/account.js';
import { nextQuery, readNext } from '@/in/http/pages/destination.js';

const form = z.object({ email, password: z.string() });

/** One message for every refusal, without telling which field is wrong. */
export const invalidCredentials = 'E-mail ou senha incorretos.';

/** What goes back to the form: as it was typed, and never the password. */
const typedFields = z.object({ email: z.string().catch('') });

/** The body is undefined when the form is sent without one. */
export function readLogInForm(body: unknown = {}): z.infer<typeof form> | undefined {
  return form.safeParse(body).data;
}

/** The data of log-in.ejs. `body` is the refused form, or only the `next` when the page is opened. */
export function logInView(body: unknown = {}, error = '') {
  const next = readNext(body);
  return { title: 'Entrar', typed: typedFields.parse(body), error, next, nextQuery: nextQuery(next) };
}
