import { describe, expect, test } from 'vitest';
import { callApi } from '../../_shared/partner-api.js';

const unauthorized = { error: 'unauthorized' };
const notFound = { error: 'not_found' };

// C25 and M30: the only code outside the contract of the draft, for what is not one of the three routes.
describe('endereço de /api/partner/ fora das três rotas (M30, A21)', () => {
  test.each([
    ['um endereço que não existe', 'GET', '/api/partner/nada'],
    ['a barra a mais no fim da rota', 'GET', '/api/partner/events/'],
    ['o método errado', 'DELETE', '/api/partner/events'],
    ['o método errado na compra', 'GET', '/api/partner/events/evt_0123456789abcdef/purchases'],
    ['o endereço mal formado', 'GET', '/api/partner/%zz'],
    ['o endereço mal formado dentro de uma rota do contrato', 'GET', '/api/partner/tickets/%zz'],
    ['o prefixo sozinho', 'GET', '/api/partner'],
  ])('%s: 401 sem a chave, 404 not_found com ela', async (_case, method, path) => {
    const without = await callApi(method, path, { key: undefined });
    const withKey = await callApi(method, path);

    expect(without.status).toBe(401);
    expect(without.body).toEqual(unauthorized);
    expect(withKey.status).toBe(404);
    expect(withKey.body).toEqual(notFound);
    expect(withKey.headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  test.each([
    ['JSON quebrado', '{"buyerEmail":', 'application/json'],
    ['tipo de mídia que não é JSON', 'texto', 'text/plain'],
    ['corpo vazio', '', 'application/json'],
  ])('com %s: 401 sem a chave, 404 not_found com ela, e nunca 422', async (_case, body, contentType) => {
    const without = await callApi('POST', '/api/partner/nada', { key: undefined, body, contentType });
    const withKey = await callApi('POST', '/api/partner/nada', { body, contentType });

    expect(without.status).toBe(401);
    expect(without.body).toEqual(unauthorized);
    expect(withKey.status).toBe(404);
    expect(withKey.body).toEqual(notFound);
  });
});
