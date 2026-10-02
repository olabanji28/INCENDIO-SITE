import { timingSafeEqual } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { formatNaira, quote } from "@/lib/money";
import type {
  AccountDesk,
  AtelierDesk,
  HouseOrder,
  Letter,
  LetterKind,
  OrderStatus,
  Product,
  ProductStatus,
} from "@/lib/shop-types";

const ATELIER_PIN = "firstfire";
const FROM_LINE = "Incendio <atelier@incendio.house>";

type UserRow = { name: string; email: string };

function receiptCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let code = "INC-";
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return code;
}

function pinMatches(pin: string): boolean {
  const given = Buffer.from(pin);
  const expected = Buffer.from(ATELIER_PIN);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(given, expected);
}

function assertPin(pin: string): void {
  if (!pinMatches(pin.trim())) {
    throw new Error("That house code is not recognised.");
  }
}

type ProductRow = {
  id: string;
  name: string;
  story: string;
  fabric: string;
  price_ngn: number;
  hold_ngn: number;
  image: string;
  sizes: string;
  status: string;
  lead: string;
};

function mapProduct(row: ProductRow): Product {
  const status: ProductStatus = row.status === "ready" ? "ready" : "preorder";
  return {
    id: row.id,
    name: row.name,
    story: row.story,
    fabric: row.fabric,
    priceNgn: row.price_ngn,
    holdNgn: row.hold_ngn,
    image: row.image,
    sizes: row.sizes.split(","),
    status,
    lead: row.lead,
  };
}

async function userOf(sql: Sql, userId: string): Promise<UserRow> {
  const rows = await sql<UserRow>`
    select "name" as name, "email" as email from "user" where "id" = ${userId}
  `;
  const user = rows[0];
  if (!user) throw new Error("Your account could not be found.");
  return user;
}

function letterBody(
  kind: LetterKind,
  input: {
    name: string;
    productName: string;
    size: string;
    qty: number;
    total: number;
    deposit: number;
    balance: number;
    orderId: string;
    address?: string | null;
    city?: string | null;
  },
): { subject: string; body: string } {
  const greeting = input.name.trim() || "there";
  if (kind === "receipt") {
    return {
      subject: `Your Incendio receipt — ${input.orderId}`,
      body: [
        `Dear ${greeting},`,
        ``,
        `This letter confirms your pre-order with Incendio.`,
        ``,
        `Piece: ${input.productName}`,
        `Size: ${input.size}`,
        `Quantity: ${input.qty}`,
        `Total: ${formatNaira(input.total)}`,
        `Deposit received to secure your spot: ${formatNaira(input.deposit)}`,
        `Balance due when the piece is ready, before delivery: ${formatNaira(input.balance)}`,
        `Receipt: ${input.orderId}`,
        ``,
        `We will write again from ${FROM_LINE} when your cloth is finished. Return to your account then, settle the rest, and tell us where to send it.`,
        ``,
        `— The Atelier`,
      ].join("\n"),
    };
  }
  if (kind === "ready") {
    return {
      subject: `${input.productName} is ready — ${input.orderId}`,
      body: [
        `Dear ${greeting},`,
        ``,
        `Your piece is finished. The balance is now due.`,
        ``,
        `Piece: ${input.productName}`,
        `Size: ${input.size}`,
        `Balance due before delivery: ${formatNaira(input.balance)}`,
        `Receipt: ${input.orderId}`,
        ``,
        `Open your Incendio account, complete payment, and arrange delivery. We will not cut a second one in your place.`,
        ``,
        `— The Atelier`,
      ].join("\n"),
    };
  }
  return {
    subject: `Delivery arranged — ${input.orderId}`,
    body: [
      `Dear ${greeting},`,
      ``,
      `The balance on ${input.productName} is received. Delivery is arranged.`,
      ``,
      `Piece: ${input.productName}`,
      `Size: ${input.size}`,
      `Balance paid: ${formatNaira(input.balance)}`,
      `Send to: ${input.address ?? ""}${input.city ? `, ${input.city}` : ""}`,
      `Receipt: ${input.orderId}`,
      ``,
      `We will be in touch from the atelier when it leaves our hands.`,
      ``,
      `— The Atelier`,
    ].join("\n"),
  };
}

