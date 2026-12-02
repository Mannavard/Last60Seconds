import { describe, expect, it } from 'vitest';
import { planPurge, randomKiller, rankSpots, spotWeight, weightBreakdown } from '../src/core/killer';
import { generateCase } from '../src/core/caseGen';
import { CASES } from '../src/data/cases';
import { ARCHIVE_CASES } from '../src/data/archive';
import { createNight } from '../src/core/night';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import { clashes, FULL_POOL, LAYERS, TRAITS, traitIds, type Killer } from '../src/data/traits';

/** Every one of the 256 killers, each on two different nights (built once, shared by all tests). */
const SCENARIOS = (() => {
  const out: { killer: Killer; night: ReturnType<typeof createNight> }[] = [];
  let seed = 1;
  for (const sense of traitIds('sense'))
    for (const phobia of traitIds('phobia'))
      for (const pattern of traitIds('pattern'))
        for (const tool of traitIds('tool')) {
          const killer: Killer = { sense, phobia, pattern, tool };
          for (let n = 0; n < 2; n++) out.push({ killer, night: createNight(new Rng(seed++), killer) });
        }
  return out;
})();
const scenarios = () => SCENARIOS;

describe('weights', () => {
  it('phobia always lowers spots with the feared tag', () => {
    for (const { killer, night } of scenarios()) {
      const feared = TRAITS.phobia[killer.phobia].effect!.tags[0];
      for (const s of night.spots) {
        const parts = weightBreakdown(s, killer);
        const phobia = parts.find((p) => p.value === BALANCE.phobiaPenalty);
        expect(Boolean(phobia)).toBe(s.tags.has(feared));
      }
    }
  });

  it('weight is the sum of its breakdown and includes the random part', () => {
    for (const { killer, night } of scenarios()) {
      for (const s of night.spots) {
        const parts = weightBreakdown(s, killer);
        expect(spotWeight(s, killer)).toBe(parts.reduce((a, p) => a + p.value, 0));
        expect(parts[0].value).toBe(s.noise);
      }
    }
  });
});

describe('planPurge', () => {
  it('checks as many distinct spots as tonight and his habit say', () => {
    for (const { killer, night } of scenarios()) {
      for (const clearCount of BALANCE.clearByNight) {
        const plan = planPurge(night.spots, killer, { clearCount });
        const n = Math.min(BALANCE.spotsPerHouse - 2, clearCount + BALANCE.habitChecks[killer.pattern]);
        expect(plan.targets).toHaveLength(n);
        expect(new Set(plan.targets).size).toBe(n);
      }
    }
  });

  it('the same killer checks more spots on later nights', () => {
    for (const { killer, night } of scenarios()) {
      expect(planPurge(night.spots, killer, { clearCount: 8 }).targets.length).toBeGreaterThan(
        planPurge(night.spots, killer, { clearCount: 6 }).targets.length,
      );
    }
  });

  it('with a house he walks room by room (never comes back to a finished room)', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer, { house: night.house });
      // The returner comes back for his last spot on purpose.
      const walked = plan.targets.filter((t) => !plan.rage?.spots.includes(t)).slice(0, killer.pattern === 'returner' ? -1 : undefined);
      const parts = killer.pattern === 'brawler'
        ? [walked.filter((i) => night.spots[i].nearDoor), walked.filter((i) => !night.spots[i].nearDoor)]
        : [walked];
      for (const part of parts) {
        const rooms = part.map((i) => night.spots[i].roomId);
        const blocks = rooms.filter((r, k) => k === 0 || r !== rooms[k - 1]);
        expect(new Set(blocks).size, rooms.join(',')).toBe(blocks.length);
      }
    }
  });

  it('his habit changes WHICH spots he checks, not only the order', () => {
    let differs = 0;
    let total = 0;
    for (const { killer, night } of scenarios()) {
      const plain = new Set(rankSpots(night.spots, killer).slice(0, BALANCE.clearCount).map((r) => r.index));
      const real = planPurge(night.spots, killer).targets;
      total++;
      if (real.length !== plain.size || real.some((i) => !plain.has(i))) differs++;
    }
    expect(differs / total).toBeGreaterThan(0.3);
  });

  it('targets the heaviest spots (except what the sadist smashes in his rage)', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      const w = new Map(plan.ranking.map((r) => [r.index, r.weight]));
      const forced = (i: number) => Boolean(plan.rage && [plan.rage.at, ...plan.rage.spots].includes(i)) || (killer.pattern === 'brawler' && night.spots[i].nearDoor);
      const chosen = plan.targets.filter((t) => !forced(t));
      const skipped = plan.ranking.map((r) => r.index).filter((i) => !plan.targets.includes(i));
      if (!chosen.length) continue;
      const minChosen = Math.min(...chosen.map((i) => w.get(i)!));
      for (const i of skipped) expect(w.get(i)!).toBeLessThanOrEqual(minChosen);
    }
  });

  it('pedant walks one round of the house from the entry, not by the numbers', () => {
    let byNumbers = 0;
    let total = 0;
    for (const { killer, night } of scenarios()) {
      if (killer.pattern !== 'pedant') continue;
      const { targets } = planPurge(night.spots, killer, { house: night.house });
      // Rooms clockwise around the house: the angle from its middle never goes back.
      const mid = { x: night.house.w / 2, y: night.house.h / 2 };
      const rooms = [...new Set(targets.map((i) => night.spots[i].roomId))];
      const centre = (r: number) => {
        const in_ = night.spots.filter((s) => s.roomId === r);
        return { x: in_.reduce((a, s) => a + s.x + s.w / 2, 0) / in_.length, y: in_.reduce((a, s) => a + s.y + s.h / 2, 0) / in_.length };
      };
      const ang = rooms.map((r) => Math.atan2(centre(r).y - mid.y, centre(r).x - mid.x));
      const turns = ang.map((a) => (((a - ang[0]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
      expect(turns).toEqual([...turns].sort((a, b) => a - b));
      total++;
      if (targets.every((t, k) => k === 0 || t > targets[k - 1])) byNumbers++;
    }
    expect(total).toBeGreaterThan(0);
    expect(byNumbers).toBeLessThan(total);
  });

  it('brawler always hits everything at the door, first', () => {
    for (const { killer, night } of scenarios()) {
      if (killer.pattern !== 'brawler') continue;
      const { targets } = planPurge(night.spots, killer);
      for (const s of night.spots) if (s.nearDoor) expect(targets).toContain(s.index);
      const flags = targets.map((i) => night.spots[i].nearDoor);
      const firstFar = flags.indexOf(false);
      if (firstFar >= 0) expect(flags.slice(firstFar)).not.toContain(true);
    }
  });

  it('the sadist flies into a rage once a night: the spots close by in the same room, one after another', () => {
    let sadists = 0;
    let raged = 0;
    let feared = 0;
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer, { house: night.house });
      if (killer.pattern !== 'sadist') {
        expect(plan.rage).toBeNull();
        continue;
      }
      sadists++;
      if (!plan.rage) continue;
      raged++;
      const { at, spots } = plan.rage;
      expect(spots.length).toBeGreaterThanOrEqual(1);
      expect(spots.length).toBeLessThanOrEqual(BALANCE.rage.max - 1);
      // One right after the other, starting where it broke out.
      const k = plan.targets.indexOf(at);
      expect(plan.targets.slice(k, k + 1 + spots.length)).toEqual([at, ...spots]);
      const a = night.spots[at];
      for (const i of spots) {
        const b = night.spots[i];
        expect(b.roomId).toBe(a.roomId);
        const gap = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));
        expect(gap).toBeLessThanOrEqual(BALANCE.rage.reach);
      }
      // It breaks out at the most wanted spot that has others close by.
      const first = plan.ranking.find((r) => night.spots.some((s) => s.index !== r.index && s.roomId === night.spots[r.index].roomId
        && Math.max(0, s.x - (night.spots[r.index].x + night.spots[r.index].w), night.spots[r.index].x - (s.x + s.w),
          s.y - (night.spots[r.index].y + night.spots[r.index].h), night.spots[r.index].y - (s.y + s.h)) <= BALANCE.rage.reach));
      expect(at).toBe(first?.index);
      const fear = TRAITS.phobia[killer.phobia].effect!.tags;
      if (spots.some((i) => fear.some((t) => night.spots[i].tags.has(t)))) feared++;
    }
    // Almost every house has a few hiding places standing close together.
    expect(raged / sadists).toBeGreaterThan(0.95);
    // Sometimes his rage takes a spot he'd otherwise keep away from.
    expect(feared).toBeGreaterThan(0);
  });

  it('nextInLine is the best spot he did not reach', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      expect(plan.nextInLine).not.toBeNull();
      expect(plan.targets).not.toContain(plan.nextInLine);
    }
  });
});

