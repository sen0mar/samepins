export function priceSummary(items: { price: number; qty: number; name: string }[]): string {
  let total = 0;
  let count = 0;
  const names: string[] = [];
  for (const item of items) {
    total += item.price * item.qty;
    count += item.qty;
    names.push(item.name.toUpperCase());
  }
  const average = count === 0 ? 0 : total / count;
  const label = names.join(', ');
  return `${label}: ${String(total)} for ${String(count)} items, average ${String(average)}`;
}
