import { Cantarell } from 'next/font/google';
import localFont from 'next/font/local';

// Imported only by the root layout, which puts the variables on <html>. Both
// families are self-hosted at build time: no layout shift, no third-party
// request at runtime.

// Cantarell: headings, UI and body copy.
const sans = Cantarell({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-lab-sans',
  display: 'swap',
});

// Playwrite FR Trad: handwritten accents (italic heading lines, the "Ops" in
// the wordmark, the materials marquee). next/font/google in Next 14.2 predates
// this family, so the OFL font file comes from the Fontsource package.
const script = localFont({
  src: '../../../node_modules/@fontsource/playwrite-fr-trad/files/playwrite-fr-trad-latin-400-normal.woff2',
  weight: '400',
  style: 'normal',
  variable: '--font-lab-script',
  display: 'swap',
  fallback: ['cursive'],
});

export const fontClasses = `${sans.variable} ${script.variable}`;
