create table if not exists welcome_mails (
  user_id text primary key,
  sent_at timestamptz not null default now()
);
