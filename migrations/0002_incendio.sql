create table if not exists products (
  id text primary key,
  name text not null,
  story text not null,
  fabric text not null,
  price_ngn integer not null,
  image text not null,
  sizes text not null,
  status text not null default 'preorder',
  lead text not null,
  sort_order integer not null
);

create table if not exists orders (
  id text primary key,
  user_id text not null,
  product_id text not null references products (id),
  size text not null,
  qty integer not null,
  unit_price_ngn integer not null,
  deposit_ngn integer not null,
  balance_ngn integer not null,
  status text not null,
  delivery_name text,
  delivery_phone text,
  delivery_address text,
  delivery_city text,
  delivery_note text,
  created_at timestamptz not null default now(),
  ready_at timestamptz,
  completed_at timestamptz
);

create index if not exists orders_user_id_idx on orders (user_id);
create index if not exists orders_product_id_idx on orders (product_id);

create table if not exists letters (
  id serial primary key,
  user_id text not null,
  order_id text not null references orders (id),
  kind text not null,
  subject text not null,
  to_email text not null,
  to_name text not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (order_id, kind)
);

create index if not exists letters_user_id_idx on letters (user_id);

insert into products (id, name, story, fabric, price_ngn, image, sizes, status, lead, sort_order)
values
  (
    'ember-coat',
    'The Ember Coat',
    'A long charcoal overcoat. The copper silk lining only shows when you move.',
    'Wool melton, silk lining',
    248000,
    '/looks/ember-coat.jpg',
    'XS,S,M,L,XL',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    1
  ),
  (
    'ash-shirt',
    'The Ash Shirt',
    'Ivory poplin with a covered placket and a collar that stays put.',
    'Cotton poplin',
    72000,
    '/looks/ash-shirt.jpg',
    'XS,S,M,L,XL',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    2
  ),
  (
    'night-trouser',
    'The Night Trouser',
    'Wide, high, and quiet. Wool that falls instead of clinging.',
    'Wool twill',
    96000,
    '/looks/night-trouser.jpg',
    'XS,S,M,L,XL',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    3
  ),
  (
    'cinder-column',
    'The Cinder Column',
    'A floor-length column in burnt sienna, with one seam down the back.',
    'Silk-wool',
    164000,
    '/looks/cinder-column.jpg',
    'XS,S,M,L',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    4
  ),
  (
    'flame-knit',
    'The Flame Knit',
    'Fine merino in ember. Light enough for a Lagos evening, warm enough for a cold room.',
    'Merino wool',
    88000,
    '/looks/flame-knit.jpg',
    'XS,S,M,L,XL',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    5
  ),
  (
    'coal-jacket',
    'The Coal Jacket',
    'Waxed cotton, horn buttons, and a pocket that actually holds something.',
    'Waxed cotton',
    186000,
    '/looks/coal-jacket.jpg',
    'XS,S,M,L,XL',
    'preorder',
    'Cut to order. About five weeks after the cloth is released.',
    6
  )
on conflict (id) do nothing;
