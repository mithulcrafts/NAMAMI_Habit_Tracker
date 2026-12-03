export const QuoteCard = ({ quote, category, onCategoryChange }) => {
  return (
    <div className="flex flex-col gap-2 border-t border-[var(--border-color)] pt-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm italic" style={{ color: 'var(--text-secondary)' }}>
        &ldquo;{quote}&rdquo;
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <label htmlFor="quote-category-select" className="sr-only">Quote category</label>
        <select
          id="quote-category-select"
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="px-2.5 py-1 font-meta text-xs"
        >
          <option value="general">General</option>
          <option value="gita">Bhagavad Gita</option>
        </select>
      </div>
    </div>
  )
}
