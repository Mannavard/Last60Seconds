import { describe, expect, it } from 'vitest';
import { planPurge, randomKiller } from '../src/core/killer';
import { buildPurgeScript, createNight, hide, makeRumors, resolveNight, runPurge, search, tracesRoom, type PurgeStep } from '../src/core/night';
import { canStep, distanceMap, isWalkable } from '../src/core/path';
import { SUSPICION } from '../src/data/gait';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import { FULL_POOL, LAYERS } from '../src/data/traits';

const cases = Array.from({ length: 150 }, (_, i) => {
  const rng = new Rng(1000 + i);
  const killer = randomKiller(rng);
  const night = createNight(rng, killer, { orientation: i % 2 ? 'portrait' : 'landscape' });
  return { rng, killer, night };
});

describe('createNight', () => {
  it('hides evidence anywhere, not only where he is sure to go', () => {
    let deadly = 0;
    for (const { killer, night } of cases) {
      expect(night.foundEvidence).toBe(false);
      expect(night.searched).toEqual([]);
      if (planPurge(night.spots, killer).targets.includes(night.evidenceIndex)) deadly++;
    }
    // Roughly in proportion to how many spots he checks — not always on a target.
    expect(deadly / cases.length).toBeLessThan(0.85);
    expect(deadly / cases.length).toBeGreaterThan(0.4);
  });

  it('starts with nobody hidden', () => {
    for (const { night } of cases) expect(night.playerSpot).toBeNull();
  });
});

describe('rumours', () => {
  it('come from distinct layers and "sure" ones are always true', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 200; i++) {
      const killer = randomKiller(rng);
      const rumors = makeRumors(rng, killer, 2, 1);
      expect(rumors).toHaveLength(3);
      expect(new Set(rumors.map((r) => r.layer)).size).toBe(3);
      for (const r of rumors) {
        expect(r.truthful).toBe(r.traitId === killer[r.layer]);
        if (r.sure) expect(r.truthful).toBe(true);
      }
    }
  });

  it('are true roughly rumorTruth of the time', () => {
    const rng = new Rng(8);
    let truthful = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) if (makeRumors(rng, randomKiller(rng), 1)[0].truthful) truthful++;
    expect(truthful / N).toBeCloseTo(BALANCE.rumorTruth, 1);
  });

  it('never exceed the number of layers', () => {
    expect(makeRumors(new Rng(1), randomKiller(new Rng(1)), 9)).toHaveLength(LAYERS.length);
  });
});

describe('gadgets', () => {
  it('UV shows the room with the evidence, not where he will strike', () => {
    for (const { night } of cases) expect(tracesRoom(night)).toBe(night.spots[night.evidenceIndex].roomId);
  });

  it('searching finds the evidence only in the right spot', () => {
    for (const { night } of cases.slice(0, 30)) {
      const wrong = (night.evidenceIndex + 1) % night.spots.length;
      expect(search(night, wrong)).toBe(false);
      expect(night.foundEvidence).toBe(false);
      expect(search(night, night.evidenceIndex)).toBe(true);
      expect(night.foundEvidence).toBe(true);
      expect(night.searched).toEqual([wrong, night.evidenceIndex]);
      night.searched = [];
      night.foundEvidence = false;
    }
  });
});

describe('buildPurgeScript', () => {
  it('walks step by step on walkable tiles, strikes from an adjacent tile, then leaves', () => {
    for (const { rng, killer, night } of cases) {
      hide(night, rng.int(0, 9));
      const plan = planPurge(night.spots, killer);
      const script = buildPurgeScript(rng, night, plan);

      expect(script[0].kind).toBe('enter');
      expect(script.at(-1)!.kind).toBe('leave');

      let pos = night.house.entry;
      const strikes: number[] = [];
      for (const step of script as PurgeStep[]) {
        if (step.kind === 'walk') {
          for (const p of step.path) {
            expect(Math.max(Math.abs(p.x - pos.x), Math.abs(p.y - pos.y))).toBe(1);
            expect(canStep(night.house, pos.x, pos.y, p.x - pos.x, p.y - pos.y)).toBe(true);
            expect(isWalkable(night.house, p.x, p.y)).toBe(true);
            pos = p;
          }
        }
        if (step.kind === 'sniff') {
          expect(plan.targets).not.toContain(step.spot);
          expect(night.spots[step.spot].adj).toContainEqual(pos);
        }
        if (step.kind === 'strike') {
          strikes.push(step.spot);
          expect(night.spots[step.spot].adj).toContainEqual(pos);
        }
      }
      expect(strikes).toEqual(plan.targets);
      expect(pos).toEqual(night.house.entry);
      expect(script.filter((s) => s.kind === 'sniff').length).toBeLessThanOrEqual(BALANCE.detour.max);
    }
  });
});