async function insertLetter(
  sql: Sql,
  input: {
    userId: string;
    orderId: string;
    kind: LetterKind;
    toEmail: string;
    toName: string;
    productName: string;
    size: string;
    qty: number;
    total: number;
    deposit: number;
    balance: number;
    address?: string | null;
    city?: string | null;
  },
): Promise<void> {
  const composed = letterBody(input.kind, {
    name: input.toName,
    productName: input.productName,
    size: input.size,
    qty: input.qty,
    total: input.total,
    deposit: input.deposit,
    balance: input.balance,
    orderId: input.orderId,
    address: input.address,
    city: input.city,
  });
  await sql`
    insert into letters (user_id, order_id, kind, subject, to_email, to_name, body)
    values (
      ${input.userId},
      ${input.orderId},
      ${input.kind},
      ${composed.subject},
      ${input.toEmail},
      ${input.toName},
      ${composed.body}
    )
    on conflict (order_id, kind) do nothing
  `;
}

type OrderJoin = {
  id: string;
  product_id: string;
  product_name: string;
  image: string;
  product_status: string;
  size: string;
  qty: number;
  unit_price_ngn: number;
  deposit_ngn: number;
  balance_ngn: number;
  status: string;
  delivery_name: string | null;
  delivery_phone: string | null;
  delivery_address: string | null;
  delivery_city: string | null;
  delivery_note: string | null;
  created_at: string;
};

function mapOrder(row: OrderJoin): HouseOrder {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    image: row.image,
    size: row.size,
    qty: row.qty,
    unitPriceNgn: row.unit_price_ngn,
    depositNgn: row.deposit_ngn,
    balanceNgn: row.balance_ngn,
    status: row.status as OrderStatus,
    deliveryName: row.delivery_name,
    deliveryPhone: row.delivery_phone,
    deliveryAddress: row.delivery_address,
    deliveryCity: row.delivery_city,
    deliveryNote: row.delivery_note,
    createdAt: row.created_at,
  };
}

const ORDER_SELECT = `
  select
    o.id,
    o.product_id,
    p.name as product_name,
    p.image,
    p.status as product_status,
    o.size,
    o.qty,
    o.unit_price_ngn,
    o.deposit_ngn,
    o.balance_ngn,
    o.status,
    o.delivery_name,
    o.delivery_phone,
    o.delivery_address,
    o.delivery_city,
    o.delivery_note,
    to_char(o.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
  from orders o
  join products p on p.id = o.product_id
`;

export async function fetchProducts(): Promise<Product[]> {
  const sql = await getSql();
  const rows = await sql<ProductRow>`
    select id, name, story, fabric, price_ngn, hold_ngn, image, sizes, status, lead
    from products
    order by sort_order
  `;
  return rows.map(mapProduct);
}

export async function fetchProduct(id: string): Promise<Product | null> {
  const sql = await getSql();
  const rows = await sql<ProductRow>`
    select id, name, story, fabric, price_ngn, hold_ngn, image, sizes, status, lead
    from products
    where id = ${id}
  `;
  return rows[0] ? mapProduct(rows[0]) : null;
}

async function syncHolder(sql: Sql, userId: string, user: UserRow): Promise<void> {
  const open = await sql.query<OrderJoin>(`${ORDER_SELECT} where o.user_id = $1`, [userId]);
  for (const row of open) {
    const total = row.unit_price_ngn * row.qty;
    if (row.status === "reserved") {
      await insertLetter(sql, {
        userId,
        orderId: row.id,
        kind: "receipt",
        toEmail: user.email,
        toName: user.name,
        productName: row.product_name,
        size: row.size,
        qty: row.qty,
        total,
        deposit: row.deposit_ngn,
        balance: row.balance_ngn,
      });
      if (row.product_status === "ready") {
        await insertLetter(sql, {
          userId,
          orderId: row.id,
          kind: "ready",
          toEmail: user.email,
          toName: user.name,
          productName: row.product_name,
          size: row.size,
          qty: row.qty,
          total,
          deposit: row.deposit_ngn,
          balance: row.balance_ngn,
        });
        await sql`
          update orders
          set status = 'balance_due', ready_at = coalesce(ready_at, now())
          where id = ${row.id} and user_id = ${userId} and status = 'reserved'
        `;
      }
    }
  }
}

export async function fetchAccount(userId: string): Promise<AccountDesk> {
  const sql = await getSql();
  const user = await userOf(sql, userId);
  await syncHolder(sql, userId, user);
  const orders = await sql<OrderJoin>`
    select
      o.id,
      o.product_id,
      p.name as product_name,
      p.image,
      p.status as product_status,
      o.size,
      o.qty,
      o.unit_price_ngn,
      o.deposit_ngn,
      o.balance_ngn,
      o.status,
      o.delivery_name,
      o.delivery_phone,
      o.delivery_address,
      o.delivery_city,
      o.delivery_note,
      to_char(o.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from orders o
    join products p on p.id = o.product_id
    where o.user_id = ${userId}
    order by o.created_at desc
  `;
  const letters = await sql<{
    id: number;
    order_id: string;
    kind: string;
    subject: string;
    to_email: string;
    to_name: string;
    body: string;
    created_at: string;
  }>`
    select
      id,
      order_id,
      kind,
      subject,
      to_email,
      to_name,
      body,
      to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from letters
    where user_id = ${userId}
    order by created_at desc
  `;
  return {
    orders: orders.map(mapOrder),
    letters: letters.map(
      (row): Letter => ({
        id: row.id,
        orderId: row.order_id,
        kind: row.kind as LetterKind,
        subject: row.subject,
        toEmail: row.to_email,
        toName: row.to_name,
        body: row.body,
        createdAt: row.created_at,
      }),
    ),
  };
}

