const en = {
  meta: { title: 'Internationalisation', description: 'The FurnitureOps lab catalogue in English, Hindi and French.' },
  eyebrow: 'Internationalisation demo',
  title: 'Furniture made to last',
  intro:
    "This page is rendered for each language through the App Router's [lang] segment. The language comes from the URL, or from your browser's Accept-Language header when you open /lab/i18n.",
  language: 'Language',
  featured: 'Featured pieces',
  inStock: 'In stock',
  soldOut: 'Sold out',
  lastN: 'Only {n} left',
  listed: 'Listed {date}',
  pieces: { one: '{n} piece', other: '{n} pieces' },
  categories: {
    seating: 'Sofas & chairs',
    tables: 'Tables',
    lighting: 'Lighting',
    storage: 'Storage',
    beds: 'Beds',
    decor: 'Objects & decor',
  },
  howTitle: 'How it works',
  how: [
    'Each language is a static page built ahead of time (generateStaticParams).',
    'Text comes from a per-language dictionary loaded on the server, so only one language is sent to the browser.',
    'Prices, dates and plurals use the Intl APIs for the chosen locale.',
  ],
  back: 'Back to the lab',
};

export default en;
export type Dictionary = typeof en;
