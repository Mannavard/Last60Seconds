import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { randomKiller } from '../src/core/killer';
import { createNight, hide, runPurge } from '../src/core/night';
import { lightAt, shapeSeenClose } from '../src/core/sight';
import { FULL_POOL, type Killer } from '../src/data/traits';
import { isWalkable } from '../src/core/path';

/** Survived nights hidden in a random spot: how often the morning writes his shape down. */
function rate(make: (rng: Rng) => Killer, n = 250): { written: number; survived: number } {
  let written = 0;
  let survived = 0;
  for (let i = 0; i < n; i++) {
    const rng = new Rng(`sight-${i}`);
    const killer = make(rng);
    const night = createNight(rng.fork('n'), killer, { night: 2 });
    hide(night, rng.fork('me').int(0, night.spots.length - 1));
    const res = runPurge(rng.fork('p'), night, killer, { height: 'tall', she: false, plain: false });
    if (!res.outcome.survived) continue;
    survived++;
    const looks = res.observations.some((o) => o.kind === 'looks');
    expect(looks).toBe(shapeSeenClose(night.house, night.spots, killer, res.script, night.playerSpot));
    if (looks) written++;
  }
  return { written, survived };
}

describe('his shape: only light shows how tall he is', () => {
  it('a room with the light on shows him anywhere in it', () => {
    const night = createNight(new Rng('lit'), randomKiller(new Rng('k'), FULL_POOL), { night: 2 });
    const { house } = night;
    for (let y = 0; y < house.h; y++) {
      for (let x = 0; x < house.w; x++) {
        const room = house.roomOf[y]?.[x] ?? -1;
        if (room >= 0 && isWalkable(house, x, y)) expect(lightAt(house, { sense: 'ear' }, [room], { x, y })).toBe(true);
      }
    }
  });

  it('the night-sighted one cuts the power: lamps show nothing, so he is lit less often', () => {
    let lamp = 0;
    let dark = 0;
    for (let i = 0; i < 40; i++) {
      const { house } = createNight(new Rng(`h-${i}`), randomKiller(new Rng('k'), FULL_POOL), { night: 2 });
      for (let y = 0; y < house.h; y++) {
        for (let x = 0; x < house.w; x++) {
          if (!isWalkable(house, x, y)) continue;
          if (lightAt(house, { sense: 'ear' }, [], { x, y })) lamp++;
          if (lightAt(house, { sense: 'night' }, [], { x, y })) dark++;
          if (lightAt(house, { sense: 'night' }, [], { x, y })) expect(lightAt(house, { sense: 'ear' }, [], { x, y })).toBe(true);
        }
      }
    }
    expect(dark).toBeLessThan(lamp);
  });

  it('the morning writes his shape down only some nights, never for free', () => {
    const plainKiller = rate((rng) => ({ ...randomKiller(rng, FULL_POOL), sense: 'ear', phobia: 'lame' }));
    expect(plainKiller.written / plainKiller.survived).toBeGreaterThan(0.05);
    expect(plainKiller.written / plainKiller.survived).toBeLessThan(0.9);
    // Afraid of the dark, he switches every room on: he is seen far more often.
    const lightOn = rate((rng) => ({ ...randomKiller(rng, FULL_POOL), sense: 'ear', phobia: 'nycto' }));
    expect(lightOn.written / lightOn.survived).toBeGreaterThan(plainKiller.written / plainKiller.survived);
    // In the dark with the power cut, he is hardly ever made out.
    const night = rate((rng) => ({ ...randomKiller(rng, FULL_POOL), sense: 'night', phobia: 'lame' }));
    expect(night.written / night.survived).toBeLessThan(plainKiller.written / plainKiller.survived);
  });
});
