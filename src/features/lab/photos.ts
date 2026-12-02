import type { Category } from './schema';

/**
 * Editorial stock photography for the storefront home, served from the
 * Unsplash CDN (free to use under the Unsplash licence) and resized by
 * next/image. `tint` is the photo's dominant colour, shown while it loads.
 */

export type Photo = { src: string; alt: string; tint: string };

const unsplash = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=2400`;

export const PHOTOS = {
  hero: {
    src: unsplash('photo-1762544968153-b9b47435fefd'),
    alt: 'Bright living room with two cognac leather lounge chairs by a fireplace',
    tint: '#d9cfc4',
  },
  living: {
    src: unsplash('photo-1762529716272-b316f61502e7'),
    alt: 'Neutral living room with a linen sofa, a low wooden coffee table and tall windows',
    tint: '#d8d2ca',
  },
  dining: {
    src: unsplash('photo-1773578978637-c9771e7a9913'),
    alt: 'Open dining room with a long oak table beneath a ring chandelier',
    tint: '#dcd6ce',
  },
  study: {
    src: unsplash('photo-1633505412556-82c0921e8f4a'),
    alt: 'Black dining chairs around a walnut table, with a round mirror and a view of green hills',
    tint: '#cfc8bd',
  },
  bedroom: {
    src: unsplash('photo-1657524497244-a58edfcec6eb'),
    alt: 'Quiet white bedroom with a low bed and a small bedside table',
    tint: '#e4e1dc',
  },
  workshop: {
    src: unsplash('photo-1788296817269-8df0458ab799'),
    alt: 'Hand tools laid out on a workbench in a sunlit woodworking shop',
    tint: '#7a5a3e',
  },
  hands: {
    src: unsplash('photo-1659930087003-2d64e33181f7'),
    alt: 'A maker marking a line on a pale wooden board with a pencil',
    tint: '#b69a7a',
  },
  console: {
    src: unsplash('photo-1643148636639-c4f28543a5cc'),
    alt: 'Rattan-front console against a deep green wall, with a vase of white flowers',
    tint: '#3e4a40',
  },
} satisfies Record<string, Photo>;

/** One photo per category for the "shop by room" grid. */
export const CATEGORY_PHOTOS: Record<Category, Photo> = {
  seating: {
    src: unsplash('photo-1763279934323-edb3735f6a6e'),
    alt: 'Oatmeal bouclé armchair with an oak frame on a pale wooden floor',
    tint: '#e2ddd6',
  },
  tables: {
    src: unsplash('photo-1602872030490-4a484a7b3ba6'),
    alt: 'White oak dining table with cream upholstered chairs in a sunny room',
    tint: '#e6e0d8',
  },
  lighting: {
    src: unsplash('photo-1568482224714-7843360d588a'),
    alt: 'Three slatted wooden pendant lamps glowing against a dark wall',
    tint: '#3a2f27',
  },
  storage: {
    src: unsplash('photo-1580628881159-4eae247a6bf5'),
    alt: 'Open teak shelving unit with slim vertical dividers',
    tint: '#6b3a22',
  },
  beds: {
    src: unsplash('photo-1630835016331-1a9b60581820'),
    alt: 'Oak bedside chest with two drawers next to a made bed',
    tint: '#8a6a4c',
  },
  decor: {
    src: unsplash('photo-1631125915902-d8abe9225ff2'),
    alt: 'Three hand-thrown clay vases on a concrete plinth',
    tint: '#cfc6ba',
  },
};
