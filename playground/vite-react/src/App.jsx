import { useMemo, useState } from 'react';
import FilterBar from './components/FilterBar.jsx';
import PieceCard from './components/PieceCard.jsx';
import { CATEGORIES, PIECES } from './data/pieces.js';

/**
 * Root component: holds the state, derives the visible list, and composes
 * child components through props.
 */
export default function App() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [saved, setSaved] = useState([]); // array of ids

  // Derived data: recomputed from state, never stored separately.
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return PIECES.filter((p) => category === 'all' || p.category === category).filter((p) =>
      needle ? `${p.name} ${p.origin}`.toLowerCase().includes(needle) : true,
    );
  }, [query, category]);

  // Immutable update: build a new array instead of pushing into the old one.
  const toggleSave = (id) => setSaved((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <main>
      <header>
        <p className="eyebrow">INT252 · Vite + React</p>
        <h1>FurnitureOps Lite</h1>
        <p className="muted">
          {visible.length} of {PIECES.length} pieces · {saved.length} saved
        </p>
      </header>

      <FilterBar categories={CATEGORIES} category={category} onCategory={setCategory} query={query} onQuery={setQuery} />

      {visible.length === 0 ? (
        <p className="empty">No pieces match “{query}”.</p>
      ) : (
        <section className="grid">
          {visible.map((piece) => (
            <PieceCard key={piece.id} piece={piece} saved={saved.includes(piece.id)} onToggleSave={toggleSave} />
          ))}
        </section>
      )}
    </main>
  );
}
