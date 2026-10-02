alter table products add column if not exists hold_ngn integer;

delete from letters
where order_id in (
  select id from orders
  where product_id in (
    'ember-coat', 'ash-shirt', 'night-trouser', 'cinder-column', 'flame-knit', 'coal-jacket'
  )
);

delete from orders
where product_id in (
  'ember-coat', 'ash-shirt', 'night-trouser', 'cinder-column', 'flame-knit', 'coal-jacket'
);

delete from products
where id in (
  'ember-coat', 'ash-shirt', 'night-trouser', 'cinder-column', 'flame-knit', 'coal-jacket'
);

insert into products (id, name, story, fabric, price_ngn, hold_ngn, image, sizes, status, lead, sort_order)
values
  (
    'future-seeker-white',
    'Future Seeker Tee (White)',
    'A white 100% cotton tee. A small Incendio mark sits on the chest. The back reads Escape The Ordinary, with Future Seeker across it and No Turning Back underneath.',
    '100% Cotton',
    15000,
    7000,
    '/looks/future-seeker-white.jpg',
    'M,L,XL,XXL',
    'preorder',
    'Pay ₦7,000 now to secure your spot. The balance of ₦8,000 is due when the tee is ready, before delivery is arranged.',
    1
  ),
  (
    'future-seeker-black',
    'Future Seeker Tee (Black)',
    'A black 100% cotton tee. A small Incendio mark sits on the chest. The back reads Escape The Ordinary, with Future Seeker across it and No Turning Back underneath.',
    '100% Cotton',
    15000,
    7000,
    '/looks/future-seeker-black.jpg',
    'M,L,XL,XXL',
    'preorder',
    'Pay ₦7,000 now to secure your spot. The balance of ₦8,000 is due when the tee is ready, before delivery is arranged.',
    2
  ),
  (
    'future-seeker-red',
    'Future Seeker Tee (Red)',
    'A red 100% cotton tee. A small Incendio mark sits on the chest. The back reads Escape The Ordinary, with Future Seeker across it and No Turning Back underneath.',
    '100% Cotton',
    15000,
    7000,
    '/looks/future-seeker-red.jpg',
    'M,L,XL,XXL',
    'preorder',
    'Pay ₦7,000 now to secure your spot. The balance of ₦8,000 is due when the tee is ready, before delivery is arranged.',
    3
  )
on conflict (id) do update set
  name = excluded.name,
  story = excluded.story,
  fabric = excluded.fabric,
  price_ngn = excluded.price_ngn,
  hold_ngn = excluded.hold_ngn,
  image = excluded.image,
  sizes = excluded.sizes,
  status = excluded.status,
  lead = excluded.lead,
  sort_order = excluded.sort_order;
