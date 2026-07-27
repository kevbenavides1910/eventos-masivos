import { describe, expect, it } from 'vitest';
import { keys } from '@/lib/api/query-keys';

describe('query keys', () => {
  it('exposes stable me key', () => {
    expect(keys.me).toEqual(['auth', 'me']);
  });

  it('exposes event detail key', () => {
    expect(keys.event('abc')).toEqual(['events', 'abc']);
  });
});
