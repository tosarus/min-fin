import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from './encryption';

const SECRET = 'a'.repeat(32);
const TOKEN = 'access-sandbox-123';

describe('encryption of access tokens', () => {
  const encrypted = encrypt(SECRET, 'item', TOKEN);

  it('gives the token back', () => {
    expect(decrypt(SECRET, 'item', encrypted)).toBe(TOKEN);
    expect(encrypted).not.toContain(TOKEN);
    expect(encrypt(SECRET, 'item', TOKEN)).not.toBe(encrypted);
  });

  it.each([
    ['with another secret', 'b'.repeat(32), 'item', encrypted],
    ['for another connection', SECRET, 'other', encrypted],
    ['after a change', SECRET, 'item', encrypted.slice(0, -2) + (encrypted.endsWith('AA') ? 'BB' : 'AA')],
    ['in an unknown format', SECRET, 'item', TOKEN],
    ['without content', SECRET, 'item', 'v1...'],
  ])('refuses a token %s', (_, secret, id, text) => {
    expect(decrypt(secret, id, text)).toBeUndefined();
  });
});
