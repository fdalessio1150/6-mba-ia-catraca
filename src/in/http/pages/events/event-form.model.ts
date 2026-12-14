import { z } from 'zod';
import { capacity, eventName, priceCents, venue } from '@/app/events/event.js';

/** A dot only separates thousands: "1.000" and "1000", but neither "10.00" nor "0.100". */
const wholeNumber = String.raw`(?:[1-9]\d{0,2}(?:\.\d{3})+|\d+)`;

const wholeNumberText = z.string().regex(new RegExp(`^${wholeNumber}$`));
const moneyText = z.string().regex(new RegExp(String.raw`^${wholeNumber}(?:,\d{1,2})?$`));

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

type EventForm = Omit<z.infer<typeof form>, 'price'> & Readonly<{ priceCents: number }>;

function readWholeNumber(text: string): number {
  return Number(text.replaceAll('.', ''));
}

function readCents(text: string): number {
  const [reais = '', cents = ''] = text.split(',');
  return readWholeNumber(reais) * 100 + Number(cents.padEnd(2, '0'));
}

export function readEventForm(body: unknown): EventForm {
  const { price, ...fields } = form.parse(body);
  return { ...fields, priceCents: price };
}
