import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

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

// The private bucket declared in neon.ts. Without S3 settings (tests, a purely local run) files stay on disk.
const BUCKET = 'uploads';
let s3: S3Client | undefined;
// Neon needs path-style addresses; endpoint, region and keys come from the AWS_* variables.
const storage = () => (process.env.AWS_ENDPOINT_URL_S3 ? (s3 ??= new S3Client({ forcePathStyle: true })) : null);

export async function saveImage(bytes: Uint8Array, ext: ImageExt): Promise<string> {
  const name = `plan-${randomBytes(16).toString('hex')}.${ext}`;
  const remote = storage();
  if (remote) {
    await remote.send(new PutObjectCommand({ Bucket: BUCKET, Key: name, Body: bytes, ContentType: TYPES[ext] }));
  } else {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  }
  return name;
}

export async function readImage(file: string): Promise<Buffer | null> {
  if (!NAME_RE.test(file)) return null;
  const remote = storage();
  try {
    if (!remote) return await fs.readFile(path.join(UPLOAD_DIR, file));
    const object = await remote.send(new GetObjectCommand({ Bucket: BUCKET, Key: file }));
    return object.Body ? Buffer.from(await object.Body.transformToByteArray()) : null;
  } catch (e) {
    console.error('plan picture is not readable:', (e as Error).name);
    return null;
  }
}

export async function deleteImage(file: string | null) {
  if (!file || !NAME_RE.test(file)) return;
  const remote = storage();
  if (remote) await remote.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: file }));
  else await fs.rm(path.join(UPLOAD_DIR, file), { force: true });
}
