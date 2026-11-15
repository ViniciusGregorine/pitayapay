import { useEffect } from 'react'

// Bottom sheet on mobile, centered dialog on larger screens (see styles.css).
export default function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  const closeOnBackdrop = (event) => event.target === event.currentTarget && onClose()

  return (
    <div className="sheet-backdrop" onClick={closeOnBackdrop}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-header">
          <h2>{title}</h2>
          <button type="button" className="icon-button secondary" aria-label="Fechar" onClick={onClose}>✕</button>
        </header>
        {children}
      </section>
    </div>
  )
}
