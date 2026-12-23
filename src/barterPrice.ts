export interface BarterPayment { trinkets: number; reputation: number; inventoryItemIds: string[] }

/** Every way of making up exactly what is owed (p.35), Trinkets first, with what each one leaves behind. */
export const barterPayments = (
  owed: number,
  items: ReadonlyArray<{ id: string; name: string; value: number }>,
  trinkets: number,
  reputation: number
): Array<{ payment: BarterPayment; words: string; left: string }> => owed <= 0 ? [] : Array.from({ length: items.length + 1 }, (_, count) => {
  const given = items.slice(0, count);
  const rest = owed - given.reduce((sum, item) => sum + item.value, 0);
  if (rest < 0) return [];
  return Array.from({ length: rest + 1 }, (_, points) => ({ given, trinkets: rest - points, reputation: points }));
}).flat().filter(row => row.trinkets <= trinkets && row.reputation <= reputation).map(row => ({
  payment: { trinkets: row.trinkets, reputation: row.reputation, inventoryItemIds: row.given.map(item => item.id) },
  words: [
    ...row.given.map(item => item.name),
    ...(row.trinkets > 0 ? [`장신구 ${row.trinkets}개`] : []),
    ...(row.reputation > 0 ? [`길드 명성 ${row.reputation}`] : [])
  ].join(', '),
  left: `남는 장신구 ${trinkets - row.trinkets}개${row.reputation > 0 ? `, 길드 명성 ${reputation - row.reputation}` : ''}`
}));
