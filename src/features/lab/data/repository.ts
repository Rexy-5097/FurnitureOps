import { PGlite } from '@electric-sql/pglite';
import { and, asc, desc, eq, gt, ilike, or, type SQL } from 'drizzle-orm';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from '@/db/schema';
import { labMedia, labPieces, type LabPieceRow, type NewLabPiece } from '@/db/schema';
import { SEED_ITEMS } from './seed';
import type { Category, ItemInput, ItemPatch, LabItem } from '../schema';

/**
 * Lab repository: every read and write goes through Drizzle ORM against a
 * real PostgreSQL engine (PGlite, compiled to WebAssembly and running in the
 * Node process). INT257 Unit IV: ORM basics, database connectivity, CRUD.
 *
 * Functions take the database as an argument so tests can run them against
 * their own throwaway instance.
 */

export type LabDb = PgliteDatabase<typeof schema>;

export type ListQuery = {
  q?: string;
  category?: Category | 'all';
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'name';
  inStock?: boolean;
};

export type UploadedImage = { mime: string; bytes: Uint8Array };

// Schema is created with plain DDL on start-up; the Drizzle table objects in
// src/db/schema.ts describe the same columns for type-safe queries.
const DDL = `
  CREATE TABLE IF NOT EXISTS lab_pieces (
    id text PRIMARY KEY,
    name text NOT NULL,
    origin text NOT NULL,
    category text NOT NULL,
    material text NOT NULL,
    price integer NOT NULL CHECK (price > 0),
    quantity_available integer NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
    quantity_sold integer NOT NULL DEFAULT 0 CHECK (quantity_sold >= 0),
    tone text NOT NULL,
    image_url text,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz
  );
  CREATE TABLE IF NOT EXISTS lab_media (
    id text PRIMARY KEY,
    mime text NOT NULL,
    bytes bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
`;

const toRow = (item: LabItem): NewLabPiece => ({
  id: item.id,
  name: item.name,
  origin: item.origin,
  category: item.category,
  material: item.material,
  price: item.price,
  quantityAvailable: item.quantity_available,
  quantitySold: item.quantity_sold,
  tone: item.tone,
  imageUrl: item.image_url,
  description: item.description ?? '',
  createdAt: new Date(item.created_at),
  updatedAt: item.updated_at ? new Date(item.updated_at) : null,
});

/** Database row → the shape the UI components render. */
export const toItem = (row: LabPieceRow): LabItem => ({
  id: row.id,
  name: row.name,
  origin: row.origin,
  category: row.category as Category,
  material: row.material,
  price: row.price,
  quantity_available: row.quantityAvailable,
  quantity_sold: row.quantitySold,
  tone: row.tone,
  image_url: row.imageUrl,
  description: row.description,
  created_at: row.createdAt.toISOString(),
  updated_at: row.updatedAt ? row.updatedAt.toISOString() : null,
});

/** Creates an in-memory database, applies the schema and seeds the sample catalogue. */
export async function createLabDb(): Promise<LabDb> {
  const client = new PGlite();
  await client.exec(DDL);
  const db = drizzle(client, { schema });
  await seed(db);
  return db;
}

export const seed = (db: LabDb) => db.insert(labPieces).values(SEED_ITEMS.map(toRow)).onConflictDoNothing();

const ORDER = {
  newest: desc(labPieces.createdAt),
  'price-asc': asc(labPieces.price),
  'price-desc': desc(labPieces.price),
  name: asc(labPieces.name),
} as const;

/** READ (list): filtering and sorting happen in SQL, not in JavaScript. */
export async function listPieces(db: LabDb, { q = '', category = 'all', sort = 'newest', inStock = false }: ListQuery = {}) {
  const filters: SQL[] = [];
  const needle = q.trim();
  if (needle) {
    const like = `%${needle.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    filters.push(or(ilike(labPieces.name, like), ilike(labPieces.origin, like), ilike(labPieces.material, like))!);
  }
  if (category !== 'all') filters.push(eq(labPieces.category, category));
  if (inStock) filters.push(gt(labPieces.quantityAvailable, 0));

  const rows = await db
    .select()
    .from(labPieces)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(ORDER[sort] ?? ORDER.newest, asc(labPieces.id));
  return rows.map(toItem);
}

/** READ (one). */
export async function getPiece(db: LabDb, id: string) {
  const [row] = await db.select().from(labPieces).where(eq(labPieces.id, id)).limit(1);
  return row ? toItem(row) : null;
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** CREATE: optional photo is stored in lab_media in the same transaction. */
export async function createPiece(db: LabDb, input: ItemInput, image?: UploadedImage) {
  return db.transaction(async (tx) => {
    const base = slugify(input.name) || 'piece';
    const [clash] = await tx.select({ id: labPieces.id }).from(labPieces).where(eq(labPieces.id, base)).limit(1);
    const id = clash ? `${base}-${Date.now().toString(36)}` : base;

    let imageUrl: string | null = null;
    if (image) {
      const mediaId = crypto.randomUUID();
      await tx.insert(labMedia).values({ id: mediaId, mime: image.mime, bytes: image.bytes });
      imageUrl = `/api/lab/media/${mediaId}`;
    }

    const [row] = await tx
      .insert(labPieces)
      .values({
        id,
        name: input.name,
        origin: input.origin,
        category: input.category,
        material: input.material,
        price: input.price,
        quantityAvailable: input.quantity_available,
        tone: input.tone,
        description: input.description ?? '',
        imageUrl,
      })
      .returning();
    return toItem(row);
  });
}

/** UPDATE: only the provided fields change. */
export async function updatePiece(db: LabDb, id: string, patch: ItemPatch) {
  const set: Partial<NewLabPiece> = { updatedAt: new Date() };
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.origin !== undefined) set.origin = patch.origin;
  if (patch.category !== undefined) set.category = patch.category;
  if (patch.material !== undefined) set.material = patch.material;
  if (patch.price !== undefined) set.price = patch.price;
  if (patch.quantity_available !== undefined) set.quantityAvailable = patch.quantity_available;
  if (patch.tone !== undefined) set.tone = patch.tone;
  if (patch.description !== undefined) set.description = patch.description;

  const [row] = await db.update(labPieces).set(set).where(eq(labPieces.id, id)).returning();
  return row ? toItem(row) : null;
}

/** DELETE: also removes the piece's uploaded photo, if any. */
export async function deletePiece(db: LabDb, id: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(labPieces).where(eq(labPieces.id, id)).returning({ imageUrl: labPieces.imageUrl });
    if (!row) return false;
    const mediaId = row.imageUrl?.startsWith('/api/lab/media/') ? row.imageUrl.split('/').pop() : null;
    if (mediaId) await tx.delete(labMedia).where(eq(labMedia.id, mediaId));
    return true;
  });
}

export async function resetPieces(db: LabDb) {
  await db.transaction(async (tx) => {
    await tx.delete(labMedia);
    await tx.delete(labPieces);
  });
  await seed(db);
}

export async function getMedia(db: LabDb, id: string) {
  const [row] = await db.select().from(labMedia).where(eq(labMedia.id, id)).limit(1);
  return row ?? null;
}
