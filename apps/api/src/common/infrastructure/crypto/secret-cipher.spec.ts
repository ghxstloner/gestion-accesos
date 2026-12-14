import { decryptSecret, encryptSecret } from './secret-cipher';

describe('secret-cipher', () => {
  it('round-trips a secret without storing it in clear text', () => {
    const encrypted = encryptSecret('sk-test-123');
    expect(encrypted).not.toContain('sk-test-123');
    expect(encrypted.startsWith('v1.')).toBe(true);
    expect(decryptSecret(encrypted)).toBe('sk-test-123');
  });

  it('uses a fresh IV every time', () => {
    expect(encryptSecret('same')).not.toBe(encryptSecret('same'));
  });

  it('returns null for empty, malformed or tampered values', () => {
    expect(decryptSecret(null)).toBeNull();
    expect(decryptSecret('plain-text')).toBeNull();
    const [v, iv, tag, data] = encryptSecret('secret').split('.');
    const flipped = data[0] === 'A' ? `B${data.slice(1)}` : `A${data.slice(1)}`;
    expect(decryptSecret([v, iv, tag, flipped].join('.'))).toBeNull();
  });
});
