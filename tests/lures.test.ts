import { describe, expect, it } from 'vitest';
import { randomKiller } from '../src/core/killer';
import { createNight, hide, runPurge, type PurgeStep } from '../src/core/night';
import { handledIn, placeLures, reaction } from '../src/core/lures';
import { samePiece } from '../src/core/court';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import { PATTERN_LURES, SENSE_LURES } from '../src/data/lures';

const nights = Array.from({ length: 200 }, (_, i) => {
  const rng = new Rng(`lure-${i}`);
  const killer = randomKiller(rng);
  const night = createNight(rng, killer, { orientation: i % 2 ? 'portrait' : 'landscape' });
  night.lures = placeLures(rng.fork('lures'), night.house, killer);
  return { rng, killer, night };
});

describe('placeLures', () => {
  it('puts one thing per piece, never on a hiding place, and something of his own where the house allows', () => {
    let his = 0;
    for (const { killer, night } of nights) {
      const lures = night.lures!;
      expect(lures.length).toBeLessThanOrEqual(BALANCE.lures.count[1]);
      lures.forEach((l, i) => {
        expect(lures.findIndex((m) => samePiece(m.piece, l.piece))).toBe(i);
        expect(night.house.spots.some((s) => s.x === l.piece.x && s.y === l.piece.y && s.furniture === l.piece.kind)).toBe(false);
      });
      if (lures.some((l) => reaction(killer, l))) his++;
    }
    expect(his / nights.length).toBeGreaterThan(0.9);
  });

  it('is not a give-away: things of every kind turn up whoever comes', () => {
    const kinds = new Set(nights.flatMap(({ night }) => night.lures!.map((l) => l.kind)));
    for (const k of [...Object.values(SENSE_LURES).flat(), ...Object.values(PATTERN_LURES).flat()]) expect(kinds.has(k)).toBe(true);
    // A crooked picture is no sign of a pedant: crooked ones hang in other killers' houses too.
    const crooked = nights.filter(({ killer, night }) => killer.pattern !== 'pedant' && night.lures!.some((l) => l.kind === 'picture' && l.start === 'askew'));
    expect(crooked.length).toBeGreaterThan(10);
  });
});

describe('the script', () => {
  it('handles a few things on his way — some nights none, never more than allowed — and keeps the outcome', () => {
    let some = 0;
    for (const { rng, killer, night } of nights) {
      hide(night, night.spots[0].index);
      const { script, plan } = runPurge(rng.fork('purge'), night, killer);
      const lureSteps = script.filter((s): s is Extract<PurgeStep, { kind: 'lure' }> => s.kind === 'lure');
      const hands = lureSteps.filter((s) => s.act !== 'look');
      expect(hands.length).toBeLessThanOrEqual(BALANCE.lures.touches);
      expect(lureSteps.filter((s) => s.act === 'look').length).toBeLessThanOrEqual(BALANCE.lures.looks);
      for (const s of hands) expect(reaction(killer, night.lures![s.lure])?.after).toBe(s.after);
      // Every blow of the plan is still struck, in order.
      expect(script.filter((s) => s.kind === 'strike').map((s) => (s as { spot: number }).spot)).toEqual(plan.targets);
      // He stands beside what he handles.
      script.forEach((s, i) => {
        if (s.kind !== 'lure' || s.act === 'look') return;
        const prev = script.slice(0, i).reverse().find((x) => x.kind === 'walk') as Extract<PurgeStep, { kind: 'walk' }>;
        const at = prev.path[prev.path.length - 1];
        expect(night.lures![s.lure].adj.some((a) => a.x === at.x && a.y === at.y)).toBe(true);
      });
      if (handledIn(night.lures, script).length) some++;
    }
    // Most nights give the morning something beyond his ritual — not all of them.
    expect(some / nights.length).toBeGreaterThan(0.5);
    expect(some / nights.length).toBeLessThan(1);
  });
});
