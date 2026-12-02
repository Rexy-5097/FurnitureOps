/** A valid 1×1 PNG, generated in memory so the tests need no binary fixture files. */
export const tinyPng = {
  name: 'chair.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

/** Same bytes as text: claims to be PNG but isn't one (for the type-sniffing test). */
export const fakePng = {
  name: 'not-really.png',
  mimeType: 'image/png',
  buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
};
