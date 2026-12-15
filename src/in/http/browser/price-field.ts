// The mask of the price, in the forms that create and edit an event. Without it, the forms work the same.
import { caretAfterMask, completePrice, maskPrice } from './masks/price-mask.js';

const field = document.querySelector<HTMLInputElement>('input[name="price"]');
if (field !== null) {
  maskWhileTyping(field);
  field.addEventListener('blur', () => {
    field.value = completePrice(field.value);
  });
}

function maskWhileTyping(field: HTMLInputElement): void {
  let previous = '';
  // Null when the browser does not tell it: then the whole text counts as inserted.
  let inserted: string | null = null;
  let erasedForward = false;

  // Only here is the previous text still in the field.
  field.addEventListener('beforeinput', ({ data, inputType }) => {
    previous = field.value;
    inserted = inputType.startsWith('delete') ? '' : data;
    erasedForward = inputType === 'deleteContentForward';
  });

  field.addEventListener('input', () => {
    const text = field.value;
    const masked = maskPrice(text, previous, inserted ?? text);
    inserted = null;
    if (masked === text) {
      return;
    }
    const charactersAfter = text.slice(field.selectionStart ?? text.length).replaceAll('.', '').length;
    field.value = masked;
    const caret = caretAfterMask(masked, charactersAfter);
    // The delete key erases forward, so it would stop at the dot if the caret stayed before it.
    const next = erasedForward && masked[caret] === '.' ? caret + 1 : caret;
    field.setSelectionRange(next, next);
  });
}
