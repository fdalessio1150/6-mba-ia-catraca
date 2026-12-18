// Runs in the browser, and the server checks the card again: the mask only spares the person a refusal.

const cardLength = 16;

/** Only the digits, up to 16, without grouping them: "4000 0000 0000 0001" becomes "4000000000000001". */
export function maskCard(text: string): string {
  return text.replace(/\D/g, '').slice(0, cardLength);
}

/**
 * The field after `inserted` (typed, pasted or dropped) takes the place of the selection from `start` to
 * `end`, and where the caret goes: right after what came in. The field has `maxlength="16"`, and the
 * browser would cut what is pasted before the mask removes the spaces; so the script inserts it itself.
 */
export function insertIntoCard(
  value: string,
  start: number,
  end: number,
  inserted: string,
): { value: string; caret: number } {
  const before = maskCard(value.slice(0, start) + inserted);
  return { value: maskCard(before + value.slice(end)), caret: before.length };
}