export async function reservePiece(
  userId: string,
  input: { productId: string; size: string; qty: number },
): Promise<{ orderId: string; letter: Letter }> {
  const sql = await getSql();
  const product = await fetchProduct(input.productId);
  if (!product) throw new Error("That piece is not in the capsule.");
  if (product.status !== "preorder") {
    throw new Error("Pre-order for this piece has closed.");
  }
  if (!product.sizes.includes(input.size)) {
    throw new Error("Choose a size we are cutting.");
  }
  const existing = await sql<{ id: string }>`
    select id from orders
    where user_id = ${userId}
      and product_id = ${product.id}
      and size = ${input.size}
      and status <> 'fulfilled'
  `;
  if (existing[0]) {
    throw new Error("You already hold this piece in that size. See your account.");
  }
  const user = await userOf(sql, userId);
  const total = product.priceNgn * input.qty;
  const { deposit, balance } = quote(product.priceNgn, product.holdNgn, input.qty);
  const orderId = receiptCode();
  await sql`
    insert into orders (
      id, user_id, product_id, size, qty, unit_price_ngn, deposit_ngn, balance_ngn, status
    ) values (
      ${orderId},
      ${userId},
      ${product.id},
      ${input.size},
      ${input.qty},
      ${product.priceNgn},
      ${deposit},
      ${balance},
      'reserved'
    )
  `;
  await insertLetter(sql, {
    userId,
    orderId,
    kind: "receipt",
    toEmail: user.email,
    toName: user.name,
    productName: product.name,
    size: input.size,
    qty: input.qty,
    total,
    deposit,
    balance,
  });
  const letters = await sql<{
    id: number;
    order_id: string;
    kind: string;
    subject: string;
    to_email: string;
    to_name: string;
    body: string;
    created_at: string;
  }>`
    select
      id, order_id, kind, subject, to_email, to_name, body,
      to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from letters
    where order_id = ${orderId} and kind = 'receipt' and user_id = ${userId}
  `;
  const row = letters[0];
  if (!row) throw new Error("The receipt could not be written.");
  return {
    orderId,
    letter: {
      id: row.id,
      orderId: row.order_id,
      kind: "receipt",
      subject: row.subject,
      toEmail: row.to_email,
      toName: row.to_name,
      body: row.body,
      createdAt: row.created_at,
    },
  };
}

export async function completePurchase(
  userId: string,
  input: {
    orderId: string;
    deliveryName: string;
    phone: string;
    address: string;
    city: string;
    note: string;
  },
): Promise<Letter> {
  const sql = await getSql();
  const rows = await sql<OrderJoin>`
    select
      o.id,
      o.product_id,
      p.name as product_name,
      p.image,
      p.status as product_status,
      o.size,
      o.qty,
      o.unit_price_ngn,
      o.deposit_ngn,
      o.balance_ngn,
      o.status,
      o.delivery_name,
      o.delivery_phone,
      o.delivery_address,
      o.delivery_city,
      o.delivery_note,
      to_char(o.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from orders o
    join products p on p.id = o.product_id
    where o.id = ${input.orderId} and o.user_id = ${userId}
  `;
  const order = rows[0];
  if (!order) throw new Error("That pre-order is not on your account.");
  if (order.status !== "balance_due") {
    throw new Error("The balance is not due yet. We will write when the piece is ready.");
  }
  const user = await userOf(sql, userId);
  await sql`
    update orders
    set
      status = 'fulfilled',
      delivery_name = ${input.deliveryName},
      delivery_phone = ${input.phone},
      delivery_address = ${input.address},
      delivery_city = ${input.city},
      delivery_note = ${input.note || null},
      completed_at = now()
    where id = ${order.id} and user_id = ${userId} and status = 'balance_due'
  `;
  const total = order.unit_price_ngn * order.qty;
  await insertLetter(sql, {
    userId,
    orderId: order.id,
    kind: "fulfilled",
    toEmail: user.email,
    toName: user.name,
    productName: order.product_name,
    size: order.size,
    qty: order.qty,
    total,
    deposit: order.deposit_ngn,
    balance: order.balance_ngn,
    address: input.address,
    city: input.city,
  });
  const letters = await sql<{
    id: number;
    order_id: string;
    kind: string;
    subject: string;
    to_email: string;
    to_name: string;
    body: string;
    created_at: string;
  }>`
    select
      id, order_id, kind, subject, to_email, to_name, body,
      to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from letters
    where order_id = ${order.id} and kind = 'fulfilled' and user_id = ${userId}
  `;
  const row = letters[0];
  if (!row) throw new Error("The delivery letter could not be written.");
  return {
    id: row.id,
    orderId: row.order_id,
    kind: "fulfilled",
    subject: row.subject,
    toEmail: row.to_email,
    toName: row.to_name,
    body: row.body,
    createdAt: row.created_at,
  };
}

