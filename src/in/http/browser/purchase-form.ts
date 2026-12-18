// The purchase on the page of the event: the mask of the card and the button disabled on sending (spec of
// F05, A8 and A9). Without it, the form works the same, and the server checks the card.
import { insertIntoCard, maskCard } from './masks/card-mask.js';

const field = document.querySelector<HTMLInputElement>('input[name="cardNumber"]');
const form = field?.form;
if (field && form) {
  maskWhileTyping(field);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (button) {
    disableOnSending(form, button);
  }
}

function maskWhileTyping(field: HTMLInputElement): void {
  // What is pasted with spaces goes in by the script: the browser would cut it at the maxlength first.
  field.addEventListener('beforeinput', (event) => {
    const inserted = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
    if (event.isComposing || /^\d*$/.test(inserted)) {
      return;
    }
    event.preventDefault();
    const end = field.selectionEnd ?? field.value.length;
    const { value, caret } = insertIntoCard(field.value, field.selectionStart ?? end, end, inserted);
    field.value = value;
    field.setSelectionRange(caret, caret);
  });

  // For what does not pass through the event above, as the autofill of the browser.
  const maskField = (): void => {
    const masked = maskCard(field.value);
    if (masked === field.value) {
      return;
    }
    const caret = maskCard(field.value.slice(0, field.selectionStart ?? field.value.length)).length;
    field.value = masked;
    field.setSelectionRange(caret, caret);
  };
  field.addEventListener('input', (event) => {
    if (!(event instanceof InputEvent && event.isComposing)) {
      maskField();
    }
  });
  field.addEventListener('compositionend', maskField);
}

/** Against the double click, which would buy two tickets (spec of F05, A9). */
function disableOnSending(form: HTMLFormElement, button: HTMLButtonElement): void {
  const label = button.textContent;
  form.addEventListener('submit', () => {
    button.disabled = true;
    button.textContent = 'Processando…';
  });
  // Back to the page by the history, the form is the one left disabled, and must buy again.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      button.disabled = false;
      button.textContent = label;
    }
  });
}
