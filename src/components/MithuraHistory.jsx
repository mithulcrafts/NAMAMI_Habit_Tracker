export const MithuraHistory = ({ entries = [], onClose }) => (
  <section className="glass p-4" aria-label="MITHURA history">
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2.5">
      <h2 className="font-editorial text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
        MITHURA history
      </h2>
      {onClose && (
        <button
          type="button"
          className="btn-outline px-3 py-1 font-meta text-xs uppercase tracking-wider"
          onClick={onClose}
        >
          Close history
        </button>
      )}
    </div>
    <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
      Completions, all-tasks bonuses, streak bonuses, spending, and corrections.
    </p>
    {entries.some(entry => entry.reconstructed) && (
      <p className="mt-1 font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
        Earlier entries are reconstructed from saved records using the settings available when history tracking started.
        Earlier edit timestamps and rates were not stored. New changes are recorded individually.
      </p>
    )}
    <ol className="mt-3 max-h-96 divide-y divide-[var(--border-subtle)] overflow-y-auto" aria-label="MITHURA transactions">
      {[...entries].map((entry, index) => ({ ...entry, order: index }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.order - a.order).map(entry => (
          <li key={entry.id} className="flex justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <p className="break-words text-sm" style={{ color: 'var(--text-primary)' }}>{entry.label}</p>
              <p className="font-meta text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {entry.date || 'Earlier balance'}
                {entry.sourceDate && entry.sourceDate !== entry.date ? ` · For ${entry.sourceDate}` : ''}
                {entry.reconstructed ? ' · Reconstructed' : ''}
              </p>
            </div>
            <span
              className="font-meta shrink-0 text-xs font-semibold"
              style={{ color: entry.amount > 0 ? 'var(--accent)' : 'var(--text-primary)' }}
            >
              {entry.amount > 0 ? '+' : ''}{entry.amount} MITHURA
            </span>
          </li>
        ))}
    </ol>
    {!entries.length && (
      <p className="mt-3 text-sm" style={{ color: 'var(--text-secondary)' }}>No MITHURA transactions yet.</p>
    )}
  </section>
)
