import { describe, expect, it } from 'vitest';
import { markLabel } from '../src/core/caseGen';

describe('an old board brought back with a returning killer', () => {
  it('reads trait marks and look marks, and skips what it does not know', () => {
    expect(markLabel('sense:ear')).toMatch(/^Чутьё: /);
    expect(markLabel('looks.height:tall')).toBe('Рост: высокий');
    expect(markLabel('looks.sex:she')).toBe('Пол: женщина');
    expect(markLabel('looks.hat:red')).toBeNull();
    expect(markLabel('nolayer:x')).toBeNull();
  });
});
