import { hashToken, generateOpaqueToken } from './password';

/**
 * Documents the refresh reuse-detection contract used by TokenService:
 * revoked tokens that are presented again must invalidate the whole family.
 */
describe('refresh reuse detection contract', () => {
  it('detects reuse when the same hash appears after revocation', () => {
    const raw = generateOpaqueToken();
    const tokenHash = hashToken(raw);
    const familyId = 'family-1';

    const store = new Map<string, { familyId: string; revokedAt: Date | null }>();
    store.set(tokenHash, { familyId, revokedAt: null });

    // Normal rotate: revoke old, issue new
    const existing = store.get(tokenHash)!;
    existing.revokedAt = new Date();
    const nextRaw = generateOpaqueToken();
    const nextHash = hashToken(nextRaw);
    store.set(nextHash, { familyId, revokedAt: null });

    // Attacker replays old refresh
    const replay = store.get(tokenHash)!;
    expect(replay.revokedAt).not.toBeNull();

    const familyRevoked: string[] = [];
    if (replay.revokedAt) {
      for (const [hash, row] of store) {
        if (row.familyId === replay.familyId && !row.revokedAt) {
          row.revokedAt = new Date();
          familyRevoked.push(hash);
        }
      }
    }

    expect(familyRevoked).toContain(nextHash);
    expect(store.get(nextHash)?.revokedAt).not.toBeNull();
  });

  it('hashes are deterministic for the same opaque token', () => {
    const raw = generateOpaqueToken(24);
    expect(hashToken(raw)).toBe(hashToken(raw));
  });
});
