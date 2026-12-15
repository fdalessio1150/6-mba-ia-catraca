import { expect, test } from 'vitest';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import { translateApiError } from '@/in/http/partner-api/api-errors.js';

test.each([
  [new EventNotAvailableError(), 404, 'event_not_available'],
  [new SoldOutError(), 409, 'sold_out'],
])('%o vira o código do contrato', (error, status, code) => {
  expect(translateApiError(error)).toEqual({ status, code });
});

test('erro de uma área que a API não serve é internal_error', () => {
  expect(translateApiError(new InvalidCredentialsError())).toEqual({ status: 500, code: 'internal_error' });
});

test.each([new Error('banco fora'), 'texto', undefined])('o que não é erro da aplicação é internal_error: %o', (error) => {
  expect(translateApiError(error)).toEqual({ status: 500, code: 'internal_error' });
});
