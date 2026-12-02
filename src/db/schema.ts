import { customType, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Drizzle ORM schema (INT257 Unit IV: ORM basics, data validation).
 *
 * `inventory` and `auditLogs` mirror the production Supabase tables in
 * `supabase/schema.sql`, so the same typed definitions can drive a Postgres
 * connection later. `labPieces` and `labMedia` back the /lab sandbox, which
 * runs these tables on an in-process PostgreSQL engine (PGlite).
 */

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => 'bytea',
});

// ── Production tables (Supabase) ────────────────────────────
export const inventory = pgTable('inventory', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  origin: text('origin'),
  price: numeric('price').notNull(),
  quantityAvailable: integer('quantity_available').default(0),
  quantitySold: integer('quantity_sold').default(0),
  imageUrl: text('image_url').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  action: text('action').notNull(),
  details: jsonb('details'),
  actorId: uuid('actor_id'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow(),
});

// ── Lab sandbox tables (PGlite) ─────────────────────────────
export const labPieces = pgTable('lab_pieces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  origin: text('origin').notNull(),
  category: text('category').notNull(),
  material: text('material').notNull(),
  price: integer('price').notNull(), // whole rupees
  quantityAvailable: integer('quantity_available').notNull().default(0),
  quantitySold: integer('quantity_sold').notNull().default(0),
  tone: text('tone').notNull(),
  imageUrl: text('image_url'),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }),
});

export const labMedia = pgTable('lab_media', {
  id: text('id').primaryKey(),
  mime: text('mime').notNull(),
  bytes: bytea('bytes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type LabPieceRow = typeof labPieces.$inferSelect;
export type NewLabPiece = typeof labPieces.$inferInsert;
