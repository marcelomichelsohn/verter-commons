// The free pictures a seller can pick for a listing: the files in
// ../../style/public/free-pictures/, served as they are, each with its credit
// (CREDITS.md in that folder is the list this reads).
import creditsMd from '../../../style/public/free-pictures/CREDITS.md';

export const FREE_PICTURES_PATH = '/free-pictures';

let cache;
// [{ shows, file, author, licence, source }], in the file's order.
export function freePictures() {
  cache ??= creditsMd.split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| what it shows'))
    .map((l) => l.replace(/^\|\s*|\s*\|\s*$/g, '').split(/\s*\|\s*/))
    .filter((c) => c.length === 5 && /^[a-z0-9-]+\.jpg$/.test(c[1]))
    .map(([shows, file, author, licence, source]) => ({ shows, file, author, licence, source }));
  if (cache.length === 0) throw new Error('style/public/free-pictures/CREDITS.md lists no picture');
  return cache;
}

export const freePicture = (file) => freePictures().find((p) => p.file === file) ?? null;

// How a listing stores a free picture, and reads it back.
export const freeKey = (file) => `free:${file}`;
export const fromFreeKey = (key) => (typeof key === 'string' && key.startsWith('free:') ? freePicture(key.slice(5)) : null);
