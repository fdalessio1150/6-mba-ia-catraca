import { errorCodes } from 'fastify';
import { describe, expect, test } from 'vitest';
import { errorStatus, renderErrorPage } from '@/in/http/pages/error-page.js';

describe('renderErrorPage', () => {
  test('mostra a mensagem, no layout do produto', () => {
    const html = renderErrorPage('Não foi possível concluir. Tente de novo.', { kind: 'unknown' });

    expect(html).toContain('<title>Não foi possível concluir. Tente de novo · Catraca</title>');
    expect(html).toContain('>Não foi possível concluir. Tente de novo.</h1>');
  });

  test('sem saber quem pediu, o cabeçalho traz só o nome do produto; o do visitante, os links de conta', () => {
    expect(renderErrorPage('Erro.', { kind: 'unknown' })).not.toContain('href="/login"');
    expect(renderErrorPage('Erro.', { kind: 'visitor' })).toContain('href="/login"');
  });

  test.each([
    ['organizer', 'href="/organizer/events">Meus eventos</a>', 'Meus ingressos'],
    ['participant', 'href="/my-tickets">Meus ingressos</a>', 'Meus eventos'],
  ] as const)('logado como %s: o nome, a página do papel e o botão de sair', (role, link, otherRole) => {
    const html = renderErrorPage('Erro.', { kind: 'user', id: 'usr_1', role, name: 'Ana' });

    expect(html).toContain('Ana');
    expect(html).toContain(link);
    expect(html).not.toContain(otherRole);
    expect(html).toMatch(/<form method="post" action="\/logout">\s*<button[^>]*>Sair</);
    expect(html).not.toContain('href="/login"');
  });

  test('escapa a mensagem', () => {
    const html = renderErrorPage('<script>alert(1)</script>', { kind: 'unknown' });

    expect(html).not.toContain('<script>');
  });
});

describe('errorStatus', () => {
  test('o erro do próprio Fastify fica com o status dele', () => {
    expect(errorStatus(new errorCodes.FST_ERR_CTP_BODY_TOO_LARGE())).toBe(413);
    expect(errorStatus(new errorCodes.FST_ERR_CTP_INVALID_MEDIA_TYPE('text/plain'))).toBe(415);
  });

  test.each([
    ['um erro qualquer', new Error('boom')],
    ['um erro de outra origem com status', Object.assign(new Error('boom'), { statusCode: 404, code: 'OTHER' })],
    ['o que não é erro', 'boom'],
  ])('%s é 500', (_case, error) => {
    expect(errorStatus(error)).toBe(500);
  });
});
