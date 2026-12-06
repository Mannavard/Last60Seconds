import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { Rng } from '../src/core/rng';
import { createNight, runPurge } from '../src/core/night';
import { compareLines, courtCase, courtOn, courtOutcome, courtScore, credits, examine, pickScene, piecesOf, recordScene, samePiece, sendToLab, victimBlood } from '../src/core/court';
import { interrogate, searchHome, takeSample, fled } from '../src/core/day';
import { bases, judge, petition } from '../src/core/warrant';
import { isWalkable } from '../src/core/path';
import { BALANCE } from '../src/data/balance';
import { SCENE_KINDS } from '../src/data/court';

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

  it('every quiet thing he does leaves the lab something on that piece, and only there', () => {
    const r = runFor('kinds');
    const his = r.cs.bloods![r.cs.killerIndex];
    for (const kind of SCENE_KINDS) {
      let seen = false;
      for (let i = 0; i < 60 && !seen; i++) {
        const night = createNight(new Rng(`k-${kind}-${i}`), r.cs.killer, {});
        const scene = pickScene(new Rng(`ks-${i}`), night.house, { gloves: false, entry: 'key', habits: [kind, kind] });
        if (scene?.kind !== kind) continue;
        seen = true;
        for (const gloves of [false, true]) {
          const hit = examine({ ...r.cs, mo: { gloves, entry: 'key', habits: [kind] } }, 1, scene.piece, 'Комната', scene, victimBlood(new Rng('kv'), his), 0);
          expect(hit.kind, `${kind}, gloves ${gloves}`).not.toBe('none');
          expect(hit.text.length).toBeGreaterThan(20);
        }
      }
      expect(seen, kind).toBe(true);
    }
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

  it('all four questions answered fit into one day: ask him, sample him, a warrant, search his home', () => {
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
    const mine = bases(r.cs, r).filter((b) => b.about === k && b.weight !== 'own').map((b) => b.id);
    expect(petition(r, k, mine).answer.signed).toBe(true);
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
    r.cs.warrant = { signed: { [k]: ['находка'] }, used: {}, illegal: [] };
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

  it('opportunity weighs: no alibi is light, what he opened the door with is heavy', () => {
    const r = runFor('opp');
    const k = r.cs.killerIndex;
    const opp = () => courtCase(r.cs, r, k).find((p) => p.id === 'opportunity')!.weight;
    expect(opp()).toBe(0);
    r.interrogated = [k];
    expect(opp()).toBe(1);
    r.cs.seized = { gloves: [], trophies: [], tools: [k] };
    expect(opp()).toBe(1 + BALANCE.court.weights[r.cs.mo!.entry]);
  });

  it('weight sets the sentence: a pile of light things is no life; a print and her things are', () => {
    expect(courtOutcome(0)).toBe('acquitted');
    expect(courtOutcome(BALANCE.court.weigh.plea)).toBe('plea');
    expect(courtOutcome(BALANCE.court.weigh.convicted)).toBe('convicted');
    expect(courtOutcome(BALANCE.court.weigh.life)).toBe('life');
    // No keys, no weapon — but her thing at his home, his slip, his saliva: a term, not a deal.
    const r = runFor('heavy');
    const k = r.cs.killerIndex;
    r.interrogated = [k];
    r.searched = [k];
    r.cs.samples = [k];
    r.cs.lab = { scenes: [], results: [{ id: 1, night: 1, object: 'Стакан', room: 'Кухня', kind: 'saliva', blood: r.cs.bloods![k], text: '' }, { id: 2, night: 2, object: 'Шкатулка', room: 'Спальня', kind: 'trophy', item: 'гребень с перламутровой ручкой', text: '' }] };
    r.cs.seized = { gloves: [], trophies: [], tools: [], items: { [k]: ['гребень с перламутровой ручкой'] } } as never;
    r.cs.room = { [k]: { shown: [], slip: { night: 1, said: '', fact: 'гребень' } } } as never;
    r.cs.warrant = { signed: {}, used: { [k]: ['образец'] }, illegal: [] };
    const w = courtScore(r.cs, r, k);
    expect(w).toBeGreaterThanOrEqual(BALANCE.court.weigh.convicted);
    expect(credits(r.cs, r, k)[0].weight).toBeGreaterThanOrEqual(credits(r.cs, r, k).at(-1)!.weight);
  });
});

describe('the warrant', () => {
  const setUp = (seed: string) => {
    const r = runFor(seed);
    const k = r.cs.killerIndex;
    const other = (k + 1) % r.cs.suspects.length;
    r.cs.notes.push({ id: 900, title: 'Ежедневник жертвы', kind: 'hint', about: k, text: '' });
    r.cs.notes.push({ id: 901, title: 'Долговая расписка', kind: 'hint', about: other, text: '' });
    r.interrogated = [k];
    return { r, k, other, all: bases(r.cs, r) };
  };

  it('Garrett signs for papers about the person: a thing and a word', () => {
    const { r, k, all } = setUp('w-ok');
    expect(judge(r.cs, all, k, ['paper-900', `ask-${k}`], 2).signed).toBe(true);
    // A friendly judge takes one paper.
    expect(judge(r.cs, all, k, ['paper-900'], 1).signed).toBe(true);
  });

  it('a paper about someone else, or a trace about nobody: «не вижу, почему вещи там»', () => {
    const { r, k, all } = setUp('w-stray');
    expect(judge(r.cs, all, k, ['paper-900', `ask-${k}`, 'paper-901'], 2)).toMatchObject({ signed: false, text: expect.stringContaining('Не вижу') });
  });

  it('words alone, or the agent’s own board, are too little', () => {
    const { r, k, all } = setUp('w-few');
    expect(judge(r.cs, all, k, [`ask-${k}`], 2)).toMatchObject({ signed: false, text: expect.stringContaining('Мало') });
    expect(judge(r.cs, all, k, ['paper-900'], 2)).toMatchObject({ signed: false, text: 'Мало. Одной бумаги мало.' });
  });

  it('a refusal costs nothing; a signed warrant is used by one search', () => {
    const { r, k } = setUp('w-use');
    expect(petition(r, k, [`ask-${k}`]).answer.signed).toBe(false);
    expect(r.alert).toBe(0);
    expect(petition(r, k, ['paper-900', `ask-${k}`]).answer.signed).toBe(true);
    searchHome(r, k);
    expect(r.cs.warrant).toMatchObject({ signed: {}, used: { [k]: ['находка', 'допрос'] }, illegal: [] });
  });

  it('a search without a warrant finds the same, but the court takes none of it', () => {
    const { r, k } = setUp('w-illegal');
    r.alert = 0;
    searchHome(r, k);
    expect(r.cs.warrant!.illegal).toEqual([k]);
    const weapon = courtCase(r.cs, r, k).find((p) => p.id === 'weapon')!;
    expect(weapon.ok).toBe(false);
    if (r.cs.notes.at(-1)!.kind === 'proof') expect(r.cs.notes.at(-1)!.text).toContain('ИЗЪЯТО БЕЗ ОРДЕРА');
  });

  it('a search that comes too late says what is gone, and never what the agent could not know of', () => {
    let gone = 0;
    for (let i = 0; i < 40; i++) {
      const r = runFor(`gone-${i}`);
      const k = r.cs.killerIndex;
      r.cs.mo = { ...r.cs.mo!, gloves: true };
      r.cs.warrant = { signed: { [k]: ['образец'] }, used: {}, illegal: [] };
      r.alert = 99;
      const res = searchHome(r, k);
      const text = res.ok ? res.note?.text ?? '' : '';
      // No fibre from the scenes yet: the paper says nothing of gloves either way.
      expect(text).not.toMatch(/перчаток нет/);
      if (/нет\./.test(text) || /Связки чужих ключей нет|Отмычек нет|ботинок нет/.test(text)) gone++;
    }
    expect(gone).toBeGreaterThan(0);
  });
});