describe('how he moves (suspense beats)', () => {
  const full = Array.from({ length: 200 }, (_, i) => {
    const rng = new Rng(9000 + i);
    const killer = randomKiller(rng, FULL_POOL);
    const night = createNight(rng, killer, { orientation: i % 2 ? 'portrait' : 'landscape' });
    hide(night, i % 10);
    const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
    return { rng, killer, night, plan };
  });

  it('beats sit inside his walks and never change where he goes or whom he hits', () => {
    for (const { rng, killer, night, plan } of full) {
      const script = buildPurgeScript(rng.fork('s'), night, plan, { killer, arson: killer.pattern === 'arson' });
      let pos = night.house.entry;
      let alight = false;
      for (const st of script) {
        // Once the match is struck he runs: no stops, no beats, nothing about the house catches him.
        if (alight) expect(['walk', 'ignite', 'leave']).toContain(st.kind);
        if (st.kind === 'ignite') alight = true;
        if (st.kind === 'walk') {
          for (const b of st.beats ?? []) expect(b.at).toBeLessThan(st.path.length);
          for (const p of st.path) {
            expect(Math.max(Math.abs(p.x - pos.x), Math.abs(p.y - pos.y))).toBe(1);
            expect(canStep(night.house, pos.x, pos.y, p.x - pos.x, p.y - pos.y)).toBe(true);
            pos = p;
          }
          if (alight) expect(st.rush && !st.beats).toBe(true);
          else if (st.rush) expect(['brawler', 'sadist']).toContain(killer.pattern);
        }
        if (st.kind === 'out' || st.kind === 'back') expect(pos).toEqual(night.house.entry);
        if (st.kind === 'strike') expect(night.spots[st.spot].adj).toContainEqual(pos);
        if (st.kind === 'walk') for (const b of st.beats ?? []) if (b.what === 'light') expect(killer.phobia).toBe('nycto');
      }
      expect(script.flatMap((s) => (s.kind === 'strike' ? [s.spot] : []))).toEqual(plan.targets);
      expect(pos).toEqual(night.house.entry);
      // Without the sadist's extra stops and the returner's exit, the route is the same as with no beats at all.
      if (killer.pattern !== 'sadist' && killer.pattern !== 'returner') {
        const bare = buildPurgeScript(rng.fork('s'), night, plan, { arson: killer.pattern === 'arson' });
        const route = (sc: PurgeStep[]) => sc.flatMap((s) => (s.kind === 'walk' ? s.path : []));
        expect(route(script)).toEqual(route(bare));
      }
    }
  });

  it('the returner really leaves the house before his last spot; the brawler blocks the door first', () => {
    let returners = 0;
    for (const { rng, killer, night, plan } of full) {
      const script = buildPurgeScript(rng.fork('s'), night, plan, { killer });
      const kinds = script.map((s) => s.kind);
      if (killer.pattern === 'returner' && plan.targets.length > 1) {
        returners++;
        const out = kinds.indexOf('out');
        expect(kinds[out + 1]).toBe('back');
        expect(kinds.slice(out).filter((k) => k === 'strike')).toHaveLength(1);
      } else expect(kinds).not.toContain('out');
      expect(kinds.includes('block')).toBe(killer.pattern === 'brawler');
    }
    expect(returners).toBeGreaterThan(5);
  });

  it('night vision never stops to look around a doorway; the pedant never freezes mid-step (unless he listens)', () => {
    for (const { rng, killer, night, plan } of full) {
      const beats = buildPurgeScript(rng.fork('s'), night, plan, { killer }).flatMap((s) => (s.kind === 'walk' ? s.beats ?? [] : []));
      if (killer.sense === 'night') expect(beats.some((b) => b.what === 'threshold')).toBe(false);
      // (A listener freezes to listen whatever his habit.)
      if (killer.pattern === 'pedant' && killer.sense !== 'ear') expect(beats.some((b) => b.what === 'listen')).toBe(false);
    }
  });

  it('never freezes nose to a wall or at a turn, and stops looking around once he heads out', () => {
    let mid = 0;
    for (const { rng, killer, night, plan } of full) {
      for (const st of buildPurgeScript(rng.fork('s'), night, plan, { killer })) {
        if (st.kind !== 'walk') continue;
        for (const b of st.beats ?? []) {
          if (st.toward === 'exit') expect(['threshold', 'listen']).not.toContain(b.what);
          if (b.what !== 'listen' && b.what !== 'glance') continue;
          mid++;
          const [p, a, q] = [st.path[b.at - 2], st.path[b.at - 1], st.path[b.at]];
          // Walking (near enough) straight: at most a 45° swing, open floor two steps ahead.
          const d = { x: q.x - a.x, y: q.y - a.y };
          expect(Math.abs(a.x - p.x - d.x) + Math.abs(a.y - p.y - d.y)).toBeLessThanOrEqual(1);
          expect(isWalkable(night.house, a.x + 2 * d.x, a.y + 2 * d.y)).toBe(true);
        }
      }
    }
    expect(mid).toBeGreaterThan(20);
  });
});

