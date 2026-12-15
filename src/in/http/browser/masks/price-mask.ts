// Runs in the browser, and the server decides what is a price: in doubt, the text stays as it was typed.

const groupedInteger = String.raw`[1-9]\d{0,2}(?:\.\d{3})+`;
const grouped = new RegExp(`^${groupedInteger}(?:,\\d*)?$`);
const withoutDots = /^\d+(?:,\d*)?$/;
const complete = new RegExp(String.raw`^(\d+|${groupedInteger})(?:,(\d{0,2}))?$`);

/**
 * The field after each change: "1234" becomes "1.234". `inserted` is what was typed or pasted, and empty
 * if something was erased. With `previous`, it tells whose the dots of `text` are: the ones of the mask
 * are placed again, and the ones of the person stay, because "100.00" must not become "10.000".
 */
export function maskPrice(text: string, previous: string, inserted: string): string {
  const fromMask = grouped.test(previous) && !inserted.includes('.');
  const typed = fromMask ? text.replaceAll('.', '') : text;
  return withoutDots.test(typed) ? groupThousands(typed) : text;
}

/** When the person leaves the field: "1234,5" becomes "1.234,50". */
export function completePrice(text: string): string {
  const [, integer, cents = ''] = complete.exec(text) ?? [];
  return integer === undefined ? text : `${groupThousands(integer.replaceAll('.', ''))},${cents.padEnd(2, '0')}`;
}

/**
 * Where the caret goes in the masked text, to keep after it the same characters, dots aside. Beside a
 * dot it stays before it: after it, the backspace key would only erase the dot, which comes back.
 */
export function caretAfterMask(masked: string, charactersAfter: number): number {
  let caret = masked.length;
  let left = charactersAfter;
  while (caret > 0 && (left > 0 || masked[caret - 1] === '.')) {
    caret -= 1;
    if (masked[caret] !== '.') {
      left -= 1;
    }
  }
  return caret;
}

/** Only before the comma. Nothing after a leading zero: "0.100" is not a number, and "0100" is. */
function groupThousands(price: string): string {
  const [integer = '', ...cents] = price.split(',');
  const dotted = integer.startsWith('0') ? integer : integer.replace(/\B(?=(?:\d{3})+$)/g, '.');
  return [dotted, ...cents].join(',');
}
