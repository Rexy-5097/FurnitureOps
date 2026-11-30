import { describe, expect, it } from 'vitest';
import { ItemInputSchema, MAX_PHOTO_BYTES, PhotoSchema, sniffImageType, toFieldErrors } from './schema';

const valid = {
  name: 'Orla Lounge Chair',
  origin: 'Oslo, Norway',
  category: 'seating',
  material: 'Ash',
  price: '88000',
  quantity_available: '4',
  tone: '#C9B79C',
};

describe('ItemInputSchema', () => {
  it('accepts valid form strings and coerces numbers', () => {
    const parsed = ItemInputSchema.parse(valid);
    expect(parsed.price).toBe(88000);
    expect(parsed.quantity_available).toBe(4);
    expect(parsed.description).toBe('');
  });

  it('reports one message per invalid field', () => {
    const result = ItemInputSchema.safeParse({ ...valid, name: 'ab', price: '-5', tone: 'red', category: 'boats' });
    expect(result.success).toBe(false);
    const errors = toFieldErrors(result.error!);
    expect(errors).toMatchObject({
      name: 'Name needs at least 3 characters',
      price: 'Price must be greater than 0',
      tone: 'Use a hex colour like #8B5A3C',
      category: 'Choose a category',
    });
  });

  it('requires whole-rupee prices and whole-number stock', () => {
    const errors = toFieldErrors(ItemInputSchema.safeParse({ ...valid, price: '10.5', quantity_available: '1.5' }).error!);
    expect(errors.price).toBe('Use a whole number of rupees');
    expect(errors.quantity_available).toBe('Stock must be a whole number');
  });
});

describe('photo validation', () => {
  const file = (bytes: number[], type: string, size = bytes.length) =>
    new File([new Uint8Array(size).map((_, i) => bytes[i] ?? 0)], 'photo', { type });

  it('accepts PNG, JPEG and WebP within the size limit', () => {
    expect(PhotoSchema.safeParse(file([1], 'image/png')).success).toBe(true);
    expect(PhotoSchema.safeParse(file([1], 'image/jpeg')).success).toBe(true);
    expect(PhotoSchema.safeParse(file([1], 'image/webp')).success).toBe(true);
  });

  it('rejects other types, empty files and files over 2 MB', () => {
    expect(PhotoSchema.safeParse(file([1], 'application/pdf')).error?.issues[0].message).toBe('Use a PNG, JPG or WebP image');
    expect(PhotoSchema.safeParse(file([], 'image/png', 0)).success).toBe(false);
    expect(PhotoSchema.safeParse(file([1], 'image/png', MAX_PHOTO_BYTES + 1)).error?.issues[0].message).toBe('Photo must be 2 MB or smaller');
  });

  it('identifies real image bytes regardless of the claimed type', () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');
    expect(sniffImageType(webp)).toBe('image/webp');
    expect(sniffImageType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
  });
});