describe('fake-out stops', () => {
  it('only at spots on his way or making noise — never a trip across the house', () => {
    let sniffs = 0;
    for (const { rng, killer, night } of cases) {
      hide(night, rng.int(0, 9));
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const script = buildPurgeScript(rng, night, plan);
      for (let i = 0; i < script.length; i++) {
        const st = script[i];
        if (st.kind === 'sniff' && !night.spots[st.spot].tags.has('noise')) {
          sniffs++;
          // His way to it (a «Подозрение» splits it: walk, notice, creep) and on to where he was going.
          const walks = (from: number, dir: 1 | -1) => {
            let n = 0;
            for (let j = from; j >= 0 && j < script.length; j += dir) {
              const x = script[j];
              if (x.kind === 'walk') n += x.path.length;
              else if (x.kind !== 'notice' && x.kind !== 'lookback') break;
            }
            return n;
          };
          const walkIn = walks(i - 1, -1);
          const walkOn = walks(i + 1, 1);
          const origin = walkStart(script, i, night.house.entry);
          const next = script.slice(i + 1).find((x) => (x.kind === 'walk' && x.toward !== st.spot) || x.kind === 'strike')!;
          const target = night.spots[(next.kind === 'walk' ? next.toward : (next as { spot: number }).spot) as number];
          const dist = distanceMap(night.house, origin);
          const direct = Math.min(...target.adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x])));
          expect(walkIn + walkOn - direct).toBeLessThanOrEqual(BALANCE.detour.maxExtra);
        }
      }
    }
    expect(sniffs).toBeGreaterThan(10);
  });
});

/** Where he stood before the walks that led up to step i. */
function walkStart(script: readonly PurgeStep[], i: number, entry: { x: number; y: number }) {
  let j = i - 1;
  while (j >= 0 && (script[j].kind === 'walk' || script[j].kind === 'notice')) j--;
  let pos = entry;
  for (let m = 0; m <= j; m++) {
    const x = script[m];
    if (x.kind === 'walk') pos = x.path[x.path.length - 1];
    if (x.kind === 'back' || x.kind === 'enter') pos = x.at;
  }
  return pos;
}

