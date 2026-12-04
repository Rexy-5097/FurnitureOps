/**
 * Client-side visual search: "which piece on the floor is in this photo?"
 *
 * Each image is reduced to a small signature:
 *   - three 64-bit perceptual hashes of its brightness layout
 *     (average hash, difference hash and DCT hash), which survive resizing,
 *     recompression and brightness or colour shifts;
 *   - a coarse hue/value colour histogram, which tells a blue sky from a
 *     walnut sideboard even when their brightness layouts happen to agree.
 *
 * A match needs both: the hashes must agree well beyond chance (two unrelated
 * photos already agree on about half of their bits) and so must the colours.
 * Catalogue photos are also compared at several crops, so a tighter shot of a
 * piece still finds it, and plain borders (a white page, letterboxing) are
 * trimmed off as an extra reading of each photo.
 *
 * Scores run 0–1. Unrelated photos stay below ~0.45 (checked against the
 * store's own interior photos and 40 random photos); the same photo cropped,
 * recoloured, recompressed or slightly rotated scores 0.5 and up, and
 * ordinary edits 0.75 and up. Anything below MATCH_THRESHOLD is not shown.
 *
 * No external API calls: everything runs on a canvas in the browser.
 */

export const MATCH_THRESHOLD = 0.5;

const HASH_BITS = 64;
const RASTER = 128; // working resolution for hashing and colour
const TRIM_TOLERANCE = 12; // luma difference that still counts as "plain border"

export interface ImageSignature {
  aHash: string;
  dHash: string;
  pHash: string;
  colors: number[];
}

/** Region of an image in 0–1 coordinates. */
export type Crop = [x: number, y: number, width: number, height: number];

export interface ScoredItem<T> {
  item: T;
  score: number; // 0–1
  similarity: number; // score as a whole percentage, for display
}

// ── Pure helpers (no DOM; unit-tested) ─────────────────────────────────────

/** RGBA pixels → luma values (ITU-R BT.601). */
export function toLuma(rgba: ArrayLike<number>): Float64Array {
  const out = new Float64Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }
  return out;
}

/** Averages a width×height grid down to w×h cells (the sizes must divide evenly). */
export function boxDownsample(values: ArrayLike<number>, width: number, height: number, w: number, h: number): Float64Array {
  const out = new Float64Array(w * h);
  const bx = width / w;
  const by = height / h;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[Math.floor(y / by) * w + Math.floor(x / bx)] += values[y * width + x];
    }
  }
  const cell = bx * by;
  for (let i = 0; i < out.length; i++) out[i] /= cell;
  return out;
}

const toBits = (values: ArrayLike<number>, threshold: number) =>
  Array.from(values, (v) => (v > threshold ? '1' : '0')).join('');

const mean = (values: ArrayLike<number>) => Array.from(values).reduce((s, v) => s + v, 0) / values.length;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return (s[s.length >> 1] + s[(s.length - 1) >> 1]) / 2;
}

/** Average hash: each 8×8 cell brighter than the image mean. */
export function averageHash(luma: ArrayLike<number>, size: number): string {
  const cells = boxDownsample(luma, size, size, 8, 8);
  return toBits(cells, mean(cells));
}

/** Difference hash: each cell brighter than its right-hand neighbour (9×8 grid). */
export function differenceHash(luma: ArrayLike<number>, size: number): string {
  // Resample the square grid to 9 columns by averaging overlapping spans.
  const rows = boxDownsample(luma, size, size, size, 8);
  let bits = '';
  for (let y = 0; y < 8; y++) {
    const col = (c: number) => {
      const start = (c * size) / 9;
      const end = ((c + 1) * size) / 9;
      let sum = 0;
      for (let x = Math.floor(start); x < Math.ceil(end); x++) {
        const overlap = Math.min(end, x + 1) - Math.max(start, x);
        sum += rows[y * size + x] * overlap;
      }
      return sum / (end - start);
    };
    for (let x = 0; x < 8; x++) bits += col(x) < col(x + 1) ? '1' : '0';
  }
  return bits;
}

const DCT_SIZE = 32;
const COSINES = Array.from({ length: 8 }, (_, k) =>
  Array.from({ length: DCT_SIZE }, (_, n) => Math.cos((Math.PI * (n + 0.5) * k) / DCT_SIZE)),
);

/**
 * DCT hash: the lowest 8×8 frequencies of a 32×32 grid (minus the overall
 * brightness term), each above or below their median. 63 bits.
 */
