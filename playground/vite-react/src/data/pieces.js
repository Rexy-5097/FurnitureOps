// Plain data module (ES module export). Prices in rupees.
export const PIECES = [
  { id: 'aurelio-sofa', name: 'Aurelio Three-Seat Sofa', category: 'seating', origin: 'Milan', price: 284000, stock: 4 },
  { id: 'kaya-table', name: 'Kaya Live-Edge Table', category: 'tables', origin: 'Jodhpur', price: 196500, stock: 2 },
  { id: 'orla-chair', name: 'Orla Lounge Chair', category: 'seating', origin: 'Oslo', price: 88000, stock: 9 },
  { id: 'dome-lamp', name: 'Dome Table Lamp', category: 'lighting', origin: 'Lyon', price: 32400, stock: 15 },
  { id: 'lumen-lamp', name: 'Lumen Arc Floor Lamp', category: 'lighting', origin: 'Eindhoven', price: 46800, stock: 0 },
  { id: 'sefa-sideboard', name: 'Sefa Sideboard', category: 'storage', origin: 'Kyoto', price: 158000, stock: 3 },
];

export const CATEGORIES = ['all', ...new Set(PIECES.map((p) => p.category))];
