create table if not exists payments (
  reference text primary key,
  user_id text not null,
  product_id text not null,
  size text not null,
  qty integer not null,
  amount_kobo integer not null,
  status text not null,
  order_id text,
  created_at timestamptz not null default now()
);
