// Fixed, and not "America/Sao_Paulo": Brasília is always -03:00 here, also in the dates when it had a summer time.
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: '-03:00',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: '-03:00', hour: '2-digit', minute: '2-digit' });
const centsFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** "31/01/2099 às 21:00" */
export function formatDateTime(instant: Date): string {
  return `${dateFormat.format(instant)} às ${timeFormat.format(instant)}`;
}

/** "R$ 10,50", with a common space: the one of the currency format is special, and a search would not find the text. */
export function formatMoney(cents: number): string {
  return `R$ ${formatAmount(cents)}`;
}

/** "1.234,50": reais without the currency, as the price field takes them. */
export function formatAmount(cents: number): string {
  return centsFormat.format(cents / 100);
}

/** "1.000" */
export function formatWholeNumber(value: number): string {
  return wholeFormat.format(value);
}
