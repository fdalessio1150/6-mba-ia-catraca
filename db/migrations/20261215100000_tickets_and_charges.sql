-- Um ingresso ocupa a vaga enquanto está pendente ou confirmado (R05). Os status cancelled e refunded entram com a F07.
create table tickets (
  id text primary key,
  event_id text not null references events (id),
  -- 8 caracteres do alfabeto sem 0, O, 1 e I (R09); a restrição única é o que garante que nunca se repete.
  code text not null unique check (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'),
  status text not null check (status in ('pending', 'confirmed', 'declined')),
  -- O preço do evento no momento da compra.
  price_cents integer not null check (price_cents > 0),
  -- Quem comprou: o e-mail informado pelo parceiro ou a conta do participante, exatamente um dos dois.
  buyer_email text,
  account_id text references accounts (id),
  -- Nulo até o check-in.
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  check ((buyer_email is null) <> (account_id is null))
);

create index tickets_event_id_idx on tickets (event_id);

-- A resposta do gateway, gravada na compra e aplicada pelo worker quando vence.
create table charges (
  ticket_id text primary key references tickets (id),
  approved boolean not null,
  respond_at timestamptz not null,
  -- Nulo até a resposta ser aplicada.
  processed_at timestamptz
);

-- A varredura do worker olha só o que ainda falta responder.
create index charges_due_idx on charges (respond_at) where processed_at is null;
