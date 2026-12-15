import { randomUUID } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { createTestPool } from '../../_shared/database.js';
import { createEvent, publishEvent } from '../../_shared/events.js';
import { callApi, purchaseOk } from '../../_shared/partner-api.js';

const database = createTestPool();

async function publishedEvent() {
  const { browser } = await logInOrganizer();
  const event = await createEvent(browser, { capacity: '5' });
  await publishEvent(browser, event);
  return event;
}

describe('GET /api/partner/tickets/{ticketId} (M15)', () => {
  test('o ingresso comprado: 200 com exatamente os cinco campos, pendente e sem check-in', async () => {
    const event = await publishedEvent();
    const { ticketId, code } = await purchaseOk(event.id, { card: '4000000000000003' });

    const response = await callApi('GET', `/api/partner/tickets/${ticketId}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(response.body).toStrictEqual({ ticketId, code, eventId: event.id, status: 'pending', checkedIn: false });
  });

  test('checkedIn vem de checked_in_at', async () => {
    const event = await publishedEvent();
    const { ticketId } = await purchaseOk(event.id, { card: '4000000000000003' });
    await database.query('update tickets set checked_in_at = now() where id = $1', [ticketId]);

    const response = await callApi('GET', `/api/partner/tickets/${ticketId}`);

    expect(response).toMatchObject({ status: 200, body: { ticketId, checkedIn: true } });
  });

  test('o ingresso de outro canal, comprado por uma conta, também aparece', async () => {
    const event = await publishedEvent();
    const participant = await signUpParticipant();
    const ticketId = `tkt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
    await database.query(
      `insert into tickets (id, event_id, code, status, price_cents, account_id)
       values ($1, $2, 'CTA23456', 'confirmed', 10000, $3)`,
      [ticketId, event.id, participant.id],
    );

    const response = await callApi('GET', `/api/partner/tickets/${ticketId}`);

    expect(response).toMatchObject({
      status: 200,
      body: { ticketId, code: 'CTA23456', eventId: event.id, status: 'confirmed', checkedIn: false },
    });
  });
});

describe('ingresso que não existe (M16)', () => {
  test.each(['tkt_naoexiste0000000', 'abc', '%00', 'evt_aaaaaaaaaaaaaaaa'])(
    'id %s: 404 ticket_not_found',
    async (id) => {
      const response = await callApi('GET', `/api/partner/tickets/${id}`);

      expect(response).toMatchObject({ status: 404, body: { error: 'ticket_not_found' } });
    },
  );
});

test('a rota exige a chave (M1)', async () => {
  const response = await callApi('GET', '/api/partner/tickets/tkt_naoexiste0000000', { key: undefined });

  expect(response).toMatchObject({ status: 401, body: { error: 'unauthorized' } });
});
