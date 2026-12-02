const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/**
 * Functional component driven entirely by props.
 * Shows JSX expressions ({...}) and conditional rendering (ternary and &&).
 */
export default function PieceCard({ piece, saved, onToggleSave }) {
  const { name, origin, price, stock, category } = piece; // destructuring
  const soldOut = stock === 0;

  return (
    <article className="card">
      <p className="eyebrow">
        {category} · {origin}
      </p>
      <h3>{name}</h3>
      <p className="price">{inr.format(price)}</p>
      <p className={soldOut ? 'stock out' : 'stock'}>{soldOut ? 'Sold out' : `${stock} in stock`}</p>
      {stock > 0 && stock <= 2 && <p className="badge">Last few</p>}
      <button type="button" onClick={() => onToggleSave(piece.id)} aria-pressed={saved}>
        {saved ? '♥ Saved' : '♡ Save'}
      </button>
    </article>
  );
}