export async function fetchAtelier(pin: string): Promise<AtelierDesk> {
  assertPin(pin);
  const sql = await getSql();
  const looks = await sql<{
    id: string;
    name: string;
    status: string;
    holds: number;
  }>`
    select
      p.id,
      p.name,
      p.status,
      (count(o.id) filter (where o.status in ('reserved', 'balance_due', 'fulfilled')))::int as holds
    from products p
    left join orders o on o.product_id = p.id
    group by p.id
    order by p.sort_order
  `;
  const holds = await sql<{
    id: string;
    email: string;
    name: string;
    product_name: string;
    size: string;
    qty: number;
    deposit_ngn: number;
    balance_ngn: number;
    status: string;
    city: string | null;
    address: string | null;
    phone: string | null;
  }>`
    select
      o.id,
      u."email" as email,
      u."name" as name,
      p.name as product_name,
      o.size,
      o.qty,
      o.deposit_ngn,
      o.balance_ngn,
      o.status,
      o.delivery_city as city,
      o.delivery_address as address,
      o.delivery_phone as phone
    from orders o
    join "user" u on u."id" = o.user_id
    join products p on p.id = o.product_id
    order by o.created_at desc
  `;
  return {
    looks: looks.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status === "ready" ? "ready" : "preorder",
      holds: Number(row.holds),
    })),
    holds: holds.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      productName: row.product_name,
      size: row.size,
      qty: row.qty,
      depositNgn: row.deposit_ngn,
      balanceNgn: row.balance_ngn,
      status: row.status as OrderStatus,
      city: row.city,
      address: row.address,
      phone: row.phone,
    })),
    members: (
      await sql<{
        id: string;
        name: string;
        email: string;
        created_at: string;
        orders: number;
      }>`
        select
          u."id" as id,
          u."name" as name,
          u."email" as email,
          to_char(u."createdAt" at time zone 'UTC', 'YYYY-MM-DD') as created_at,
          count(o.id)::int as orders
        from "user" u
        left join orders o on o.user_id = u."id"
        group by u."id"
        order by u."createdAt" desc
      `
    ).map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.created_at,
      orders: Number(row.orders),
    })),
  };
}

export async function releasePiece(pin: string, productId: string): Promise<{ written: number }> {
  assertPin(pin);
  const sql = await getSql();
  const products = await sql<{ id: string; name: string; status: string }>`
    select id, name, status from products where id = ${productId}
  `;
  const product = products[0];
  if (!product) throw new Error("That piece is not in the capsule.");
  await sql`update products set status = 'ready' where id = ${product.id}`;
  const waiting = await sql<{
    id: string;
    user_id: string;
    size: string;
    qty: number;
    unit_price_ngn: number;
    deposit_ngn: number;
    balance_ngn: number;
    name: string;
    email: string;
  }>`
    select
      o.id,
      o.user_id,
      o.size,
      o.qty,
      o.unit_price_ngn,
      o.deposit_ngn,
      o.balance_ngn,
      u."name" as name,
      u."email" as email
    from orders o
    join "user" u on u."id" = o.user_id
    where o.product_id = ${product.id} and o.status = 'reserved'
  `;
  for (const row of waiting) {
    await insertLetter(sql, {
      userId: row.user_id,
      orderId: row.id,
      kind: "ready",
      toEmail: row.email,
      toName: row.name,
      productName: product.name,
      size: row.size,
      qty: row.qty,
      total: row.unit_price_ngn * row.qty,
      deposit: row.deposit_ngn,
      balance: row.balance_ngn,
    });
    await sql`
      update orders
      set status = 'balance_due', ready_at = coalesce(ready_at, now())
      where id = ${row.id} and status = 'reserved'
    `;
  }
  return { written: waiting.length };
}
