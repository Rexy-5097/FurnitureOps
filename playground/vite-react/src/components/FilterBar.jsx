/** Controlled inputs: the parent owns the values (lifting state up). */
export default function FilterBar({ categories, category, onCategory, query, onQuery }) {
  return (
    <div className="filters">
      <input type="search" placeholder="Search pieces" value={query} onChange={(e) => onQuery(e.target.value)} aria-label="Search pieces" />
      <div role="group" aria-label="Category">
        {categories.map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => onCategory(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
