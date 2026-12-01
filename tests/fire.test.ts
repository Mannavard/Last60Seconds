import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { randomKiller } from '../src/core/killer';
import { buildPurgeScript, createNight, hide, runPurge } from '../src/core/night';
import { planPurge } from '../src/core/killer';
import { entryRoom, outsideSpot, resolveFire, spotBurnTime, spreadFire } from '../src/core/fire';
import { FULL_POOL, type Killer } from '../src/data/traits';
import { BALANCE } from '../src/data/balance';
import { TILE } from '../src/core/types';

const arsonist = (rng: Rng): Killer => ({ ...randomKiller(rng, FULL_POOL), pattern: 'arson' });

describe('the arsonist (Part 46)', () => {
  it('sets one or two fires on his way out, never in the room with the front door', () => {
    let two = 0;
    for (let i = 0; i < 150; i++) {
      const rng = new Rng(700 + i);
      const killer = arsonist(rng);
      const night = createNight(rng.fork('n'), killer, { night: 2 });
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const script = buildPurgeScript(rng.fork('s'), night, plan, { arson: true });
      const fires = script.flatMap((s) => (s.kind === 'ignite' ? [s] : []));
      expect(fires.length).toBeGreaterThanOrEqual(1);
      expect(fires.length).toBeLessThanOrEqual(BALANCE.fire.maxFires);
      if (fires.length === 2) two++;
      const hall = entryRoom(night.house);
      for (const f of fires) {
        expect(night.spots[f.spot].roomId).not.toBe(hall);
        expect(night.spots[f.spot].tags.has('cloth') || night.spots[f.spot].tags.has('wood')).toBe(true);
      }
      // All his checks come before the fires; the first fire is tick 0, the clock only goes forward.
      const lastStrike = script.map((s) => s.kind).lastIndexOf('strike');
      expect(script.findIndex((s) => s.kind === 'ignite')).toBeGreaterThan(lastStrike);
      expect(fires[0].tick).toBe(0);
      if (fires[1]) expect(fires[1].tick).toBeGreaterThanOrEqual(BALANCE.fire.ignite);
      const leave = script[script.length - 1];
      expect(leave.kind).toBe('leave');
      if (leave.kind === 'leave') expect(leave.tick).toBeGreaterThanOrEqual(fires[fires.length - 1].tick + BALANCE.fire.ignite);
    }
    expect(two).toBeGreaterThan(50);
  });

  it('fire never crosses a wall and starts at the splashed furniture', () => {
    const rng = new Rng(42);
    const killer = arsonist(rng);
    const night = createNight(rng.fork('n'), killer, { night: 2 });
    const spot = night.spots.find((s) => s.tags.has('wood'))!;
    const times = spreadFire(night.house, night.spots, [{ spot: spot.index, tick: 0 }], 500);
    expect(spotBurnTime(times, spot)).toBe(0);
    for (let y = 0; y < night.house.h; y++) {
      for (let x = 0; x < night.house.w; x++) {
        const t = night.house.tiles[y][x];
        if (t === TILE.WALL || t === TILE.VOID) expect(times[y][x]).toBe(-1);
      }
    }
  });

  it('the window and the balcony are outside the fire; an escape path is always ahead of the flames', () => {
    let escapes = 0;
    for (let i = 0; i < 80; i++) {
      const rng = new Rng(1300 + i);
      const killer = arsonist(rng);
      const probe = createNight(rng.fork('n'), killer, { night: 2 });
      for (const s of probe.spots) {
        const night = createNight(rng.fork('n'), killer, { night: 2 });
        hide(night, s.index);
        const { outcome, fire, plan } = runPurge(rng.fork('p'), night, killer);
        if (plan.targets.includes(s.index)) {
          expect(fire!.fate).toBe('none');
          continue;
        }
        if (outsideSpot(s)) expect(outcome.survived).toBe(true);
        const esc = fire!.escape;
        if (fire!.fate === 'escaped' && esc) {
          escapes++;
          esc.path.forEach((p, k) => {
            const t = fire!.times[p.y][p.x];
            expect(t < 0 || esc.from + k < t).toBe(true);
          });
        }
        expect(outcome.survived).toBe(fire!.fate !== 'burned');
      }
    }
    expect(escapes).toBeGreaterThan(100);
  });

  it('can burn you in a spot he never checked — and hiding in the spot he sets alight is death', () => {
    let burnedUnchecked = 0;
    for (let i = 0; i < 60; i++) {
      const rng = new Rng(2100 + i);
      const killer = arsonist(rng);
      const probe = createNight(rng.fork('n'), killer, { night: 2 });
      for (const s of probe.spots) {
        const night = createNight(rng.fork('n'), killer, { night: 2 });
        hide(night, s.index);
        const { outcome, fire, plan, script } = runPurge(rng.fork('p'), night, killer);
        if (plan.targets.includes(s.index)) continue;
        if (outcome.fire === 'burned') burnedUnchecked++;
        if (script.some((st) => st.kind === 'ignite' && st.spot === s.index)) expect(fire!.fate).toBe('burned');
      }
    }
    expect(burnedUnchecked).toBeGreaterThan(0);
  });

  it('resolveFire: nobody hidden, nothing to resolve', () => {
    const rng = new Rng(5);
    const night = createNight(rng, arsonist(rng), { night: 2 });
    const f = resolveFire(night.house, night.spots, [{ spot: 0, tick: 0 }], 20, null, false);
    expect(f.fate).toBe('none');
  });

  it('other killers never light anything', () => {
    for (let i = 0; i < 40; i++) {
      const rng = new Rng(3300 + i);
      const killer = { ...randomKiller(rng, FULL_POOL), pattern: 'pedant' as const };
      const night = createNight(rng.fork('n'), killer, { night: 2 });
      hide(night, 0);
      const { script, fire } = runPurge(rng.fork('p'), night, killer);
      expect(fire).toBeNull();
      expect(script.some((s) => s.kind === 'ignite')).toBe(false);
    }
  });
});
