/**
 * Court balance sweep (run with SIM=1 npx vitest run tests/court-sim.test.ts): a bot agent plays the
 * dives of many cases and builds the court case against the right man. It shows how often each
 * question gets an answer, and how often all four fit into the alertness he'll stand.
 * Skill: how often the bot hides where he won't look (else a random spot).
 */
import { describe, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { Rng } from '../src/core/rng';
import { createNight, runPurge } from '../src/core/night';
import { courtCase, pickScene, piecesOf, recordScene, samePiece, sendToLab, victimBlood } from '../src/core/court';
import { SCENE_PIECES } from '../src/data/court';
import { interrogate, searchHome, takeSample } from '../src/core/day';
import { takeEvidence } from '../src/core/caseGen';
import { planPurge } from '../src/core/killer';
import { BALANCE } from '../src/data/balance';

const SIM = Boolean((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SIM);

function play(seed: string, dives: number, skill: number, identCost: number) {
  const r = createRun(CASES[1], seed);
  const cs = r.cs;
  const rng = new Rng(`bot-${seed}`);
  let survived = 0;
  for (let n = 1; n <= dives; n++) {
    cs.night = n;
    const nr = new Rng(`${seed}-n${n}`);
    const night = createNight(nr.fork('n'), cs.killer, { night: n });
    const plan = planPurge(night.spots, cs.killer, { clearCount: night.clearCount, house: night.house });
    const safe = night.spots.filter((s) => !plan.targets.includes(s.index));
    night.playerSpot = rng.chance(skill) && safe.length ? rng.pick(safe).index : rng.pick(night.spots).index;
    const taken = (cs.lab?.scenes ?? []).flatMap((t) => (t.item ? [t.item] : []));
    const scene = pickScene(nr.fork('scene'), night.house, cs.mo!, taken);
    const victim = victimBlood(nr.fork('victim'), cs.bloods![cs.killerIndex]);
    const res = runPurge(nr.fork('purge'), { ...night, scene }, cs.killer);
    const did = res.script.some((s) => s.kind === 'scene') ? scene : null;
    if (did) recordScene(cs, n, night.house, did, victim);
    // A paper a night, about half the time (the ✉ is found in a search before he comes).
    if (rng.chance(0.5)) takeEvidence(cs);
    const all = piecesOf(night.house);
    const guessable = all.filter((p) => Object.values(SCENE_PIECES).some((k) => k.includes(p.kind)));
    let picks;
    if (res.outcome.survived && did) {
      survived++;
      picks = [did.piece, rng.pick(all.filter((p) => !samePiece(p, did.piece)))];
    } else picks = rng.shuffle(guessable.length >= 2 ? guessable : all).slice(0, 2);
    sendToLab(cs, n, night.house, did, victim, picks);
  }
  // The day: identification first, then the court's two quiet actions on him; his home is searched at the arrest.
  r.alert = identCost;
  const k = cs.killerIndex;
  const asked = interrogate(r, k);
  const sampled = takeSample(r, k);
  const fled = r.alert > BALANCE.alert.flee;
  const held = structuredClone(r);
  searchHome(held, k, { watch: 0, ask: 0, search: 0, sample: 0 });
  const pillars = courtCase(held.cs, held, k);
  return { survived, pillars: pillars.map((p) => p.ok), fled, ok: asked.ok && sampled.ok };
}

describe.skipIf(!SIM)('court balance sweep', () => {
  it('prints how often each question is answered', { timeout: 600_000 }, () => {
    for (const [dives, skill] of [[2, 0.5], [3, 0.6], [4, 0.6]] as const) {
      for (const ident of [0, 40, 60]) {
        const N = 200;
        const hit = [0, 0, 0, 0];
        let four = 0, fled = 0, surv = 0, free = 0;
        for (let i = 0; i < N; i++) {
          const g = play(`s${i}`, dives, skill, ident);
          g.pillars.forEach((ok, j) => (hit[j] += ok ? 1 : 0));
          if (g.pillars.every(Boolean) && !g.fled) four++;
          if (g.fled) fled++;
          if (g.pillars.filter(Boolean).length < BALANCE.court.plea) free++;
          surv += g.survived;
        }
        const pct = (x: number) => `${Math.round((x / N) * 100)}%`;
        console.log(`dives ${dives} skill ${skill} ident ${ident}: survived ${(surv / N).toFixed(1)}/${dives} · opp ${pct(hit[0])} link ${pct(hit[1])} phys ${pct(hit[2])} weapon ${pct(hit[3])} · 4/4 ${pct(four)} · acquitted ${pct(free)} · fled ${pct(fled)}`);
      }
    }
  });
});
