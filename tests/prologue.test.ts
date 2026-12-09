import { describe, expect, it } from 'vitest';
import { PROLOGUE_KILLER, prologueHunt, prologueNight } from '../src/core/prologue';

describe('prologue', () => {
  it('is the same house every time', () => {
    const a = prologueNight('landscape');
    const b = prologueNight('landscape');
    expect(a.spots.map((s) => [s.x, s.y, s.template.id])).toEqual(b.spots.map((s) => [s.x, s.y, s.template.id]));
  });

  for (const o of ['landscape', 'portrait'] as const) {
    it(`finds you wherever you hide (${o}): others first, then a turn back, then you`, () => {
      const spots = prologueNight(o).spots.length;
      for (let p = 0; p < spots; p++) {
        const n = prologueNight(o);
        n.playerSpot = p;
        const { script, outcome } = prologueHunt(n, PROLOGUE_KILLER);
        const strikes = script.filter((s) => s.kind === 'strike');
        expect(strikes.length).toBeGreaterThanOrEqual(6);
        // Every look at your place comes from inside your room: never through a wall.
        const room = new Set(n.spots[p].adj.map((a) => n.house.roomOf[a.y][a.x]));
        let at = n.house.entry;
        for (const s of script) {
          if (s.kind === 'walk') at = s.path[s.path.length - 1];
          if ((s.kind === 'notice' || s.kind === 'lookback') && s.spot === p) expect(room.has(n.house.roomOf[at.y][at.x])).toBe(true);
        }
        const last = script[script.length - 1];
        expect(last.kind === 'strike' && last.spot === p).toBe(true);
        // Nobody hits you before the end.
        expect(strikes.slice(0, -1).some((s) => s.kind === 'strike' && s.spot === p)).toBe(false);
        // The turn back to you comes before the blow.
        expect(script.some((s) => s.kind === 'lookback' && s.spot === p)).toBe(true);
        expect(outcome.survived).toBe(false);
      }
    });
  }
});
