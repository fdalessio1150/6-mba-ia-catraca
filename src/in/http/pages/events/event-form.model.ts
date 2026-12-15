import { z } from 'zod';
import {
  capacity,
  changesStartOrVenue,
  type Event,
  eventName,
  type EventFields,
  priceCents,
  startsInFuture,
  venue,
} from '@/app/events/event.js';
import { formatAmount, formatWholeNumber } from '@/in/http/pages/format.js';

/** A dot only separates thousands: "1.000" and "1000", but neither "10.00" nor "0.100". */
const wholeNumber = String.raw`(?:[1-9]\d{0,2}(?:\.\d{3})+|\d+)`;

// Without the spaces at the ends, as the name and the venue.
const wholeNumberText = z.string().trim().regex(new RegExp(`^${wholeNumber}$`));
const moneyText = z.string().trim().regex(new RegExp(String.raw`^${wholeNumber}(?:,\d{1,2})?$`));

/** The fields of the forms that create and edit an event, from text to the values of event.ts. */
const form = z.object({
  name: eventName,
  // What datetime-local sends, always in Brasília. A date that does not exist is refused.
  startsAt: z.iso
    .datetime({ local: true })
    .transform((text) => new Date(`${text}-03:00`))
    .pipe(z.date()),
  venue,
  capacity: wholeNumberText.transform(readWholeNumber).pipe(capacity),
  price: moneyText.transform(readCents).pipe(priceCents),
});

type FormFields = z.infer<typeof form>;
type Field = keyof FormFields;
/** `startAndVenue`: the refusal of another start or venue for a published event, which shows them as text. */
type FieldErrors = Readonly<Partial<Record<Field | 'startAndVenue', string>>>;

const invalidField: Readonly<Record<Field, string>> = {
  name: 'Informe o nome do evento.',
  startsAt: 'Informe a data e a hora de início.',
  venue: 'Informe o local do evento.',
  capacity: 'A lotação precisa ser um número inteiro, de 1 a 1.000.000.',
  price: 'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.',
};

export const startInPast = { startsAt: 'A data de início precisa estar no futuro.' } as const satisfies FieldErrors;

export const startAndVenueLocked = {
  startAndVenue: 'Para mudar a data ou o local, cancele este evento e crie outro.',
} as const satisfies FieldErrors;

/** The refusal of a capacity below the seats taken: it is for the organizer to read, and so it says the number. */
export function capacityBelowOccupied(occupied: number): FieldErrors {
  return {
    capacity: `A lotação não pode ser menor que ${formatWholeNumber(occupied)}: é o número de ingressos vendidos ou com pagamento em análise.`,
  };
}

const brasiliaOffsetMs = -3 * 60 * 60 * 1000;

const typedText = z.string().catch('');

/** What goes back to the form, as it was typed. */
const typedFields = z.object({
  name: typedText,
  startsAt: typedText,
  venue: typedText,
  capacity: typedText,
  price: typedText,
});

function readWholeNumber(text: string): number {
  return Number(text.replaceAll('.', ''));
}

function readCents(text: string): number {
  const [reais = '', cents = ''] = text.split(',');
  return readWholeNumber(reais) * 100 + Number(cents.padEnd(2, '0'));
}

/** Every error at once, the start in the past included. The body is undefined when the form is sent without one. */
export function readEventForm(
  body: unknown,
  now: Date,
): Readonly<{ fields: EventFields; errors?: undefined } | { fields?: undefined; errors: FieldErrors }> {
  const { success, data, error } = form
    .extend({
      startsAt: form.shape.startsAt.refine((startsAt) => startsInFuture(startsAt, now), startInPast.startsAt),
    })
    .safeParse(body ?? {});
  if (success) {
    const { price, ...fields } = data;
    return { fields: { ...fields, priceCents: price } };
  }
  const errors = error.issues.map(({ path, code, message }) => {
    const field = path[0] as Field;
    return [field, code === 'custom' ? message : invalidField[field]];
  });
  return { errors: Object.fromEntries(errors) as FieldErrors };
}

/** The data of event-fields.ejs. `body` is the refused form, or nothing when the page is opened. */
export function eventFormView(body: unknown = {}, errors: FieldErrors = {}) {
  return { typed: typedFields.parse(body), errors };
}

/** The data of event-fields.ejs when the edit form opens, in a text the form reads back to the same values. */
export function savedEventFormView(event: EventFields, errors: FieldErrors = {}) {
  return eventFormView(
    {
      name: event.name,
      startsAt: typedStart(event.startsAt),
      venue: event.venue,
      capacity: formatWholeNumber(event.capacity),
      price: formatAmount(event.priceCents),
    },
    errors,
  );
}

/** The start and venue a published event receives: each may be absent, and one that is sent but invalid is another. */
const sentStartAndVenue = z.object({ startsAt: form.shape.startsAt.optional(), venue: venue.optional() });

/**
 * The edit form. A published event shows its start and venue as text, without sending them: those not sent are the
 * saved ones, and another one refuses the whole form, before any message of a field. That it has started is decided
 * before, by `closedForEditing`.
 */
export function readEditForm(body: unknown, event: Event, now: Date): ReturnType<typeof readEventForm> {
  if (event.status !== 'published') {
    return readEventForm(body, now);
  }
  const sent = sentStartAndVenue.safeParse(body ?? {});
  if (
    !sent.success ||
    changesStartOrVenue(event, { startsAt: sent.data.startsAt ?? event.startsAt, venue: sent.data.venue ?? event.venue })
  ) {
    return { errors: startAndVenueLocked };
  }
  const { startsAt, venue: savedVenue } = savedEventFormView(event).typed;
  return readEventForm({ ...(typeof body === 'object' ? body : {}), startsAt, venue: savedVenue }, now);
}

const withPublishIntent = z.object({ intent: z.literal('publish') });

/** Whether the form was sent by "Publicar", which saves and leads to the confirmation. Any other value only saves. */
export function wantsToPublish(body: unknown): boolean {
  return withPublishIntent.safeParse(body).success;
}

/** "2099-01-31T21:00", in Brasília, with the seconds and their fraction only when the saved start has them. */
function typedStart(startsAt: Date): string {
  const text = new Date(startsAt.getTime() + brasiliaOffsetMs).toISOString().slice(0, 'yyyy-mm-ddThh:mm:ss.sss'.length);
  return text.replace(/\.000$/, '').replace(/:00$/, '');
}