export function dctHash(luma: ArrayLike<number>, size: number): string {
  const grid = boxDownsample(luma, size, size, DCT_SIZE, DCT_SIZE);
  const rows: number[][] = [];
  for (let y = 0; y < DCT_SIZE; y++) {
    rows[y] = COSINES.map((cos) => {
      let s = 0;
      for (let x = 0; x < DCT_SIZE; x++) s += grid[y * DCT_SIZE + x] * cos[x];
      return s;
    });
  }
  const coefficients: number[] = [];
  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < 8; j++) {
      let s = 0;
      for (let y = 0; y < DCT_SIZE; y++) s += rows[y][j] * COSINES[k][y];
      coefficients.push(s);
    }
  }
  const ac = coefficients.slice(1);
  return toBits(ac, median(ac));
}

/**
 * Colour histogram: 12 hues × 3 brightness levels for coloured pixels, plus
 * 4 brightness levels for greys and near-blacks. Normalised to sum to 1.
 */
export function colorHistogram(rgba: ArrayLike<number>): number[] {
  const bins = new Array<number>(12 * 3 + 4).fill(0);
  const pixels = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] / 255;
    const g = rgba[i + 1] / 255;
    const b = rgba[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max ? (max - min) / max : 0;
    if (saturation < 0.2 || max < 0.15) {
      bins[36 + Math.min(3, Math.floor(max * 4))]++;
      continue;
    }
    const delta = max - min;
    let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    hue = (hue * 60 + 360) % 360;
    bins[Math.floor(hue / 30) * 3 + Math.min(2, Math.floor(max * 3))]++;
  }
  return bins.map((count) => count / pixels);
}

/** Overlap of two normalised histograms, 0 (nothing shared) to 1 (identical). */
export function histogramIntersection(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.min(a[i], b[i]);
  return sum;
}

/** Number of differing bits between two equal-length binary strings. */
export function hammingDistance(hashA: string, hashB: string): number {
  if (hashA.length !== hashB.length) return Infinity;
  let distance = 0;
  for (let i = 0; i < hashA.length; i++) if (hashA[i] !== hashB[i]) distance++;
  return distance;
}

const bitAgreement = (a: string, b: string) => 1 - hammingDistance(a, b) / a.length;

/** Builds a signature from a square RGBA raster (size × size). */
export function signatureFromPixels(rgba: ArrayLike<number>, size: number): ImageSignature {
  const luma = toLuma(rgba);
  return {
    aHash: averageHash(luma, size),
    dHash: differenceHash(luma, size),
    pHash: dctHash(luma, size),
    colors: colorHistogram(rgba),
  };
}

/** Layout agreement of two signatures: 0.5 is chance, 1 is identical. */
export function structureAgreement(a: ImageSignature, b: ImageSignature): number {
  return (bitAgreement(a.aHash, b.aHash) + bitAgreement(a.dHash, b.dHash) + bitAgreement(a.pHash, b.pHash)) / 3;
}

/**
 * Match score of a query against one catalogue photo, given that photo's
 * signatures at several crops. Uses the crop whose layout agrees best, then
 * requires the colours to agree as well (geometric mean). 0–1.
 */
export function matchScore(query: ImageSignature, candidates: ImageSignature[]): number {
  let best: ImageSignature | null = null;
  let bestStructure = -1;
  for (const candidate of candidates) {
    const structure = structureAgreement(query, candidate);
    if (structure > bestStructure) {
      bestStructure = structure;
      best = candidate;
    }
  }
  if (!best) return 0;
  const aboveChance = Math.max(0, (bestStructure - 0.5) / 0.5);
  return Math.sqrt(aboveChance * histogramIntersection(query.colors, best.colors));
}

/**
 * Finds plain borders (letterboxing, a white page around a printed photo) in a
 * size×size luma grid and returns the content area as a crop, or null when
 * there is no border worth trimming.
 */
export function contentBounds(luma: ArrayLike<number>, size: number): Crop | null {
  const corner = luma[0];
  const plainRow = (y: number) => {
    for (let x = 0; x < size; x++) if (Math.abs(luma[y * size + x] - corner) >= TRIM_TOLERANCE) return false;
    return true;
  };
  const plainCol = (x: number) => {
    for (let y = 0; y < size; y++) if (Math.abs(luma[y * size + x] - corner) >= TRIM_TOLERANCE) return false;
    return true;
  };
  let top = 0;
  let bottom = size - 1;
  let left = 0;
  let right = size - 1;
  while (top < bottom && plainRow(top)) top++;
  while (bottom > top && plainRow(bottom)) bottom--;
  while (left < right && plainCol(left)) left++;
  while (right > left && plainCol(right)) right--;

  const width = right - left + 1;
  const height = bottom - top + 1;
  const negligible = width * height > size * size * 0.97; // a stray flat row or column
  if (negligible || width < size * 0.3 || height < size * 0.3) return null;
  return [left / size, top / size, width / size, height / size];
}

