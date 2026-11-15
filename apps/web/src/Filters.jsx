import { useState } from 'react'
import { CATEGORIES, TRANSACTION_TYPES, TYPE_LABELS } from '@pitayapay/shared'
import Sheet from './Sheet.jsx'

export const NO_FILTERS = { from: '', to: '', type: '', category: '' }

// Edits a draft; nothing reaches the list until "Aplicar".
export default function Filters({ filters, onApply, onClose }) {
  const [draft, setDraft] = useState(filters)

  const bind = (field) => ({
    value: draft[field],
    onChange: (event) => setDraft({ ...draft, [field]: event.target.value }),
  })

  return (
    <Sheet title="Filtros" onClose={onClose}>
      <form
        className="stacked-form"
        onSubmit={(event) => {
          event.preventDefault()
          onApply(draft)
        }}
      >
        <label>De
          <input type="date" max={draft.to || undefined} {...bind('from')} />
        </label>
        <label>Até
          <input type="date" min={draft.from || undefined} {...bind('to')} />
        </label>
        <label>Tipo
          <select {...bind('type')}>
            <option value="">Receitas e despesas</option>
            {TRANSACTION_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
          </select>
        </label>
        <label>Categoria
          <select {...bind('category')}>
            <option value="">Todas as categorias</option>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>

        <button type="submit" className="button-block">Aplicar filtros</button>
        <button type="button" className="button-block secondary" onClick={() => setDraft(NO_FILTERS)}>
          Limpar campos
        </button>
      </form>
    </Sheet>
  )
}
