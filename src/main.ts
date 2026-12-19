import { AuthenticateSessionUseCase } from '@/app/accounts/authenticate-session.usecase.js';
import { LogInUseCase } from '@/app/accounts/log-in.usecase.js';
import { LogOutUseCase } from '@/app/accounts/log-out.usecase.js';
import { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { GetDashboardUseCase } from '@/app/dashboard/get-dashboard.usecase.js';
import { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { DeleteEventUseCase } from '@/app/events/delete-event.usecase.js';
import { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { ListEventsUseCase } from '@/app/events/list-events.usecase.js';
import { PublishEventUseCase } from '@/app/events/publish-event.usecase.js';
import { UpdateEventUseCase } from '@/app/sales/update-event.usecase.js';
import { ApplyDuePaymentUseCase } from '@/app/sales/apply-due-payment.usecase.js';
import { GetTicketUseCase } from '@/app/sales/get-ticket.usecase.js';
import { PurchaseTicketUseCase } from '@/app/sales/purchase-ticket.usecase.js';
import { ListEventsOnSaleUseCase } from '@/app/sales/list-events-on-sale.usecase.js';
import { CancelEventUseCase } from '@/app/sales/cancel-event.usecase.js';
import { CheckInTicketUseCase } from '@/app/sales/check-in-ticket.usecase.js';
import { GetEventOnSaleUseCase } from '@/app/sales/get-event-on-sale.usecase.js';
import { ListMyTicketsUseCase } from '@/app/sales/list-my-tickets.usecase.js';
import { CheckHealthUseCase } from '@/app/health/check-health.usecase.js';
import { describeError } from '@/describe-error.js';
import { readEnv } from '@/env.js';
import { registerAssets } from '@/in/http/assets.routes.js';
import { HealthHandler } from '@/in/http/health/health.handler.js';
import { LogInHandler } from '@/in/http/pages/accounts/log-in.handler.js';
import { LogOutHandler } from '@/in/http/pages/accounts/log-out.handler.js';
import { SignUpHandler } from '@/in/http/pages/accounts/sign-up.handler.js';
import { CancelEventHandler } from '@/in/http/pages/events/cancel-event.handler.js';
import { CreateEventHandler } from '@/in/http/pages/events/create-event.handler.js';
import { DeleteEventHandler } from '@/in/http/pages/events/delete-event.handler.js';
import { ManageEventPage } from '@/in/http/pages/events/event-page.js';
import { ManageEventHandler } from '@/in/http/pages/events/manage-event.handler.js';
import { MyEventsHandler } from '@/in/http/pages/events/my-events.handler.js';
import { PublishEventHandler } from '@/in/http/pages/events/publish-event.handler.js';
import { registerPages } from '@/in/http/pages/pages.routes.js';
import { MyTicketsHandler } from '@/in/http/pages/sales/my-tickets.handler.js';
import { CheckInHandler } from '@/in/http/pages/sales/check-in.handler.js';
import { ShowcaseHandler } from '@/in/http/pages/sales/showcase.handler.js';
import { ShowEventHandler } from '@/in/http/pages/sales/show-event.handler.js';
import { PurchaseTicketPageHandler } from '@/in/http/pages/sales/purchase-ticket.handler.js';
import { GetTicketHandler } from '@/in/http/partner-api/get-ticket.handler.js';
import { ListEventsHandler } from '@/in/http/partner-api/list-events.handler.js';
import { PurchaseTicketHandler } from '@/in/http/partner-api/purchase-ticket.handler.js';
import { registerPartnerApi } from '@/in/http/partner-api/partner-api.routes.js';
import { createServer } from '@/in/http/server.js';
import { PaymentWorker } from '@/in/worker/payment-worker.js';
import { workerConfig } from '@/in/worker/worker.config.js';
import { PaymentSimulatedGateway } from '@/out/gateway/payment.simulated.js';
import { AccountPgRepository } from '@/out/postgres/accounts/account.pg.js';
import { SessionPgRepository } from '@/out/postgres/accounts/session.pg.js';
import { EventPgRepository } from '@/out/postgres/events/event.pg.js';
import { DatabaseHealthPgGateway } from '@/out/postgres/health/database-health.pg.js';
import { ChargePgRepository } from '@/out/postgres/sales/charge.pg.js';
import { TicketPgRepository } from '@/out/postgres/sales/ticket.pg.js';
import { createPool } from '@/out/postgres/pool.js';
import { Db } from '@/out/postgres/transaction-context.js';
import { PgUnitOfWork } from '@/out/postgres/unit-of-work.pg.js';

const env = readEnv();

const server = createServer({ handlerTimeoutMs: env.HTTP_HANDLER_TIMEOUT_MS }, describeError, { apiKey: env.PARTNER_API_KEY });
const pool = createPool(
  {
    url: env.DATABASE_URL,
    connectionTimeoutMs: env.DB_CONNECTION_TIMEOUT_MS,
    lockTimeoutMs: env.DB_LOCK_TIMEOUT_MS,
    statementTimeoutMs: env.DB_STATEMENT_TIMEOUT_MS,
    idleInTransactionTimeoutMs: env.DB_IDLE_IN_TRANSACTION_TIMEOUT_MS,
  },
  (error) => server.log.error({ err: error }, 'database connection lost'),
);
const db = new Db(pool);
const unitOfWork = new PgUnitOfWork(db);

// Health
const databaseHealth = new DatabaseHealthPgGateway(db);
const checkHealth = new CheckHealthUseCase(databaseHealth);
const healthHandler = new HealthHandler(checkHealth);
server.get('/health', healthHandler.handle);

// Accounts
const accounts = new AccountPgRepository(db);
const sessions = new SessionPgRepository(db);
const signUp = new SignUpUseCase(accounts, sessions, unitOfWork);
const logIn = new LogInUseCase(accounts, sessions, unitOfWork);
const logOut = new LogOutUseCase(sessions);
const authenticateSession = new AuthenticateSessionUseCase(sessions);
const signUpHandler = new SignUpHandler(signUp);
const logInHandler = new LogInHandler(logIn);
const logOutHandler = new LogOutHandler(logOut);

// Events
const events = new EventPgRepository(db);
const listEvents = new ListEventsUseCase(events);
const createEvent = new CreateEventUseCase(events);
const getEvent = new GetEventUseCase(events);
const publishEvent = new PublishEventUseCase(events, unitOfWork);
const deleteEvent = new DeleteEventUseCase(events, unitOfWork);
const myEventsHandler = new MyEventsHandler(listEvents);
const createEventHandler = new CreateEventHandler(createEvent);

// Sales
const tickets = new TicketPgRepository(db);
const charges = new ChargePgRepository(db);
const paymentGateway = new PaymentSimulatedGateway({ delayFactor: env.PAYMENT_DELAY_FACTOR }, Math.random);
const listEventsOnSale = new ListEventsOnSaleUseCase(events, tickets);
const purchaseTicket = new PurchaseTicketUseCase(events, tickets, charges, paymentGateway, unitOfWork);
const getTicket = new GetTicketUseCase(tickets);
// The edit of an event counts the seats taken (R03), so it belongs to Sales.
const updateEvent = new UpdateEventUseCase(events, tickets, unitOfWork);
const applyDuePayment = new ApplyDuePaymentUseCase(events, tickets, charges, unitOfWork);
const paymentWorker = new PaymentWorker(
  applyDuePayment,
  workerConfig(env.PAYMENT_WORKER_INTERVAL_MS, env.PAYMENT_DELAY_FACTOR),
  server.log,
);
const listEventsHandler = new ListEventsHandler(listEventsOnSale);
const purchaseTicketHandler = new PurchaseTicketHandler(purchaseTicket);
const getTicketHandler = new GetTicketHandler(getTicket);
const listMyTickets = new ListMyTicketsUseCase(tickets);
const myTicketsHandler = new MyTicketsHandler(listMyTickets);
const showcaseHandler = new ShowcaseHandler(listEventsOnSale);
const getEventOnSale = new GetEventOnSaleUseCase(events, tickets);
const showEventHandler = new ShowEventHandler(getEventOnSale);
const purchaseTicketPageHandler = new PurchaseTicketPageHandler(getEventOnSale, purchaseTicket);
const checkInTicket = new CheckInTicketUseCase(events, tickets, unitOfWork);
// The cancellation settles the tickets (R11), so it belongs to Sales too.
const cancelEvent = new CancelEventUseCase(events, tickets, unitOfWork);

// Dashboard
const getDashboard = new GetDashboardUseCase(events, tickets);
const manageEventPage = new ManageEventPage(getDashboard);
// The handlers of Events and Sales that answer with the management page, which has the dashboard.
const manageEventHandler = new ManageEventHandler(getEvent, updateEvent, getTicket, manageEventPage);
const publishEventHandler = new PublishEventHandler(getEvent, publishEvent, manageEventPage);
const deleteEventHandler = new DeleteEventHandler(getEvent, deleteEvent, manageEventPage);
const checkInHandler = new CheckInHandler(getEvent, checkInTicket, manageEventPage);
const cancelEventHandler = new CancelEventHandler(getEvent, cancelEvent, manageEventPage);

registerAssets(server);
registerPages(server, authenticateSession, {
  public: [
    { method: 'GET', url: '/', handler: showcaseHandler.show },
    { method: 'GET', url: '/events/:id', handler: showEventHandler.show },
    { method: 'GET', url: '/signup', handler: signUpHandler.show },
    { method: 'POST', url: '/signup', handler: signUpHandler.submit },
    { method: 'GET', url: '/login', handler: logInHandler.show },
    { method: 'POST', url: '/login', handler: logInHandler.submit },
    { method: 'POST', url: '/logout', handler: logOutHandler.submit },
  ],
  organizer: [
    { method: 'GET', url: '/', handler: myEventsHandler.redirect },
    { method: 'GET', url: '/events', handler: myEventsHandler.show },
    { method: 'GET', url: '/events/new', handler: createEventHandler.show },
    { method: 'POST', url: '/events', handler: createEventHandler.submit },
    { method: 'GET', url: '/events/:id', handler: manageEventHandler.show },
    { method: 'POST', url: '/events/:id', handler: manageEventHandler.submit },
    { method: 'GET', url: '/events/:id/publication', handler: publishEventHandler.show },
    { method: 'POST', url: '/events/:id/publication', handler: publishEventHandler.submit },
    { method: 'GET', url: '/events/:id/deletion', handler: deleteEventHandler.show },
    { method: 'POST', url: '/events/:id/deletion', handler: deleteEventHandler.submit },
    { method: 'GET', url: '/events/:id/cancellation', handler: cancelEventHandler.show },
    { method: 'POST', url: '/events/:id/cancellation', handler: cancelEventHandler.submit },
    { method: 'GET', url: '/events/:id/check-ins', handler: checkInHandler.redirect },
    { method: 'POST', url: '/events/:id/check-ins', handler: checkInHandler.submit },
  ],
  participant: [
    { method: 'GET', url: '/my-tickets', handler: myTicketsHandler.show },
    { method: 'POST', url: '/events/:id/purchases', handler: purchaseTicketPageHandler.submit },
  ],
});

registerPartnerApi(server, { apiKey: env.PARTNER_API_KEY }, { listEvents: listEventsHandler, purchaseTicket: purchaseTicketHandler, getTicket: getTicketHandler });

// Without this, "down" would cut a request or a transaction in the middle.
async function shutDown(): Promise<void> {
  server.log.info('SIGTERM received, closing');
  // The sweep that is running ends first: a transaction cut in the middle would leave the answer for the next sweep.
  await paymentWorker.stop();
  await server.close();
  await pool.end();
}
process.once('SIGTERM', () => void shutDown());

await server.listen({ host: '0.0.0.0', port: env.PORT });
paymentWorker.start();
