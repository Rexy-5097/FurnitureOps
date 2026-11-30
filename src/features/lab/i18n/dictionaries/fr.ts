import type { Dictionary } from './en';

const fr: Dictionary = {
  meta: { title: 'Internationalisation', description: 'Le catalogue du lab FurnitureOps en anglais, hindi et français.' },
  eyebrow: 'Démo d’internationalisation',
  title: 'Des meubles faits pour durer',
  intro:
    'Cette page est générée pour chaque langue grâce au segment [lang] de l’App Router. La langue vient de l’URL, ou de l’en-tête Accept-Language de votre navigateur lorsque vous ouvrez /lab/i18n.',
  language: 'Langue',
  featured: 'Pièces à la une',
  inStock: 'En stock',
  soldOut: 'Épuisé',
  lastN: 'Plus que {n}',
  listed: 'Ajouté le {date}',
  pieces: { one: '{n} pièce', other: '{n} pièces' },
  categories: {
    seating: 'Canapés et fauteuils',
    tables: 'Tables',
    lighting: 'Luminaires',
    storage: 'Rangement',
    beds: 'Lits',
    decor: 'Objets et déco',
  },
  howTitle: 'Comment ça marche',
  how: [
    'Chaque langue est une page statique générée à l’avance (generateStaticParams).',
    'Les textes viennent d’un dictionnaire chargé côté serveur : une seule langue est envoyée au navigateur.',
    'Les prix, les dates et les pluriels utilisent les API Intl pour la langue choisie.',
  ],
  back: 'Retour au lab',
};

export default fr;
