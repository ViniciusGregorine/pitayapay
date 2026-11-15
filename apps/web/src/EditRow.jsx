import { useState } from 'react'
import { CATEGORIES, TRANSACTION_TYPES, TYPE_LABELS, parseAmountToCents, centsToAmountInput } from '@pitayapay/shared'
import Sheet from './Sheet.jsx'

const INVALID_AMOUNT_MESSAGE = 'Informe um valor válido, por exemplo 1.250,00.'

// Errors stay inside the sheet, which stays open so nothing typed is lost.
export default function EditRow({ transaction, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({ ...transaction, amount: centsToAmountInput(transaction.amountCents) })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const bind = (field) => ({
    value: form[field],
    onChange: (event) => setForm({ ...form, [field]: event.target.value }),
  })

  async function run(action) {
    setError(null)
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    const amountCents = parseAmountToCents(form.amount)
    if (!amountCents) return setError(INVALID_AMOUNT_MESSAGE)

    const { type, date, category, description } = form
    run(() => onSave({ type, amountCents, date, category, description }))
  }

  return (
    <Sheet title="Editar lançamento" onClose={onClose}>
      <form className="stacked-form" onSubmit={handleSubmit}>
        <label>Data
          <input type="date" required {...bind('date')} />
        </label>
        <label>Tipo
          <select {...bind('type')}>
            {TRANSACTION_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
          </select>
        </label>
        <label>Valor (R$)
          <input inputMode="decimal" required {...bind('amount')} />
        </label>
        <label>Categoria
          <select {...bind('category')}>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>Descrição
          <input placeholder="Descrição" {...bind('description')} />
        </label>

        {error && <p className="error" role="alert">{error}</p>}

        <button type="submit" className="button-block" disabled={busy}>
          {busy && !confirmingDelete ? 'Salvando…' : 'Salvar'}
        </button>

        {confirmingDelete ? (
          <div className="confirm-delete">
            <p>Excluir este lançamento? Essa ação não pode ser desfeita.</p>
            <button type="button" className="button-block danger-solid" disabled={busy} onClick={() => run(onDelete)}>
              {busy ? 'Excluindo…' : 'Sim, excluir'}
            </button>
            <button type="button" className="button-block secondary" disabled={busy} onClick={() => setConfirmingDelete(false)}>
              Não, manter
            </button>
          </div>
        ) : (
          <button type="button" className="button-block danger" disabled={busy} onClick={() => setConfirmingDelete(true)}>
            Excluir lançamento
          </button>
        )}
      </form>
    </Sheet>
  )
}