describe('«Подозрение»', () => {
  const full = Array.from({ length: 300 }, (_, i) => {
    const rng = new Rng(7700 + i);
    const killer = randomKiller(rng, FULL_POOL);
    const night = createNight(rng, killer, { orientation: i % 2 ? 'portrait' : 'landscape' });
    hide(night, i % 10);
    const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
    return { rng, killer, night, plan, script: buildPurgeScript(rng.fork('s'), night, plan, { killer, arson: killer.pattern === 'arson' }) };
  });

  it('he stops, creeps up to the spot and leans in there; never more than a few a night', () => {
    let seen = 0;
    for (const { killer, night, plan, script } of full) {
      expect(script.filter((s) => s.kind === 'notice').length).toBeLessThanOrEqual(BALANCE.suspect.max);
      let pos = night.house.entry;
      for (let i = 0; i < script.length; i++) {
        const st = script[i];
        if (st.kind === 'walk') pos = st.path[st.path.length - 1];
        if (st.kind !== 'notice') continue;
        seen++;
        expect(st.startle).toBe(SUSPICION[killer.pattern].startle);
        // Then the last tiles to it, and he stands at it: thinking, at a spot he'll hit or not.
        let j = i + 1;
        if (script[j].kind === 'walk') {
          const w = script[j] as Extract<PurgeStep, { kind: 'walk' }>;
          expect(w.toward).toBe(st.spot);
          expect(w.path.length).toBeLessThanOrEqual(BALANCE.suspect.creep);
          expect(Boolean(w.creep || w.rush)).toBe(true);
          pos = w.path[w.path.length - 1];
          j++;
        }
        const at = script[j];
        expect(['sniff', 'doubt', 'strike']).toContain(at.kind);
        expect((at as { spot: number }).spot).toBe(st.spot);
        expect(night.spots[st.spot].adj).toContainEqual(pos);
        if (at.kind === 'sniff') expect(plan.targets).not.toContain(st.spot);
        else expect(plan.targets).toContain(st.spot);
        if (at.kind !== 'strike') expect((at as { doubt?: number }).doubt).toBeGreaterThan(0);
      }
      // The brawler's stops are plain: when he freezes, he hits.
      if (killer.pattern === 'brawler') for (const s of script) if (s.kind === 'sniff') expect(s.doubt).toBeUndefined();
    }
    expect(seen).toBeGreaterThan(150);
  });

  it('the double take is the sadist\'s and the returner\'s: he walks off, turns back — and hits only what was on his list', () => {
    let takes = 0;
    for (const { killer, plan, script } of full) {
      for (let i = 0; i < script.length; i++) {
        const st = script[i];
        if (st.kind !== 'lookback') continue;
        takes++;
        expect(['sadist', 'returner']).toContain(killer.pattern);
        const before = script.slice(0, i).reverse().find((s) => s.kind === 'sniff' || s.kind === 'doubt') as { kind: string; spot: number };
        expect(before.spot).toBe(st.spot);
        if (before.kind === 'doubt') {
          const strike = script.slice(i).find((s) => s.kind === 'strike') as Extract<PurgeStep, { kind: 'strike' }>;
          expect(strike.spot).toBe(st.spot);
          expect(strike.sure).toBe(true);
        } else expect(plan.targets).not.toContain(st.spot);
      }
    }
    expect(takes).toBeGreaterThan(10);
  });

  it('it looks the same at your spot whether he hits it or not; the longest doubt is at the one next on his list', () => {
    const at = (want: boolean) => full.flatMap(({ plan, script }) => script.flatMap((s) => (s.kind === 'sniff' && s.doubt !== undefined && (s.spot === plan.nextInLine) === want ? [s.doubt] : [])));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(at(true))).toBeGreaterThan(mean(at(false)));
  });

  it('he looks a room over from inside it, not from the doorway', () => {
    let inside = 0;
    let all = 0;
    for (const { night, script } of full) {
      for (const st of script) {
        if (st.kind !== 'walk') continue;
        for (const b of st.beats ?? []) {
          if (b.what !== 'threshold' || b.at < 1) continue;
          all++;
          // He stands on path[at - 1]: in the room, and a step past its first tile.
          const p = st.path[b.at - 1];
          const before = st.path[b.at - 2];
          if (night.house.roomOf[p.y][p.x] === b.room && before && night.house.roomOf[before.y][before.x] === b.room) inside++;
        }
      }
    }
    expect(all).toBeGreaterThan(100);
    expect(inside / all).toBeGreaterThan(0.75);
  });

  it('he walks any way, not only along the grid', () => {
    const diag = full.flatMap(({ night, script }) => {
      let pos = night.house.entry;
      return script.flatMap((s) => (s.kind === 'walk' ? s.path.map((p) => { const d = p.x !== pos.x && p.y !== pos.y; pos = p; return d; }) : []));
    });
    expect(diag.filter(Boolean).length / diag.length).toBeGreaterThan(0.15);
  });
});

describe('resolveNight', () => {
  it('dies on a target, survives elsewhere; only the evidence gives a hard fact', () => {
    for (const { killer, night } of cases) {
      const plan = planPurge(night.spots, killer);
      for (let i = 0; i < night.spots.length; i++) {
        hide(night, i);
        const o = resolveNight(night, plan);
        if (plan.targets.includes(i)) {
          expect(o).toMatchObject({ survived: false, clues: 0, seen: BALANCE.observationsDead, killedAtOrder: plan.targets.indexOf(i) + 1 });
        } else {
          expect(o.survived).toBe(true);
          expect(o.clues).toBe(0);
          expect(o.seen).toBe(BALANCE.observationsAlive);
        }
      }
    }
  });

  it('evidence found in a search is kept even by the dead', () => {
    const { killer, night } = cases[2];
    const plan = planPurge(night.spots, killer);
    search(night, night.evidenceIndex);
    hide(night, plan.targets[0]);
    expect(resolveNight(night, plan)).toMatchObject({ survived: false, foundEvidence: true, clues: 1 });
    night.playerSpot = null;
    expect(resolveNight(night, plan)).toMatchObject({ caughtInOpen: true, clues: 1 });
    // On hard the paper stays in the house when he gets you.
    night.keepEvidence = false;
    expect(resolveNight(night, plan)).toMatchObject({ caughtInOpen: true, foundEvidence: true, clues: 0 });
    night.searched = [];
    night.foundEvidence = false;
  });

  it('not hiding means death', () => {
    const { killer, night } = cases[1];
    night.playerSpot = null;
    expect(resolveNight(night, planPurge(night.spots, killer))).toMatchObject({ survived: false, caughtInOpen: true, seen: 0 });
  });

  it('there is always a way to survive (3 safe spots each night)', () => {
    for (const { killer, night } of cases) {
      const plan = planPurge(night.spots, killer);
      expect(night.spots.length - plan.targets.length).toBeGreaterThanOrEqual(BALANCE.spotsPerHouse - BALANCE.clearCount - 1);
    }
  });
});

