import { beforeAll, describe, expect, it } from 'vitest';
import {
  createLabDb,
  createPiece,
  deletePiece,
  getMedia,
  getPiece,
  listPieces,
  resetPieces,
  updatePiece,
  type LabDb,
} from './repository';
import { SEED_ITEMS } from './seed';

// Integration tests: real SQL through Drizzle ORM on an in-process Postgres (PGlite).
let db: LabDb;
beforeAll(async () => {
  db = await createLabDb();
});

const NEW_PIECE = {
  name: 'Mira Cane Armchair',
  origin: 'Kolkata, India',
  category: 'seating' as const,
  material: 'Rattan and teak',
  price: 52000,
  quantity_available: 3,
  tone: '#A07850',
  description: 'Hand-woven cane back.',
};

describe('lab repository (Drizzle + PGlite)', () => {
  it('seeds the sample catalogue', async () => {
    const all = await listPieces(db);
    expect(all).toHaveLength(SEED_ITEMS.length);
  });

  it('filters with SQL: text search, category and stock', async () => {
    const oak = await listPieces(db, { q: 'oak' });
    expect(oak.map((p) => p.id).sort()).toEqual(['hale-bookshelf', 'salon-collection', 'sefa-sideboard']);

    const lighting = await listPieces(db, { category: 'lighting' });
    expect(lighting.every((p) => p.category === 'lighting')).toBe(true);

    const inStock = await listPieces(db, { inStock: true });
    expect(inStock.some((p) => p.id === 'lumen-floor-lamp')).toBe(false); // sold out in the seed
  });

  it('treats LIKE wildcards in search text literally', async () => {
    expect(await listPieces(db, { q: '%' })).toHaveLength(0);
  });

  it('sorts by price in both directions', async () => {
    const asc = (await listPieces(db, { sort: 'price-asc' })).map((p) => p.price);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = (await listPieces(db, { sort: 'price-desc' })).map((p) => p.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
  });

  it('creates a piece with a slug id, and a second one with a unique suffix', async () => {
    const first = await createPiece(db, NEW_PIECE);
    expect(first).toMatchObject({ id: 'mira-cane-armchair', quantity_sold: 0, image_url: null });
    const second = await createPiece(db, NEW_PIECE);
    expect(second.id).toMatch(/^mira-cane-armchair-[a-z0-9]+$/);
  });

  it('stores an uploaded photo in the same transaction and links it', async () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const piece = await createPiece(db, { ...NEW_PIECE, name: 'Photo Stool' }, { mime: 'image/png', bytes });
    expect(piece.image_url).toMatch(/^\/api\/lab\/media\/[0-9a-f-]{36}$/);
    const media = await getMedia(db, piece.image_url!.split('/').pop()!);
    expect(media?.mime).toBe('image/png');
    expect(Array.from(media!.bytes)).toEqual(Array.from(bytes));
  });

  it('updates only the given fields and stamps updated_at', async () => {
    const updated = await updatePiece(db, 'tova-side-table', { quantity_available: 11 });
    expect(updated).toMatchObject({ id: 'tova-side-table', quantity_available: 11, name: 'Tova Side Table' });
    expect(updated?.updated_at).not.toBeNull();
    expect(await updatePiece(db, 'does-not-exist', { price: 10 })).toBeNull();
  });

  it('rejects data that breaks the table constraints', async () => {
    await expect(updatePiece(db, 'tova-side-table', { quantity_available: -1 })).rejects.toThrow();
  });

  it('deletes a piece together with its photo', async () => {
    const piece = await createPiece(db, { ...NEW_PIECE, name: 'Doomed Bench' }, { mime: 'image/jpeg', bytes: new Uint8Array([0xff, 0xd8, 0xff]) });
    const mediaId = piece.image_url!.split('/').pop()!;
    expect(await deletePiece(db, piece.id)).toBe(true);
    expect(await getPiece(db, piece.id)).toBeNull();
    expect(await getMedia(db, mediaId)).toBeNull();
    expect(await deletePiece(db, piece.id)).toBe(false);
  });

  it('resets back to the seed', async () => {
    await resetPieces(db);
    const all = await listPieces(db);
    expect(all).toHaveLength(SEED_ITEMS.length);
    expect((await getPiece(db, 'tova-side-table'))?.quantity_available).toBe(7);
  });
});
