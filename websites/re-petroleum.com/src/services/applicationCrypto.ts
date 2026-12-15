import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

function keyBuffer(): Buffer {
  return Buffer.from(env.APPLICATION_DATA_KEY, 'hex');
}

/** Encrypt bytes with AES-256-GCM. Output: iv | authTag | ciphertext. */
export function encryptBytes(plain: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, keyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

export function decryptBytes(payload: Buffer): Buffer {
  if (payload.length < IV_BYTES + AUTH_TAG_BYTES + 1) {
    throw new Error('Encrypted application payload is truncated.');
  }
  const iv = payload.subarray(0, IV_BYTES);
  const authTag = payload.subarray(IV_BYTES, IV_BYTES + AUTH_TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES + AUTH_TAG_BYTES);
  const decipher = createDecipheriv(ALGORITHM, keyBuffer(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptJson(value: unknown): Buffer {
  return encryptBytes(Buffer.from(JSON.stringify(value), 'utf8'));
}

export function decryptJson<T>(payload: Buffer): T {
  return JSON.parse(decryptBytes(payload).toString('utf8')) as T;
}
