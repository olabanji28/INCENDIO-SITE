export function quote(priceNgn: number, holdNgn: number, qty = 1): { total: number; deposit: number; balance: number } {
  const total = priceNgn * qty;
  const deposit = holdNgn * qty;
  return { total, deposit, balance: total - deposit };
}

export function formatNaira(amount: number): string {
  const digits = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(amount);
  return `₦${digits}`;
}
