import { TYPE_LABELS, formatCents } from '@pitayapay/shared'

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

function formatMonth(monthKey) {
  const [year, month] = monthKey.split('-')
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

// Transactions come sorted by date from the API, so each month is a contiguous run.
function groupByMonth(transactions) {
  const groups = new Map()
  for (const transaction of transactions) {
    const monthKey = transaction.date.slice(0, 7)
    if (!groups.has(monthKey)) groups.set(monthKey, [])
    groups.get(monthKey).push(transaction)
  }
  return [...groups]
}

function TransactionCard({ transaction: t, onOpen }) {
  return (
    <li>
      <button type="button" className={`transaction-card ${t.type}`} onClick={onOpen}>
        <span className="card-top">
          <span className="card-description">{t.description}</span>
          <span className="card-amount">{formatCents(t.amountCents)}</span>
        </span>
        <span className="card-meta">
          {formatDate(t.date)} · {TYPE_LABELS[t.type]} · {t.category}
        </span>
      </button>
    </li>
  )
}

export default function TransactionList({ transactions, filtered, onOpen }) {
  if (transactions.length === 0) {
    return (
      <p className="empty">
        {filtered
          ? 'Nenhum lançamento encontrado com esses filtros.'
          : 'Nenhum lançamento ainda. Mande uma mensagem para o bot no Telegram!'}
      </p>
    )
  }

  return groupByMonth(transactions).map(([monthKey, monthTransactions]) => (
    <section key={monthKey} className="month-group">
      <h2 className="month-title">{formatMonth(monthKey)}</h2>
      <ul className="transaction-list">
        {monthTransactions.map((t) => (
          <TransactionCard key={t.id} transaction={t} onOpen={() => onOpen(t.id)} />
        ))}
      </ul>
    </section>
  ))
}