describe('layers', () => {
  it('every trait has a name, description, two rumours and a clue', () => {
    for (const l of LAYERS) for (const id of traitIds(l)) {
      const t = (TRAITS[l] as Record<string, (typeof TRAITS)['sense']['ear']>)[id];
      expect(t.name && t.desc && t.clue).toBeTruthy();
      expect(t.rumors.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('no contradictions', () => {
  it('afraid of water never carries a shocker; afraid of the dark never sees in it', () => {
    expect(clashes({ phobia: 'hydro', tool: 'shock' })).toBe(true);
    expect(clashes({ phobia: 'nycto', sense: 'night' })).toBe(true);
    expect(clashes({ phobia: 'lame', tool: 'shock', sense: 'night' })).toBe(false);
  });

  it('a random killer never clashes, also around the traits a case fixes', () => {
    const rng = new Rng(31);
    for (let i = 0; i < 3000; i++) expect(clashes(randomKiller(rng, FULL_POOL))).toBe(false);
    for (let i = 0; i < 500; i++) {
      const k = randomKiller(rng, FULL_POOL, { phobia: 'hydro' });
      expect(k.tool).not.toBe('shock');
      expect(randomKiller(rng, FULL_POOL, { tool: 'shock' }).phobia).not.toBe('hydro');
      expect(randomKiller(rng, FULL_POOL, { sense: 'night' }).phobia).not.toBe('nycto');
    }
  });

  it('no suspect on the board sees in the dark and fears it', () => {
    for (let i = 0; i < 300; i++) {
      const cs = generateCase(new Rng(`clash-${i}`), { pool: FULL_POOL, suspectCount: 12 });
      for (const s of cs.suspects) expect(clashes(s.traits), JSON.stringify(s.traits)).toBe(false);
    }
  });

  it('no authored case fixes a contradiction', () => {
    for (const c of [...CASES, ...ARCHIVE_CASES]) {
      const fixed = { ...(c.fixed ?? {}), ...(c.hint ? { [c.hint.layer]: c.hint.trait } : {}) };
      expect(clashes(fixed), String(c.id)).toBe(false);
    }
  });
});
