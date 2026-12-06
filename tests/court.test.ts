import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { Rng } from '../src/core/rng';
import { createNight, runPurge } from '../src/core/night';
import { compareLines, courtCase, courtOn, courtScore, examine, pickScene, piecesOf, recordScene, samePiece, sendToLab, victimBlood } from '../src/core/court';
import { interrogate, searchHome, takeSample, fled } from '../src/core/day';
import { isWalkable } from '../src/core/path';
import { BALANCE } from '../src/data/balance';

const runFor = (seed: string) => createRun(CASES[1], seed);

describe('the court (знать ≠ доказать)', () => {
  it('every case knows how he works and everyone’s blood group; the lesson and old saves have no court', () => {
    const r = runFor('mo');
    expect(r.cs.mo?.habits).toHaveLength(2);
    expect(r.cs.bloods).toHaveLength(r.cs.suspects.length);
    expect(courtOn(r)).toBe(true);
    expect(courtOn({ ...r, tutorial: true })).toBe(false);
    expect(courtOn({ ...r, cs: { ...r.cs, mo: undefined } })).toBe(false);
  });

  it('before leaving he goes to a piece of furniture he can reach, after every blow, and the outcome stays the same', () => {
    for (let i = 0; i < 40; i++) {
      const r = runFor(`scene-${i}`);
      const rng = new Rng(`n-${i}`);
      const night = createNight(rng.fork('n'), r.cs.killer, { night: 2 });
      night.playerSpot = 0;
      const scene = pickScene(rng.fork('scene'), night.house, r.cs.mo!);
      if (!scene) continue;
      expect(scene.adj.length).toBeGreaterThan(0);
      for (const p of scene.adj) expect(isWalkable(night.house, p.x, p.y)).toBe(true);
      const plain = runPurge(new Rng(`p-${i}`), night, r.cs.killer);
      const withScene = runPurge(new Rng(`p-${i}`), { ...night, scene }, r.cs.killer);
      expect(withScene.outcome).toEqual(plain.outcome);
      const kinds = withScene.script.map((s) => s.kind);
      if (r.cs.killer.pattern === 'arson') {
        expect(kinds).not.toContain('scene');
        continue;
      }
      const at = kinds.indexOf('scene');
      expect(at).toBeGreaterThan(kinds.lastIndexOf('strike'));
      expect(kinds[kinds.length - 1]).toBe('leave');
    }
  });

  it('the lab finds his trace only on what he touched; the rest belongs to the victim', () => {
    const r = runFor('lab');
    const night = createNight(new Rng('lab-n'), r.cs.killer, {});
    const scene = pickScene(new Rng('lab-s'), night.house, { ...r.cs.mo!, gloves: false, habits: ['switch', 'drink'] })!;
    const his = r.cs.bloods![r.cs.killerIndex];
    const victim = victimBlood(new Rng('v'), his);
    expect(victim).not.toBe(his);
    const cs = { ...r.cs, mo: { ...r.cs.mo!, gloves: false } };
    const hit = examine(cs, 1, scene.piece, 'Кухня', scene, victim, 0);
    expect(['print', 'saliva']).toContain(hit.kind);
    const other = piecesOf(night.house).find((p) => !samePiece(p, scene.piece))!;
    expect(examine(cs, 1, other, 'Кухня', scene, victim, 1).kind).toBe('none');
    const gloved = examine({ ...cs, mo: { ...cs.mo, gloves: true } }, 1, scene.piece, 'Кухня', scene, victim, 2);
    if (scene.kind === 'switch') expect(gloved.kind).toBe('fiber');
  });

  it('a print names one person; a blood group narrows it down (an innocent can share it)', () => {
    const r = runFor('sample');
    const k = r.cs.killerIndex;
    r.cs.lab = { scenes: [], results: [{ id: 0, night: 1, object: 'Мойка', room: 'Кухня', kind: 'saliva', blood: r.cs.bloods![k], text: '' }] };
    const same = r.cs.suspects.findIndex((_, i) => i !== k && r.cs.bloods![i] === r.cs.bloods![k]);
    expect(compareLines(r.cs, k)[0].match).toBe(true);
    if (same >= 0) expect(compareLines(r.cs, same)[0].match).toBe(true);
    r.cs.lab.results.push({ id: 1, night: 2, object: 'Торшер', room: 'Гостиная', kind: 'print', text: '' });
    expect(compareLines(r.cs, k)[1].match).toBe(true);
    if (same >= 0) expect(compareLines(r.cs, same)[1].match).toBe(false);
  });

  it('all four questions answered fit into one day: ask him, sample him, search his home', () => {
    const r = runFor('day');
    const k = r.cs.killerIndex;
    r.cs.mo = { gloves: false, entry: 'force', habits: ['switch', 'trophy'] };
    r.cs.found = r.cs.deck.map((e) => e.id);
    const night = createNight(new Rng('d-n'), r.cs.killer, {});
    const scene = pickScene(new Rng('d-s'), night.house, r.cs.mo)!;
    const victim = victimBlood(new Rng('d-v'), r.cs.bloods![k]);
    recordScene(r.cs, 1, night.house, scene, victim);
    sendToLab(r.cs, 1, night.house, scene, victim, [scene.piece]);
    expect(courtScore(r.cs, r, k)).toBe(1);
    expect(interrogate(r, k).ok).toBe(true);
    expect(takeSample(r, k).ok).toBe(true);
    expect(searchHome(r, k).ok).toBe(true);
    expect(fled(r)).toBe(false);
    const pillars = courtCase(r.cs, r, k);
    expect(pillars.find((p) => p.id === 'opportunity')!.ok).toBe(true);
    expect(pillars.find((p) => p.id === 'link')!.ok).toBe(true);
    if (scene.kind === 'switch' || scene.kind === 'drink' || scene.kind === 'smoke') expect(pillars.find((p) => p.id === 'physical')!.ok).toBe(true);
    expect(r.alert).toBe(BALANCE.noise.ask + BALANCE.noise.sample + BALANCE.noise.search);
  });

  it('a search of his home takes his gloves and the things from the houses', () => {
    const r = runFor('seize');
    const k = r.cs.killerIndex;
    r.cs.mo = { gloves: true, entry: 'pick', habits: ['trophy', 'switch'] };
    r.cs.lab = { scenes: [{ night: 1, kind: 'trophy', object: 'Комод', room: 'Спальня', item: 'карманные часы на цепочке', victim: 'I' }], results: [{ id: 0, night: 1, object: 'Торшер', room: 'Гостиная', kind: 'fiber', text: '' }] };
    searchHome(r, k);
    expect(r.cs.seized).toMatchObject({ gloves: [k], trophies: [k], tools: [k], items: { [k]: ['карманные часы на цепочке'] } });
    expect(r.cs.notes.at(-1)!.text).toContain('карманные часы');
    const of = (id: string) => courtCase(r.cs, r, k).find((p) => p.id === id)!.ok;
    expect(of('physical')).toBe(true);
    // Nobody reported the watch missing: whose it is, the court can't say.
    expect(of('link')).toBe(false);
    // The lab's paper from that dresser names it: now it's the victim's.
    r.cs.lab.results.push({ id: 1, night: 1, object: 'Комод', room: 'Спальня', kind: 'trophy', item: 'карманные часы на цепочке', text: '' });
    expect(of('link')).toBe(true);
  });

  it('opportunity takes both: no alibi, and a way into the house (his tools, or a neighbour who saw him)', () => {
    const r = runFor('opp');
    const k = r.cs.killerIndex;
    const opp = () => courtCase(r.cs, r, k).find((p) => p.id === 'opportunity')!.ok;
    r.interrogated = [k];
    expect(opp()).toBe(false);
    r.cs.lab!.witnesses = [{ night: 1, height: r.cs.suspects[k].height! }];
    expect(opp()).toBe(true);
    r.cs.lab!.witnesses = [];
    r.cs.seized = { gloves: [], trophies: [], tools: [k] };
    expect(opp()).toBe(true);
  });

  it('a door broken in leaves a neighbour who saw his height', () => {
    const r = runFor('force');
    r.cs.mo = { gloves: false, entry: 'force', habits: ['drink', 'smoke'] };
    sendToLab(r.cs, 1, createNight(new Rng('h').fork('n'), r.cs.killer, { night: 1 }).house, null, 'I', []);
    expect(r.cs.lab!.witnesses).toEqual([{ night: 1, height: r.cs.suspects[r.cs.killerIndex].height }]);
  });
});
