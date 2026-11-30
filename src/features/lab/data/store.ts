import 'server-only';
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
  type ListQuery,
  type UploadedImage,
} from './repository';
import type { ItemInput, ItemPatch } from '../schema';

/**
 * Server-side entry point to the lab database. One PGlite instance per Node
 * process, kept on globalThis so Route Handlers, Server Components and Server
 * Actions share it (and dev hot reloads don't recreate it). It resets on
 * restart and is per serverless instance, which is fine for a sandbox and
 * keeps production data untouched.
 */

const globalForLab = globalThis as unknown as { __furnitureOpsLabDb?: Promise<LabDb> };
const db = () => (globalForLab.__furnitureOpsLabDb ??= createLabDb());

export type { ListQuery, UploadedImage };

export const listItems = async (query?: ListQuery) => listPieces(await db(), query);
export const getItem = async (id: string) => getPiece(await db(), id);
export const createItem = async (input: ItemInput, image?: UploadedImage) => createPiece(await db(), input, image);
export const updateItem = async (id: string, patch: ItemPatch) => updatePiece(await db(), id, patch);
export const deleteItem = async (id: string) => deletePiece(await db(), id);
export const resetStore = async () => resetPieces(await db());
export const getLabMedia = async (id: string) => getMedia(await db(), id);
