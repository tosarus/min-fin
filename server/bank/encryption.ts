import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';

const getKey = (secret: string) => Buffer.from(hkdfSync('sha256', secret, '', 'bank access token', 32));

/** The result can only be decrypted together with the same id, so it can't be moved to another row. */
export const encrypt = (secret: string, id: string, text: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getKey(secret), iv).setAAD(Buffer.from(id));
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [VERSION, ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
};

/** Returns undefined if the text was encrypted with another secret, for another id, or was changed. */
export const decrypt = (secret: string, id: string, encrypted: string) => {
  const [version, ...parts] = encrypted.split('.');
  if (version !== VERSION || parts.length !== 3) {
    return undefined;
  }
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64url'));
  try {
    const decipher = createDecipheriv(ALGORITHM, getKey(secret), iv, { authTagLength: 16 });
    decipher.setAAD(Buffer.from(id)).setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return undefined;
  }
};