describe('runPurge across a case', () => {
  it('plays every night of a case: more checks later on, a couple of signs at the door each night', () => {
    for (let i = 0; i < 60; i++) {
      const rng = new Rng(4000 + i);
      const killer = randomKiller(rng);
      for (let night = 1; night <= BALANCE.maxNights; night++) {
        const n = createNight(rng.fork(`n${night}`), killer, { night });
        expect(n.clearCount).toBe(BALANCE.clearByNight[night - 1]);
        expect(n.rumors).toHaveLength(BALANCE.doorSigns);
        for (const r of n.rumors) expect(r.hint.length).toBeGreaterThan(5);
        hide(n, i % 10);
        const { script, plan } = runPurge(rng.fork(`p${night}`), n, killer);
        expect(script.filter((s) => s.kind === 'strike').map((s) => (s.kind === 'strike' ? s.spot : -1))).toEqual(plan.targets);
        expect(script.at(-1)!.kind).toBe('leave');
      }
    }
  });
});

describe('signs at the door (part 36)', () => {
  it('come from the layers asked for, in order (the lesson), and never name the whole profile', () => {
    const rng = new Rng(77);
    const killer = randomKiller(rng);
    const n = createNight(rng.fork('n'), killer, { night: 1, signLayers: ['phobia', 'sense'], rumorTruth: 1 });
    expect(n.rumors.map((r) => r.layer)).toEqual(['phobia', 'sense']);
    expect(n.rumors.map((r) => r.traitId)).toEqual([killer.phobia, killer.sense]);
    expect(n.rumors.length).toBeLessThan(LAYERS.length);
  });
});

describe('gadgets at the door (part 40)', () => {
  it('the peephole shows his weapon and the camera his fear — for sure, on top of the night\'s signs', () => {
    for (let i = 0; i < 40; i++) {
      const rng = new Rng(6100 + i);
      const killer = randomKiller(rng);
      const n = createNight(rng.fork('n'), killer, { night: 2, sureLayers: ['tool', 'phobia'], rumorTruth: 0 });
      expect(n.rumors).toHaveLength(Math.min(LAYERS.length, BALANCE.doorSigns + 2));
      const [tool, phobia] = n.rumors;
      expect(tool).toMatchObject({ layer: 'tool', traitId: killer.tool, sure: true, truthful: true });
      expect(tool.text).toContain('В глазок');
      expect(phobia).toMatchObject({ layer: 'phobia', traitId: killer.phobia, sure: true, truthful: true });
      expect(phobia.text).toContain('Камера');
    }
  });

  it('the baby monitor: nothing at the door is misheard', () => {
    const rng = new Rng(6200);
    const killer = randomKiller(rng);
    const n = createNight(rng.fork('n'), killer, { rumorTruth: 1 });
    for (const r of n.rumors) expect(r.traitId).toBe(killer[r.layer]);
  });
});

describe('the second find: a note about a fear (Part 47)', () => {
  it('lies apart from the paper, is found by a search, and only when the case has one', async () => {
    const { createNight, search, findAt, allFound } = await import('../src/core/night');
    const { Rng } = await import('../src/core/rng');
    const killer = { sense: 'ear', phobia: 'lame', pattern: 'pedant', tool: 'axe' } as const;
    for (let i = 0; i < 50; i++) {
      const without = createNight(new Rng(`fn-${i}`), killer, { night: 2 });
      expect(without.noteIndex).toBeNull();
      const n = createNight(new Rng(`fn-${i}`), killer, { night: 2, note: true });
      // The note changes nothing else about the night.
      expect(n.evidenceIndex).toBe(without.evidenceIndex);
      expect(n.noteIndex).not.toBeNull();
      expect(n.noteIndex).not.toBe(n.evidenceIndex);
      expect(findAt(n, n.noteIndex!)).toBe('note');
      search(n, n.evidenceIndex);
      expect(allFound(n)).toBe(false);
      search(n, n.noteIndex!);
      expect(n.foundNote).toBe(true);
      expect(allFound(n)).toBe(true);
    }
  });
});
