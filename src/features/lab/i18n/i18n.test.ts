import { describe, expect, it } from 'vitest';
import { matchLocale } from './config';
import { formatInr, interpolate, plural } from './format';
import en from './dictionaries/en';
import hi from './dictionaries/hi';
import fr from './dictionaries/fr';

describe('matchLocale (Accept-Language)', () => {
  it('picks the highest-ranked supported language', () => {
    expect(matchLocale('fr-CA,fr;q=0.9,en;q=0.8')).toBe('fr');
    expect(matchLocale('de-DE,hi;q=0.7,en;q=0.5')).toBe('hi');
    expect(matchLocale('en;q=0.2,hi;q=0.9')).toBe('hi');
  });

  it('falls back to English', () => {
    expect(matchLocale(null)).toBe('en');
    expect(matchLocale('ja,de')).toBe('en');
    expect(matchLocale('fr;q=0')).toBe('en');
  });
});

describe('locale formatting', () => {
  it('formats INR per locale', () => {
    expect(formatInr(158000, 'en')).toBe('₹1,58,000');
    expect(formatInr(158000, 'fr')).toMatch(/158\s000\s₹/);
  });

  it('chooses plural forms', () => {
    expect(plural(en.pieces, 1, 'en')).toBe('1 piece');
    expect(plural(en.pieces, 6, 'en')).toBe('6 pieces');
    expect(plural(fr.pieces, 1, 'fr')).toBe('1 pièce');
  });

  it('fills placeholders', () => {
    expect(interpolate(en.lastN, { n: 2 })).toBe('Only 2 left');
  });
});

describe('dictionaries', () => {
  const keys = (o: object): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map((s) => `${k}.${s}`) : [k]));

  it('translate every key', () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
    expect(keys(fr).sort()).toEqual(keys(en).sort());
  });
});
