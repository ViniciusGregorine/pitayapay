// One point per date with the running balance (cents) after that day's transactions.
export function buildBalanceSeries(transactions) {
  const byDate = [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const points = []
  let balanceCents = 0

  for (const t of byDate) {
    balanceCents += t.type === 'income' ? t.amountCents : -t.amountCents
    const last = points[points.length - 1]
    if (last?.date === t.date) last.balanceCents = balanceCents
    else points.push({ date: t.date, balanceCents })
  }
  return points
}
