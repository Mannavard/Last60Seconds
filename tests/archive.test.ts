import { describe, expect, it } from 'vitest';
import { defaultProgress } from '../src/core/progress';
import { createRun } from '../src/core/run';
import { consistentSuspects } from '../src/core/caseGen';
import { settleCase } from '../src/core/verdict';
import { caseSort } from '../src/core/report';
import { ARCHIVE_CASES, archiveFlag, archiveOpen, isArchiveCase } from '../src/data/archive';
import { CASES, caseById, caseLabel, isStoryCase } from '../src/data/cases';
import { BALANCE } from '../src/data/balance';
import { FULL_POOL } from '../src/data/traits';

describe('the archive of real cases (Part 47)', () => {
  it('is its own kind of case: not story, not a copycat', () => {
    for (const c of ARCHIVE_CASES) {
      expect(isArchiveCase(c.id)).toBe(true);
      expect(isStoryCase(c.id)).toBe(false);
      expect(caseById(c.id)).toBe(c);
      expect(caseSort(c.id)).toBe('archive');
      expect(caseLabel(c.id)).toMatch(/^А-\d$/);
    }
    for (const c of CASES) expect(isArchiveCase(c.id)).toBe(false);
  });

  it('every case has a real story with sources, and gets harder down the list', () => {
    let last = -1;
    for (const c of ARCHIVE_CASES) {
      expect(c.real.story.length).toBeGreaterThan(1);
      expect(c.real.sources.length).toBeGreaterThan(0);
      const weight = (c.suspects ?? BALANCE.suspectCount) + 3 * (c.extraChecks ?? 0) + 2 * (c.pact?.length ?? 0) - (c.hint ? 2 : 0);
      expect(weight).toBeGreaterThan(last);
      last = weight;
    }
  });

  it('builds the board it promises: suspects, fixed traits, the hint, a lair', () => {
    for (const c of ARCHIVE_CASES) {
      for (let i = 0; i < 20; i++) {
        const r = createRun(c, `arch-${i}`, FULL_POOL, [...(c.pact ?? [])], { inside: c.inside });
        expect(r.cs.suspects).toHaveLength(c.suspects ?? BALANCE.suspectCount);
        expect(r.extraChecks).toBe(c.extraChecks ?? 0);
        expect(Boolean(r.inside)).toBe(Boolean(c.inside));
        for (const [l, id] of Object.entries(c.fixed ?? {})) expect(r.cs.killer[l as keyof typeof r.cs.killer]).toBe(id);
        if (c.hint) {
          expect(r.cs.killer[c.hint.layer]).toBe(c.hint.trait);
          expect(consistentSuspects(r.cs).length).toBeGreaterThan(1);
        }
      }
    }
  });

  it('opens one by one; solving one marks it and never touches the story', () => {
    const p = defaultProgress();
    expect(archiveOpen(ARCHIVE_CASES[0].id, p.flags)).toBe(true);
    expect(archiveOpen(ARCHIVE_CASES[1].id, p.flags)).toBe(false);
    const c = ARCHIVE_CASES[0];
    const run = createRun(c, 'solve', FULL_POOL, [], { inside: c.inside });
    const before = { unlocked: p.unlockedCase, solved: [...p.solvedCases], copycats: p.copycats };
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v.kind).toBe('solved');
    expect(p.flags).toContain(archiveFlag(c.id));
    expect(archiveOpen(ARCHIVE_CASES[1].id, p.flags)).toBe(true);
    expect(p.unlockedCase).toBe(before.unlocked);
    expect(p.solvedCases).toEqual(before.solved);
    expect(p.copycats).toBe(before.copycats);
  });
});
