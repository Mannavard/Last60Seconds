import { describe, expect, it } from 'vitest';
import { MAX_NIGHTS, night, nextNight, startCase } from '../src/state/session';

describe('session skeleton', () => {
  it('starts a case on night 1 and never goes past the last night', () => {
    startCase(1);
    expect(night.value).toBe(1);
    for (let i = 0; i < 10; i++) nextNight();
    expect(night.value).toBe(MAX_NIGHTS);
  });
});
