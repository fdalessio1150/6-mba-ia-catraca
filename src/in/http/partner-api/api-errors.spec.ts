import { expect, test } from 'vitest';
import { z } from 'zod';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import { ContentionError } from '@/app/shared/errors.js';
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

test('corpo que não vira o pedido (ZodError) é 422 invalid_request', () => {
  const { error } = z.object({ cardNumber: z.string() }).safeParse({});

  expect(translateApiError(error)).toEqual({ status: 422, code: 'invalid_request' });
});

test.each([
  'FST_ERR_CTP_EMPTY_JSON_BODY',
  'FST_ERR_CTP_INVALID_JSON_BODY',
  'FST_ERR_CTP_INVALID_MEDIA_TYPE',
  'FST_ERR_CTP_BODY_TOO_LARGE',
  'FST_ERR_CTP_INVALID_CONTENT_LENGTH',
])('%s, que o Fastify daria como 400, 413 ou 415, é 422 invalid_request', (code) => {
  expect(translateApiError(Object.assign(new Error('do Fastify'), { code, statusCode: 400 }))).toEqual({
    status: 422,
    code: 'invalid_request',
  });
});

test('outro erro do Fastify, como o prazo do pedido, é internal_error', () => {
  const error = Object.assign(new Error('prazo'), { code: 'FST_ERR_HANDLER_TIMEOUT', statusCode: 503 });

  expect(translateApiError(error)).toEqual({ status: 500, code: 'internal_error' });
});

test('a disputa pela trava é internal_error: o contrato não tem código para ela (A5)', () => {
  expect(translateApiError(new ContentionError())).toEqual({ status: 500, code: 'internal_error' });
});

test('o prazo do pedido que a Unit of Work faz valer (TimeoutError do sinal) é internal_error (A5)', () => {
  const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');

  expect(translateApiError(timeout)).toEqual({ status: 500, code: 'internal_error' });
});