/**
 * Crops of a catalogue photo to compare against: the whole frame, tighter
 * framings at the centre and corners, and square crops for non-square photos
 * (phone cameras and thumbnails often crop to a square).
 */
export function catalogueCrops(aspectRatio: number): Crop[] {
  const crops: Crop[] = [[0, 0, 1, 1]];
  for (const scale of [0.85, 0.7]) {
    for (const [px, py] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) {
      crops.push([px * (1 - scale), py * (1 - scale), scale, scale]);
    }
  }
  if (aspectRatio > 1.05) {
    const w = 1 / aspectRatio; // square slice of a landscape photo
    for (const px of [0, 0.5, 1]) crops.push([px * (1 - w), 0, w, 1]);
  } else if (aspectRatio < 0.95) {
    const h = aspectRatio; // square slice of a portrait photo
    for (const py of [0, 0.5, 1]) crops.push([0, py * (1 - h), 1, h]);
  }
  return crops;
}

// ── Browser side ───────────────────────────────────────────────────────────

type Drawable = HTMLImageElement;

function loadImage(src: string | File): Promise<Drawable> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // Supabase Storage sends CORS headers; needed to read pixels
    const objectUrl = src instanceof File ? URL.createObjectURL(src) : null;
    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load image: ${typeof src === 'string' ? src : src.name}`));
    };
    img.src = objectUrl ?? (src as string);
  });
}

/** Draws a region of the image onto a RASTER×RASTER canvas and returns its pixels. */
function rasterize(img: Drawable, [x, y, w, h]: Crop): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = RASTER;
  canvas.height = RASTER;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context not available');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  ctx.drawImage(img, x * W, y * H, w * W, h * H, 0, 0, RASTER, RASTER);
  return ctx.getImageData(0, 0, RASTER, RASTER).data;
}

/**
 * Signatures of a photo at the given crops, plus the frame with plain borders
 * trimmed when it has any. A plain edge may be a border around the photo or
 * just a studio backdrop, so both readings are kept and the better one wins.
 */
async function getSignatures(src: string | File, crops: (aspectRatio: number) => Crop[]): Promise<ImageSignature[]> {
  const img = await loadImage(src);
  const full = rasterize(img, [0, 0, 1, 1]);
  const signatures = crops(img.naturalWidth / img.naturalHeight).map((crop) =>
    signatureFromPixels(crop.join() === '0,0,1,1' ? full : rasterize(img, crop), RASTER),
  );
  const bounds = contentBounds(toLuma(full), RASTER);
  if (bounds) signatures.push(signatureFromPixels(rasterize(img, bounds), RASTER));
  return signatures;
}

/** Signatures of the photo the user is searching with. */
export function getImageSignature(src: string | File): Promise<ImageSignature[]> {
  return getSignatures(src, () => [[0, 0, 1, 1]]);
}

// Catalogue photos rarely change, so their signatures are computed once per URL.
const catalogueCache = new Map<string, Promise<ImageSignature[]>>();

function getCatalogueSignatures(url: string): Promise<ImageSignature[]> {
  let cached = catalogueCache.get(url);
  if (!cached) {
    cached = getSignatures(url, catalogueCrops);
    cached.catch(() => catalogueCache.delete(url)); // let a failed load retry next time
    catalogueCache.set(url, cached);
  }
  return cached;
}

/**
 * Scores every item's photo against the query and returns the matches, best
 * first. Items whose photo cannot be loaded are skipped.
 */
export async function rankByVisualSimilarity<T>(
  query: ImageSignature[],
  items: T[],
  getImageUrl: (item: T) => string | null | undefined,
  threshold = MATCH_THRESHOLD,
): Promise<ScoredItem<T>[]> {
  const results = await Promise.allSettled(
    items.map(async (item) => {
      const url = getImageUrl(item);
      if (!url) throw new Error('No photo');
      const candidates = await getCatalogueSignatures(url);
      const score = Math.max(0, ...query.map((q) => matchScore(q, candidates)));
      return { item, score, similarity: Math.round(score * 100) };
    }),
  );

  return results
    .flatMap((r) => (r.status === 'fulfilled' && r.value.score >= threshold ? [r.value] : []))
    .sort((a, b) => b.score - a.score);
}
