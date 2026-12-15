import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { callApi, partnerKey } from '../../_shared/partner-api.js';
import { webUrl } from '../../_shared/stack.js';

const unauthorized = { error: 'unauthorized' };

describe('GET /api/partner/events sem a chave de parceiro (M1)', () => {
  test.each([
    ['sem o cabeçalho', undefined],
    ['com o cabeçalho vazio', ''],
    ['com outra chave', 'errada'],
    ['com a chave em outras maiúsculas', partnerKey.toUpperCase()],
    ['com a chave e algo a mais', `${partnerKey}x`],
    ['com um pedaço da chave', partnerKey.slice(0, -1)],
  ])('%s: 401 unauthorized', async (_case, key) => {
    const { status, body, headers } = await callApi('GET', '/api/partner/events', { key });

    expect(status).toBe(401);
    expect(body).toEqual(unauthorized);
    expect(headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  test('com o cabeçalho repetido, mesmo com a chave certa nas duas vezes', async () => {
    const headers = new Headers();
    headers.append('X-Api-Key', partnerKey);
    headers.append('X-Api-Key', partnerKey);

    const response = await fetch(`${webUrl()}/api/partner/events`, { headers });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(unauthorized);
  });

  test('com a chave certa, passa', async () => {
    const { status } = await callApi('GET', '/api/partner/events');

    expect(status).toBe(200);
  });
});

describe('a chave do README (C26)', () => {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const readme = readFileSync(`${root}README.md`, 'utf8');

  test('está na seção "Credenciais", e é a mesma que o compose.yaml fixa para o app', () => {
    const credentials = readme.slice(readme.indexOf('## Credenciais'), readme.indexOf('## Mapa dos artefatos'));

    expect(credentials).toContain(partnerKey);
    expect(readFileSync(`${root}compose.yaml`, 'utf8')).toContain(`PARTNER_API_KEY: ${partnerKey}`);
  });
});
