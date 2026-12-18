-- O cancelamento do evento (R11): o evento cancelado, e os ingressos dele estornados ou cancelados.
alter table events
  drop constraint events_status_check,
  add constraint events_status_check check (status in ('draft', 'published', 'cancelled'));

alter table tickets
  drop constraint tickets_status_check,
  add constraint tickets_status_check check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'refunded'));
