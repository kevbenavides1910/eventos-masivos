import { hashPassword, verifyPassword, hashToken, generateOpaqueToken } from './password';

describe('password hashing (argon2id)', () => {
  it('hashes and verifies password', async () => {
    const hash = await hashPassword('Admin123!');
    expect(hash).not.toEqual('Admin123!');
    expect(await verifyPassword(hash, 'Admin123!')).toBe(true);
    expect(await verifyPassword(hash, 'wrong')).toBe(false);
  });
});

describe('refresh token hashing', () => {
  it('hashes opaque tokens deterministically for reuse detection', () => {
    const raw = generateOpaqueToken();
    const a = hashToken(raw);
    const b = hashToken(raw);
    expect(a).toBe(b);
    expect(a).not.toBe(raw);
    expect(hashToken(generateOpaqueToken())).not.toBe(a);
  });
});
