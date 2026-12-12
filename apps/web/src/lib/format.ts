const currency = import.meta.env.VITE_CURRENCY || 'INR';
const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
function cents(value: string): bigint {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}
export function money(value: string): string {
  const amount = cents(value);
  return currencyFormatter
    .formatToParts(amount / 100n)
    .map((part) =>
      part.type === 'fraction' ? (amount % 100n).toString().padStart(2, '0') : part.value,
    )
    .join('');
}
export function total(value: string, quantity: number): string {
  const amount = cents(value) * BigInt(quantity);
  return `${amount / 100n}.${(amount % 100n).toString().padStart(2, '0')}`;
}
export function dateTime(value: string): string {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}
export function dateParts(value: string) {
  const date = new Date(value);
  return {
    day: new Intl.DateTimeFormat('en-IN', { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(date),
  };
}
export function localDateTime(value: string): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
export function validQuantity(value: string, maximum: number): boolean {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= maximum;
}
