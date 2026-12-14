import { z } from 'zod';
import { accountName, email, newPassword } from '@/app/accounts/account.js';
import { nextQuery, readNext } from '@/in/http/pages/destination.js';

const form = z.object({ name: accountName, email, password: newPassword });

type SignUpForm = z.infer<typeof form>;
type Field = keyof SignUpForm;
type FieldErrors = Readonly<Partial<Record<Field, string>>>;

const invalidField: Readonly<Record<Field, string>> = {
  name: 'Informe seu nome.',
  email: 'Informe um e-mail válido.',
  password: 'A senha precisa ter pelo menos 8 caracteres.',
};

export const emailTaken: FieldErrors = { email: 'Já existe uma conta com este e-mail.' };

/** What goes back to the form: as it was typed, and never the password. */
const typedFields = z.object({ name: z.string().catch(''), email: z.string().catch('') });

/** The body is undefined when the form is sent without one. */
export function readSignUpForm(
  body: unknown = {},
): Readonly<{ fields: SignUpForm } | { fields?: undefined; errors: FieldErrors }> {
  const { success, data, error } = form.safeParse(body);
  if (success) {
    return { fields: data };
  }
  const invalid = new Set(error.issues.map(({ path }) => path[0]));
  return { errors: Object.fromEntries(Object.entries(invalidField).filter(([field]) => invalid.has(field))) };
}

/** The data of sign-up.ejs. `body` is the refused form, or only the `next` when the page is opened. */
export function signUpView(body: unknown = {}, errors: FieldErrors = {}) {
  const next = readNext(body);
  return { title: 'Criar conta', typed: typedFields.parse(body), errors, next, nextQuery: nextQuery(next) };
}
