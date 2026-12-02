export const MithuraHistory = ({ entries = [], onClose }) => (
  <section className="glass rounded-xl p-4" aria-label="MITHURA history">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-white">MITHURA history</h2>
      {onClose && <button className="rounded-md border px-3 py-1 text-sm" onClick={onClose}>Close history</button>}
    </div>
    <p className="mt-2 text-sm text-slate-400">Completions, all-tasks bonuses, streak bonuses, spending, and corrections.</p>
    {entries.some(entry => entry.reconstructed) && <p className="mt-1 text-xs text-slate-400">
      Earlier entries are reconstructed from saved records using the settings available when history tracking started.
      Earlier edit timestamps and rates were not stored. New changes are recorded individually.
    </p>}
    <ol className="mt-3 max-h-96 space-y-2 overflow-y-auto" aria-label="MITHURA transactions">
      {[...entries].map((entry, index) => ({ ...entry, order: index }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.order - a.order).map(entry => (
          <li key={entry.id} className="flex justify-between gap-4 rounded-md border border-white/10 p-3">
            <div className="min-w-0">
              <p className="break-words text-sm text-white">{entry.label}</p>
              <p className="text-xs text-slate-400">{entry.date || 'Earlier balance'}
                {entry.sourceDate && entry.sourceDate !== entry.date ? ` · For ${entry.sourceDate}` : ''}
                {entry.reconstructed ? ' · Reconstructed' : ''}</p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-brand-100">{entry.amount > 0 ? '+' : ''}{entry.amount} MITHURA</span>
          </li>
        ))}
    </ol>
    {!entries.length && <p className="mt-3 text-sm text-slate-400">No MITHURA transactions yet.</p>}
  </section>
)
