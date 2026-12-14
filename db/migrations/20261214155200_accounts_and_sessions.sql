create table accounts (
  id text primary key,
  role text not null check (role in ('organizer', 'participant')),
  name text not null,
  -- Sempre em minúsculas: quem grava normaliza antes.
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  -- O token fica só no cookie: uma cópia do banco não dá acesso a ninguém.
  token_hash text primary key,
  account_id text not null references accounts (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index sessions_account_id_idx on sessions (account_id);
