'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { can, isRole, LAB_ROLE_COOKIE } from './auth';
import { getLabRole } from './session';
import { ItemInputSchema, PhotoSchema, sniffImageType, toFieldErrors, type ItemInput, type LabItem } from './schema';
import { createItem, resetStore, type UploadedImage } from './data/store';

/**
 * Server Actions (INT257 Unit III). They run only on the server, re-validate
 * with the same Zod schema the client used, and revalidate cached pages.
 */

export async function signInAction(formData: FormData) {
  const role = formData.get('role');
  const next = String(formData.get('next') || '/lab/studio');
  if (!isRole(role)) return;

  cookies().set(LAB_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8, // 8 hour lab session
    secure: process.env.NODE_ENV === 'production',
  });

  // Only allow same-site relative redirects.
  redirect(next.startsWith('/lab') ? next : '/lab');
}

export async function signOutAction() {
  cookies().delete(LAB_ROLE_COOKIE);
  redirect('/lab');
}

export type CreateResult =
  | { ok: true; item: LabItem }
  | { ok: false; message: string; fieldErrors?: Partial<Record<keyof ItemInput | 'photo', string>> };

const FIELDS = ['name', 'origin', 'category', 'material', 'price', 'quantity_available', 'tone', 'description'] as const;

/**
 * Form handling + file upload in a Server Action (INT257 Unit III).
 * Receives the browser's FormData (text fields plus an optional photo),
 * validates both with Zod, checks the file's real type from its bytes, and
 * writes the piece and its photo in one ORM transaction.
 */
export async function createItemAction(formData: FormData): Promise<CreateResult> {
  if (!can(getLabRole(), 'create')) {
    return { ok: false, message: 'Your role cannot add pieces. Sign in as staff or admin.' };
  }

  const fields = Object.fromEntries(FIELDS.map((key) => [key, formData.get(key) ?? undefined]));
  const parsed = ItemInputSchema.safeParse(fields);
  const fieldErrors: Partial<Record<keyof ItemInput | 'photo', string>> = parsed.success ? {} : toFieldErrors(parsed.error);

  let image: UploadedImage | undefined;
  const photo = formData.get('photo');
  if (photo instanceof File && photo.size > 0) {
    const checked = PhotoSchema.safeParse(photo);
    if (!checked.success) {
      fieldErrors.photo = checked.error.issues[0]?.message;
    } else {
      const bytes = new Uint8Array(await photo.arrayBuffer());
      const sniffed = sniffImageType(bytes);
      if (!sniffed) fieldErrors.photo = 'That file is not a PNG, JPG or WebP image.';
      else image = { mime: sniffed, bytes };
    }
  }

  if (!parsed.success || fieldErrors.photo) {
    return { ok: false, message: 'Some fields need attention.', fieldErrors };
  }

  const item = await createItem(parsed.data, image);
  revalidatePath('/lab', 'layout');
  return { ok: true, item };
}

const NewsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export type NewsletterState = { status: 'idle' | 'ok' | 'error'; message?: string };

/** Newsletter sign-up. Validates only; the lab stores nothing. */
export async function subscribeAction(input: unknown): Promise<NewsletterState> {
  const parsed = NewsletterSchema.safeParse(input);
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]?.message };
  await new Promise((resolve) => setTimeout(resolve, 400)); // simulate a mail provider
  return { status: 'ok', message: `Thanks. We'll write to ${parsed.data.email} when new pieces land.` };
}

export async function resetLabAction() {
  if (!can(getLabRole(), 'reset')) return { ok: false as const };
  await resetStore();
  revalidatePath('/lab', 'layout');
  return { ok: true as const };
}
