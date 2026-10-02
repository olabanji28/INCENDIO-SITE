export type ProductStatus = "preorder" | "ready";
export type OrderStatus = "reserved" | "balance_due" | "fulfilled";
export type LetterKind = "receipt" | "ready" | "fulfilled";

export type Product = {
  id: string;
  name: string;
  story: string;
  fabric: string;
  priceNgn: number;
  holdNgn: number;
  image: string;
  sizes: string[];
  status: ProductStatus;
  lead: string;
};

export type Letter = {
  id: number;
  orderId: string;
  kind: LetterKind;
  subject: string;
  toEmail: string;
  toName: string;
  body: string;
  createdAt: string;
};

export type HouseOrder = {
  id: string;
  productId: string;
  productName: string;
  image: string;
  size: string;
  qty: number;
  unitPriceNgn: number;
  depositNgn: number;
  balanceNgn: number;
  status: OrderStatus;
  deliveryName: string | null;
  deliveryPhone: string | null;
  deliveryAddress: string | null;
  deliveryCity: string | null;
  deliveryNote: string | null;
  createdAt: string;
};

export type AccountDesk = {
  orders: HouseOrder[];
  letters: Letter[];
};

export type AtelierLook = {
  id: string;
  name: string;
  status: ProductStatus;
  holds: number;
};

export type AtelierHold = {
  id: string;
  email: string;
  name: string;
  productName: string;
  size: string;
  qty: number;
  depositNgn: number;
  balanceNgn: number;
  status: OrderStatus;
  city: string | null;
  address: string | null;
  phone: string | null;
};

export type AtelierMember = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  orders: number;
};

export type AtelierDesk = {
  looks: AtelierLook[];
  holds: AtelierHold[];
  members: AtelierMember[];
};
