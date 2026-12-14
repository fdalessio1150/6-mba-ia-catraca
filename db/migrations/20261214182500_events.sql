create table events (
  id text primary key,
  -- Sem "on delete cascade": a conta não se apaga enquanto tiver eventos.
  organizer_id text not null references accounts (id),
  name text not null,
  venue text not null,
  starts_at timestamptz not null,
  capacity integer not null check (capacity >= 1),
  price_cents integer not null check (price_cents > 0),
  status text not null check (status in ('draft', 'published')),
  created_at timestamptz not null default now()
);

create index events_organizer_id_idx on events (organizer_id);
