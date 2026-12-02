import { describe, expect, it } from 'vitest';
import { formatPrice, stockLabel, titleCase } from './format';
import { inferCategory, toneFor } from '../categories';

describe('formatPrice', () => {
  it('formats in the stored currency without conversion', () => {
    expect(formatPrice(158000, 'INR', 'INR')).toBe('₹1,58,000');
    expect(formatPrice(1881, 'USD', 'USD')).toBe('$1,881');
    expect(formatPrice(99.5, 'USD', 'USD')).toBe('$99.50');
  });

  it('converts between currencies at the indicative rates', () => {
    expect(formatPrice(84000, 'USD', 'INR')).toBe('$1,000');
    expect(formatPrice(100, 'INR', 'USD')).toBe('₹8,400');
  });
});

describe('labels', () => {
  it('describes stock levels', () => {
    expect(stockLabel({ quantity_available: 0 })).toBe('Sold out');
    expect(stockLabel({ quantity_available: 2 })).toBe('Last 2');
    expect(stockLabel({ quantity_available: 9 })).toBe('9 in stock');
  });

  it('title-cases words', () => {
    expect(titleCase('seating')).toBe('Seating');
  });
});

describe('category inference for live inventory', () => {
  it.each([
    ['Aura Modular Sofa', 'seating'],
    ['Melva Extending Dining Table', 'tables'],
    ['Brass Pendant Light', 'lighting'],
    ['Oak Sideboard', 'storage'],
    ['Platform Bed with Headboard', 'beds'],
    ['Terrazzo Vase', 'decor'],
  ])('%s → %s', (name, category) => {
    expect(inferCategory(name)).toBe(category);
  });

  it('gives each id a stable colour', () => {
    expect(toneFor('abc')).toBe(toneFor('abc'));
    expect(toneFor('abc')).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
