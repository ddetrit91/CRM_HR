import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const UPLOAD_DIR = path.join('data', 'uploads');
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
} as const;
export type ImageExt = keyof typeof TYPES;

const NAME_RE = /^plan-[a-f0-9]{32}\.(png|jpg|webp)$/;

// Looks at the first bytes, not at the file name or the type the browser claims.
// SVG is deliberately not accepted (it can carry scripts).
export function detectImage(bytes: Uint8Array): ImageExt | null {
  const at = (i: number) => bytes[i];
  if (bytes.length > 12 && at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'png';
  if (bytes.length > 12 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpg';
  const tag = (from: number, s: string) => [...s].every((c, i) => at(from + i) === c.charCodeAt(0));
  if (bytes.length > 12 && tag(0, 'RIFF') && tag(8, 'WEBP')) return 'webp';
  return null;
}

export function contentType(file: string): string | null {
  const m = NAME_RE.exec(file);
  return m ? TYPES[m[1] as ImageExt] : null;
}

export async function saveImage(bytes: Uint8Array, ext: ImageExt): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `plan-${randomBytes(16).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return name;
}

export async function readImage(file: string): Promise<Buffer | null> {
  if (!NAME_RE.test(file)) return null;
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, file));
  } catch {
    return null;
  }
}

export async function deleteImage(file: string | null) {
  if (!file || !NAME_RE.test(file)) return;
  await fs.rm(path.join(UPLOAD_DIR, file), { force: true });
}
