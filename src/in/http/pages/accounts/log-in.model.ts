import { z } from 'zod';
import { email } from '@/app/accounts/account.js';
import type { LogInInput } from '@/app/accounts/log-in.dto.js';

const form = z.object({ email, password: z.string() });

/** One message for every refusal, without telling which field is wrong. */
export const invalidCredentials = 'E-mail ou senha incorretos.';

/** What goes back to the form: as it was typed, and never the password. */
const typedFields = z.object({ email: z.string().catch('') });

/** The body is undefined when the form is sent without one. */
export function readLogInForm(body: unknown = {}): LogInInput | undefined {
  return form.safeParse(body).data;
}

/** The data of log-in.ejs. */
export function logInView(body: unknown = {}, error = '') {
  return { title: 'Entrar', typed: typedFields.parse(body), error };
}
