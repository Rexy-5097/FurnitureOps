import { z } from 'zod';

/**
 * Schema-based validation (INT252 Unit IV, INT257 Unit III/IV).
 * One Zod schema is shared by the client form, the Server Action and the
 * Route Handlers, so the browser and the server agree on what "valid" means.
 */

export const CATEGORIES = ['seating', 'tables', 'lighting', 'storage', 'beds', 'decor'] as const;
export type Category = (typeof CATEGORIES)[number];

export const ItemInputSchema = z.object({
  name: z
    .string({ required_error: 'Give the piece a name' })
    .trim()
    .min(3, 'Name needs at least 3 characters')
    .max(60, 'Keep the name under 60 characters'),
  origin: z.string().trim().min(2, 'Where was it made?').max(40),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Choose a category' }) }),
  material: z.string().trim().min(2, 'Name the main material').max(40),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a number' })
    .positive('Price must be greater than 0')
    .int('Use a whole number of rupees')
    .max(5_000_000, 'That is more than the showroom can insure'),
  quantity_available: z.coerce
    .number({ invalid_type_error: 'Stock must be a number' })
    .int('Stock must be a whole number')
    .min(0, 'Stock cannot be negative')
    .max(999),
  tone: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #8B5A3C'),
  description: z.string().trim().max(280, 'Keep it under 280 characters').optional().default(''),
});

export type ItemInput = z.infer<typeof ItemInputSchema>;

/** PATCH accepts any subset of the create fields. */
export const ItemPatchSchema = ItemInputSchema.partial();
export type ItemPatch = z.infer<typeof ItemPatchSchema>;

export type LabItem = ItemInput & {
  id: string;
  quantity_sold: number;
  image_url: string | null;
  created_at: string;
  updated_at: string | null;
};

/* ── Photo upload (INT257 Unit III: file upload) ─────────────── */

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Checks what the browser claims about the file. The server also sniffs the bytes. */
export const PhotoSchema = z
  .instanceof(File, { message: 'Choose a photo' })
  .refine((file) => file.size > 0, 'Choose a photo')
  .refine((file) => file.size <= MAX_PHOTO_BYTES, 'Photo must be 2 MB or smaller')
  .refine((file) => (PHOTO_TYPES as readonly string[]).includes(file.type), 'Use a PNG, JPG or WebP image');

/** Identifies PNG, JPEG and WebP from their magic bytes; returns null for anything else. */
export const sniffImageType = (bytes: Uint8Array): (typeof PHOTO_TYPES)[number] | null => {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  const ascii = (from: number, to: number) => String.fromCharCode(...Array.from(bytes.subarray(from, to)));
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
};

/** Flattens a ZodError into `{ field: firstMessage }` for form display. */
export const toFieldErrors = (error: z.ZodError): Partial<Record<keyof ItemInput, string>> =>
  Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).map(([key, messages]) => [key, messages?.[0]]),
  );
