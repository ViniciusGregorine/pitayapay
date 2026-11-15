import { useEffect, useState } from 'react'
import { formatCents } from '@pitayapay/shared'
import { loginFromUrl, hasSession, fetchTransactions, updateTransaction, deleteTransaction } from './api.js'
import EditRow from './EditRow.jsx'
import Filters, { NO_FILTERS } from './Filters.jsx'
import TransactionList from './TransactionList.jsx'
import BalanceChart from './BalanceChart.jsx'
import logo from './assets/pitayapay-logo-header.png'

const NO_SESSION_MESSAGE = 'Envie /painel para o bot no Telegram para receber seu link de acesso.'
const RELOAD_FAILED_MESSAGE = 'Não foi possível atualizar a lista.'

function Totals({ totals }) {
  const balance = totals.incomeCents - totals.expenseCents
  return (
    <section className="totals" aria-label="Resumo">
      <div className="balance">
        <span>Saldo</span>
        <strong>{formatCents(balance)}</strong>
      </div>
      <div className="income">
        <span>Receitas</span>
        <strong>{formatCents(totals.incomeCents)}</strong>
      </div>
      <div className="expense">
        <span>Despesas</span>
        <strong>{formatCents(totals.expenseCents)}</strong>
      </div>
    </section>
  )
}

async function startSession() {
  await loginFromUrl()
  if (!hasSession()) throw new Error(NO_SESSION_MESSAGE)
}

// The magic link is single-use, so the login must not run twice (e.g. StrictMode effects).
let sessionRequest
function startSessionOnce() {
  sessionRequest ??= startSession()
  return sessionRequest
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState(NO_FILTERS)

  // A response for filters that already changed again is ignored, so the list never goes back to old filters.
  useEffect(() => {
    let stale = false
    startSessionOnce()
      .then(() => fetchTransactions(filters))
      .then((result) => {
        if (stale) return
        setData(result)
        setError(null)
      })
      .catch((err) => !stale && setError(err.message))
    return () => {
      stale = true
    }
  }, [filters])

  // Runs after the sheet is already closed, so a failure is shown on the main screen instead of being lost with it.
  async function reload() {
    try {
      setData(await fetchTransactions(filters))
      setError(null)
    } catch (err) {
      setError(`${RELOAD_FAILED_MESSAGE} ${err.message}`)
    }
  }

  // Save/delete errors are thrown back to the edit sheet, which stays open so nothing typed is lost.
  async function handleSave(id, fields) {
    await updateTransaction(id, fields)
    setEditingId(null)
    await reload()
  }

  async function handleDelete(id) {
    await deleteTransaction(id)
    setEditingId(null)
    await reload()
  }

  const editing = data?.transactions.find((t) => t.id === editingId)
  const activeFilterCount = Object.values(filters).filter(Boolean).length

  return (
    <>
      <header className="app-header">
        <h1 className="brand">
          <img src={logo} alt="pitayapay" className="logo" width="178" height="48" />
        </h1>
        {data && (
          <button type="button" className="filter-button secondary" onClick={() => setFiltersOpen(true)}>
            Filtros{activeFilterCount > 0 && ` (${activeFilterCount})`}
          </button>
        )}
      </header>

      <main>
        {error && <p className="error">{error}</p>}
        {!error && !data && <p className="empty">Carregando…</p>}
        {data && (
          <>
            <Totals totals={data.totals} />
            <BalanceChart transactions={data.transactions} />
            <TransactionList
              transactions={data.transactions}
              filtered={activeFilterCount > 0}
              onOpen={setEditingId}
            />
          </>
        )}
      </main>

      {filtersOpen && (
        <Filters
          filters={filters}
          onApply={(next) => {
            setFilters(next)
            setFiltersOpen(false)
          }}
          onClose={() => setFiltersOpen(false)}
        />
      )}

      {editing && (
        <EditRow
          key={editing.id}
          transaction={editing}
          onSave={(fields) => handleSave(editing.id, fields)}
          onDelete={() => handleDelete(editing.id)}
          onClose={() => setEditingId(null)}
        />
      )}
    </>
  )
}
