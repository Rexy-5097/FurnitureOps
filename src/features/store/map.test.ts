import { describe, expect, it } from 'vitest';
import { toStorefrontItem } from './map';

describe('toStorefrontItem', () => {
  it('maps a Supabase inventory row to the storefront shape', () => {
    const item = toStorefrontItem({
      id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      name: 'Walnut Dining Table',
      origin: null,
      price: '1299.00' as unknown as number, // numeric columns can arrive as strings
      quantity_available: 2,
      quantity_sold: 5,
      image_url: '',
      created_at: '2026-10-01T00:00:00Z',
      updated_at: null,
    });
    expect(item).toMatchObject({
      origin: '',
      price: 1299,
      image_url: null,
      category: 'tables',
      material: '',
      description: '',
    });
    expect(item.tone).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
