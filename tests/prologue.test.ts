import { describe, expect, it } from 'vitest';
import { PROLOGUE_KILLER, prologueHunt, prologueNight, roomOrder } from '../src/core/prologue';
import { findPath } from '../src/core/path';

describe('prologue', () => {
  it('is the same house every time', () => {
    const a = prologueNight('landscape');
    const b = prologueNight('landscape');
    expect(a.spots.map((s) => [s.x, s.y, s.template.id])).toEqual(b.spots.map((s) => [s.x, s.y, s.template.id]));
  });

  for (const o of ['landscape', 'portrait'] as const) {
    it(`finds you wherever you hide (${o}): a look on his first pass, the next room, back to yours, a turn, you`, () => {
      const spots = prologueNight(o).spots.length;
      for (let p = 0; p < spots; p++) {
        const n = prologueNight(o);
        n.playerSpot = p;
        const { script, outcome } = prologueHunt(n, PROLOGUE_KILLER);
        const roomAt = (q: { x: number; y: number }) => n.house.roomOf[q.y][q.x];
        const mine = roomAt(n.spots[p].adj[0]);
        const strikes = script.filter((s) => s.kind === 'strike');
        const last = script[script.length - 1];
        expect(last.kind === 'strike' && last.spot === p).toBe(true);
        // Nobody hits you before the end.
        expect(strikes.slice(0, -1).some((s) => s.kind === 'strike' && s.spot === p)).toBe(false);
        expect(outcome.survived).toBe(false);
        // Where he stands each time he looks at your place: always inside your room (never through a wall).
        let at = n.house.entry;
        let look = -1;
        let back = -1;
        script.forEach((s, k) => {
          if (s.kind === 'walk') at = s.path[s.path.length - 1];
          if ((s.kind === 'notice' || s.kind === 'lookback') && s.spot === p) expect(roomAt(at)).toBe(mine);
          if (s.kind === 'notice' && s.spot === p) look = k;
          if (s.kind === 'lookback') back = k;
        });
        const round = roomOrder(n, p, true);
        if (round[round.length - 1] === mine) {
          // Yours is the last room of his round: no look on the way, a quick turn at the end, a step short
          // of the room's door.
          expect(look).toBe(-1);
          const turn = script[back];
          expect(turn.kind === 'lookback' && !turn.slow).toBe(true);
          continue;
        }
        // He looks at it on his first pass, goes on into another room, and only then comes back for you.
        expect(look).toBeGreaterThan(0);
        expect(back).toBeGreaterThan(look);
        const between = script.slice(look, back).filter((s) => s.kind === 'strike' || s.kind === 'sniff');
        expect(between.length).toBeGreaterThan(0);
        expect(between.some((s) => (s.kind === 'strike' || s.kind === 'sniff') && roomAt(n.spots[s.spot].adj[0]) !== mine)).toBe(true);
        // He goes round at least four rooms.
        const rooms = new Set<number>();
        for (const s of script) if (s.kind === 'walk') for (const q of s.path) if (roomAt(q) >= 0) rooms.add(roomAt(q));
        expect(rooms.size).toBeGreaterThanOrEqual(4);
        // At the end he stops on his plain way to the front door: his last walk is the start of the very
        // path he would take to leave.
        const walk = script[back - 1];
        expect(walk.kind).toBe('walk');
        let from = n.house.entry;
        for (const s of script.slice(0, back - 1)) if (s.kind === 'walk') from = s.path[s.path.length - 1];
        const home = findPath(n.house, from, [n.house.entry]) ?? [];
        // (Unless no way out in this house passes your room: then he comes back to its door.)
        const passes = home.some((q) => roomAt(q) === mine);
        if (walk.kind === 'walk' && passes) expect(home.slice(0, walk.path.length)).toEqual(walk.path);
      }
    });
  }
});
