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
import { caseVerdict, courtCase, type Pillar, pickScene, piecesOf, recordScene, samePiece, sendToLab, victimBlood, envelopesOf } from '../src/core/court';
import { SCENE_PIECES, type ScenePiece } from '../src/data/court';
import { interrogate, searchHome, takeSample } from '../src/core/day';
import { petition } from '../src/core/warrant';
import { present, showable } from '../src/core/interrogation';
import { takeEvidence } from '../src/core/caseGen';
import { planPurge } from '../src/core/killer';
import { BALANCE } from '../src/data/balance';

const ROOM = !(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.NOROOM;
const LAB = Boolean((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.LAB);
const SIM = Boolean((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SIM);

function play(seed: string, dives: number, skill: number, identCost: number) {
  const r = createRun(CASES[1], seed);
  const cs = r.cs;
  // Every lab upgrade bought (data/lab.ts).
  if (LAB) cs.kit = ['envelope', 'rhesus', 'wool'];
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
    let picks: ScenePiece[];
    if (res.outcome.survived && did) {
      survived++;
      picks = [did.piece, rng.pick(all.filter((p) => !samePiece(p, did.piece)))];
    } else picks = rng.shuffle(guessable.length >= 2 ? guessable : all).slice(0, 2);
    if (envelopesOf(cs) > picks.length) {
      const more = new Rng(`${seed}-more${n}`).shuffle(all.filter((p) => !picks.some((q: ScenePiece) => samePiece(p, q))));
      if (more.length) picks = [...picks, more[0]];
    }
    sendToLab(cs, n, night.house, did, victim, picks, new Rng(`${seed}-lab`).fork(`lab-${n}`));
  }
  // The day: identification first, then the court's actions on him. Two ways to the arrest: quiet
  // (ask, sample) and full (and a search of his home at the end, at whatever alertness is left).
  r.alert = identCost;
  const k = cs.killerIndex;
  const full = structuredClone(r);
  interrogate(r, k);
  takeSample(r, k);
  const quiet = courtCase(cs, r, k);
  const quietV = caseVerdict(cs, r, k);
  // The full way: ask and sample first — they're what a warrant is signed for — then the search.
  interrogate(full, k);
  takeSample(full, k);
  // The interrogation room: the papers on the table, the one about him first (core/interrogation.ts).
  if (ROOM) for (const b of showable(full.cs, full, k).sort((x, y) => Number(y.about === k) - Number(x.about === k)).slice(0, 2)) present(full, k, b.id);
  const slip = Boolean(full.cs.room?.[k]?.slip);
  const signed = petition(full, k).answer.signed;
  searchHome(full, k);
  const fled = full.alert > BALANCE.alert.flee;
  return { survived, quiet, full: courtCase(full.cs, full, k), quietV, fullV: caseVerdict(full.cs, full, k), fled, signed, slip, entry: cs.mo!.entry };
}

describe.skipIf(!SIM)('court balance sweep', () => {
  it('prints how often each question is answered', { timeout: 600_000 }, () => {
    const pct = (x: number, n: number) => `${Math.round((x / n) * 100)}%`;
    for (const [dives, skill] of [[2, 0.5], [3, 0.6], [4, 0.6]] as const) {
      for (const ident of [0, 20, 40]) {
        const N = 200;
        const hit = { quiet: [0, 0, 0, 0], full: [0, 0, 0, 0] };
        const tiers = { quiet: [0, 0, 0, 0, 0], full: [0, 0, 0, 0, 0] };
        // The weighed court: outcomes, and the pay against the old cut (× of the old full pay).
        const OUT = ['life', 'convicted', 'plea', 'acquitted'] as const;
        const weighed = { quiet: [0, 0, 0, 0], full: [0, 0, 0, 0] };
        const pay = { quiet: [0, 0], full: [0, 0] };
        const OLD = [0.15, 0.35, 0.5, 0.8, 1];
        const P = BALANCE.court.pay;
        let fled = 0, surv = 0, signed = 0, slips = 0;
        for (let i = 0; i < N; i++) {
          const g = play(`s${i}`, dives, skill, ident);
          for (const way of ['quiet', 'full'] as const) {
            const ps: Pillar[] = g[way];
            // The old rule: a question holds only with every need of it.
            const old = ps.map((p) => p.needs.every((n) => n.ok));
            old.forEach((ok, j) => (hit[way][j] += ok ? 1 : 0));
            tiers[way][old.filter(Boolean).length]++;
            const w = ps.reduce((a, p) => a + p.weight, 0);
            weighed[way][OUT.indexOf(g[`${way}V`].outcome)]++;
            pay[way][0] += OLD[old.filter(Boolean).length];
            pay[way][1] += (P.base / 1000) * (1 + P.perWeight * w);
          }
          if (g.fled) fled++;
          if (g.signed) signed++;
          if (g.slip) slips++;
          surv += g.survived;
        }
        for (const way of ['quiet', 'full'] as const) {
          const t = tiers[way];
          console.log(`dives ${dives} ident ${ident} ${way.padEnd(5)}: surv ${(surv / N).toFixed(1)} · opp ${pct(hit[way][0], N)} link ${pct(hit[way][1], N)} phys ${pct(hit[way][2], N)} weap ${pct(hit[way][3], N)} · life ${pct(t[4], N)} 15y ${pct(t[3], N)} deal ${pct(t[1] + t[2], N)} free ${pct(t[0], N)}${way === 'full' ? ` · signed ${pct(signed, N)} · slip ${pct(slips, N)} · fled ${pct(fled, N)}` : ''}`);
          const nw = weighed[way];
          console.log(`   weighed ${way.padEnd(5)}: life ${pct(nw[0], N)} 20y ${pct(nw[1], N)} deal ${pct(nw[2], N)} free ${pct(nw[3], N)} · pay old ×${(pay[way][0] / N).toFixed(2)} new ×${(pay[way][1] / N).toFixed(2)}`);
        }
      }
    }
  });
});
