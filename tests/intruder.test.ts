import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { randomKiller } from '../src/core/killer';
import { createNight, hide, noticeOdd, runPurge, search } from '../src/core/night';
import { FULL_POOL, TRAITS } from '../src/data/traits';
import { HOUSE_TELLS, LAIR_TELLS } from '../src/data/intruder';

describe('he was in the house all along (Part 46)', () => {
  it('hides in a dark or tight spot he isn\'t afraid of, never the one with the paper', () => {
    for (let i = 0; i < 300; i++) {
      const rng = new Rng(400 + i);
      const killer = randomKiller(rng, FULL_POOL);
      const night = createNight(rng.fork('n'), killer, { night: 2, inside: true });
      const lair = night.spots[night.lair!];
      expect(night.lair).not.toBe(night.evidenceIndex);
      const fear = TRAITS.phobia[killer.phobia].effect?.tags ?? [];
      expect(fear.some((t) => lair.tags.has(t))).toBe(false);
      // Never out in the open (a window, a curtain) while a closed spot is left.
      if (night.spots.some((s) => s.index !== night.evidenceIndex && !s.tags.has('open') && !fear.some((t) => s.tags.has(t)))) {
        expect(lair.tags.has('open')).toBe(false);
      }
    }
  });

  it('the same house and signs as an ordinary night, but the signs come from inside', () => {
    for (let i = 0; i < 50; i++) {
      const killer = randomKiller(new Rng(i), FULL_POOL);
      const a = createNight(new Rng(900 + i), killer, { night: 2 });
      const b = createNight(new Rng(900 + i), killer, { night: 2, inside: true });
      expect(b.spots.map((s) => s.template.id)).toEqual(a.spots.map((s) => s.template.id));
      expect(b.evidenceIndex).toBe(a.evidenceIndex);
      expect(a.lair).toBeNull();
      for (const r of b.rumors) {
        const def = (TRAITS[r.layer] as Record<string, { inside: readonly string[] }>)[r.traitId];
        expect(def.inside).toContain(r.text);
      }
    }
  });

  it('his round starts from his hiding place and never checks it', () => {
    for (let i = 0; i < 150; i++) {
      const rng = new Rng(1600 + i);
      const killer = randomKiller(rng, FULL_POOL);
      const night = createNight(rng.fork('n'), killer, { night: 2, inside: true });
      const other = night.spots.find((s) => s.index !== night.lair)!;
      hide(night, other.index);
      const { plan, script } = runPurge(rng.fork('p'), night, killer);
      expect(plan.targets).not.toContain(night.lair);
      expect(script[0]).toMatchObject({ kind: 'emerge', spot: night.lair });
      expect(script[script.length - 1].kind).toBe('leave');
    }
  });

  it('opening his hiding place — or hiding in it — is death, and you see what was in his hand', () => {
    for (let i = 0; i < 40; i++) {
      const rng = new Rng(2600 + i);
      const killer = randomKiller(rng, FULL_POOL);
      const a = createNight(rng.fork('n'), killer, { night: 2, inside: true });
      expect(search(a, a.lair!)).toBe(false);
      expect(a.ambushed).toBe(true);
      expect(a.searched).not.toContain(a.lair);
      const r1 = runPurge(rng.fork('p'), a, killer);
      expect(r1.outcome).toMatchObject({ survived: false, ambushed: true });
      expect(r1.observations[0]?.kind).toBe('weapon');
      expect(r1.observations[0]?.text).toContain(TRAITS.tool[killer.tool].seen);

      const b = createNight(rng.fork('n'), killer, { night: 2, inside: true });
      hide(b, b.lair!);
      expect(runPurge(rng.fork('p'), b, killer).outcome.ambushed).toBe(true);
    }
  });

  it('a search in his room gives his spot away; elsewhere the house tells once', () => {
    let strong = 0;
    for (let i = 0; i < 100; i++) {
      const rng = new Rng(3600 + i);
      const killer = randomKiller(rng, FULL_POOL);
      const night = createNight(rng.fork('n'), killer, { night: 2, inside: true });
      const den = night.spots[night.lair!];
      let houseTells = 0;
      for (const s of night.spots) {
        if (s.index === night.lair) continue;
        const tell = noticeOdd(rng.fork(`o${s.index}`), night, s.index);
        if (s.roomId === den.roomId) {
          expect(tell?.strong).toBe(true);
          expect(tell?.text).toBe(LAIR_TELLS[den.template.id] ?? tell?.text);
          strong++;
        } else if (tell) {
          expect(HOUSE_TELLS).toContain(tell.text);
          houseTells++;
        }
      }
      expect(houseTells).toBeLessThanOrEqual(1);
    }
    expect(strong).toBeGreaterThan(20);
  });

  it('survivors find where he slept', () => {
    let found = 0;
    for (let i = 0; i < 80; i++) {
      const rng = new Rng(4600 + i);
      const killer = { ...randomKiller(rng, FULL_POOL), pattern: 'pedant' as const };
      const night = createNight(rng.fork('n'), killer, { night: 1, inside: true });
      for (const s of night.spots) {
        if (s.index === night.lair) continue;
        const n2 = createNight(rng.fork('n'), killer, { night: 1, inside: true });
        hide(n2, s.index);
        const { outcome, observations } = runPurge(rng.fork('p'), n2, killer);
        if (!outcome.survived) continue;
        expect(observations.some((o) => o.kind === 'trace' && o.text.includes('Он жил в этом доме'))).toBe(true);
        found++;
        break;
      }
    }
    expect(found).toBeGreaterThan(40);
  });
});
