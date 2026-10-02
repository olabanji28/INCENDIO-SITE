insert into products (id, name, story, fabric, price_ngn, hold_ngn, image, sizes, status, lead, sort_order)
values
  (
    'incendio-classic',
    'Incendio Classic',
    'A white tee. A small Incendio mark sits on the chest. The back carries a visored profile.',
    '100% Cotton',
    15000,
    7000,
    '/looks/incendio-classic.jpg',
    'M,L,XL,XXL',
    'preorder',
    'Pay ₦7,000 now to secure your spot. The balance of ₦8,000 is due when the tee is ready, before delivery is arranged.',
    0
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
