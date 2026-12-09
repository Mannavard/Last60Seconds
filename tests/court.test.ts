import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES, TRAINING_CASE } from '../src/data/cases';
import { Rng } from '../src/core/rng';
import { createNight, runPurge } from '../src/core/night';
import { caseVerdict, compareLines, courtCase, courtOn, courtScore, hearingOn, episodes, sentence, wholeLife, credits, examine, pickScene, piecesOf, recordScene, samePiece, sendToLab, victimBlood } from '../src/core/court';
import { interrogate, searchHome, takeSample, fled } from '../src/core/day';
import { bases, grounds, judge, petition, type Basis } from '../src/core/warrant';
import { isWalkable } from '../src/core/path';
import { BALANCE } from '../src/data/balance';
import { SCENE_KINDS } from '../src/data/court';

const runFor = (seed: string) => createRun(CASES[1], seed);

describe('the court (знать ≠ доказать)', () => {
  it('every case knows how he works and everyone’s blood group; old saves have no court, the lesson no hearing', () => {
    const r = runFor('mo');
    expect(r.cs.mo?.habits).toHaveLength(2);
    expect(r.cs.bloods).toHaveLength(r.cs.suspects.length);
    expect(courtOn(r)).toBe(true);
    expect(hearingOn(r)).toBe(true);
    expect(courtOn({ ...r, cs: { ...r.cs, mo: undefined } })).toBe(false);
    // The lesson builds the case for the court, but stops before the courtroom.
    const lesson = createRun(TRAINING_CASE, 'training');
    expect(courtOn(lesson)).toBe(true);
    expect(hearingOn(lesson)).toBe(false);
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
    expect(petition(r, k).answer.signed).toBe(true);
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

  it('every murder is an episode: one proven — 25 to life, two — life, three — no parole', () => {
    // No keys, no weapon — but her thing from house 2 at his home and his slip about house 1.
    const r = runFor('heavy');
    const k = r.cs.killerIndex;
    r.cs.night = 3;
    r.interrogated = [k];
    r.searched = [k];
    r.cs.samples = [k];
    r.cs.lab = { scenes: [], results: [{ id: 1, night: 1, object: 'Стакан', room: 'Кухня', kind: 'saliva', blood: r.cs.bloods![k], text: '' }, { id: 2, night: 2, object: 'Шкатулка', room: 'Спальня', kind: 'trophy', item: 'гребень с перламутровой ручкой', text: '' }] };
    r.cs.seized = { gloves: [], trophies: [], tools: [], items: { [k]: ['гребень с перламутровой ручкой'] } } as never;
    r.cs.room = { [k]: { shown: [], slip: { night: 1, said: '', fact: 'гребень' } } } as never;
    r.cs.warrant = { signed: {}, used: { [k]: ['образец'] }, illegal: [] };
    expect(episodes(r.cs, r, k).map((e) => e.proof)).toEqual(['act', 'act', null]);
    expect(caseVerdict(r.cs, r, k)).toEqual({ outcome: 'life', proven: 2, total: 3 });
    expect(wholeLife(2)).toBe(false);
    expect(sentence('life', 2, 3)).toBe('пожизненное заключение — доказано 2 эпизода из 3');
    expect(sentence('life', 3, 3)).toBe('пожизненное без права на освобождение — доказано 3 эпизода из 3');
    // Only her thing: one episode.
    r.cs.room = {} as never;
    expect(caseVerdict(r.cs, r, k)).toMatchObject({ outcome: 'convicted', proven: 1 });
    expect(credits(r.cs, r, k)[0].weight).toBeGreaterThanOrEqual(credits(r.cs, r, k).at(-1)!.weight);
  });

  it('prints on a mirror and a piano and no alibi: he has been in the houses — a deal at most', () => {
    const r = runFor('only-there');
    const k = r.cs.killerIndex;
    r.cs.night = 3;
    r.interrogated = [k];
    r.cs.samples = [k];
    const print = (id: number, object: string, timed?: boolean) => ({ id, night: id, object, room: 'Гостиная', kind: 'print' as const, text: '', ...(timed ? { timed } : {}) });
    r.cs.lab = { scenes: [], results: [print(1, 'Зеркало'), print(2, 'Пианино'), print(3, 'Пианино')] };
    expect(caseVerdict(r.cs, r, k)).toEqual({ outcome: 'plea', proven: 0, total: 3 });
    expect(courtCase(r.cs, r, k).find((p) => p.id === 'physical')!.needs[0].proofs[0].text).toContain('бывал');
    // One print is on the lamp that was put out after: tied to that night — but alone it only says he was there, a lead, not a proof.
    r.cs.lab.results[0] = print(1, 'Торшер', true);
    expect(caseVerdict(r.cs, r, k)).toEqual({ outcome: 'plea', proven: 0, total: 3 });
    expect(episodes(r.cs, r, k)[0]).toMatchObject({ proof: null, lead: true });
    // With the tool that opened the door found at his home (a second question on hard proof) that episode is proven, the others are not.
    r.cs.seized = { gloves: [], trophies: [], tools: [k], items: {} } as never;
    expect(caseVerdict(r.cs, r, k)).toEqual({ outcome: 'convicted', proven: 1, total: 3 });
    r.cs.seized = undefined;
    // Nothing of his but no alibi: he walks.
    r.cs.samples = [];
    expect(caseVerdict(r.cs, r, k).outcome).toBe('acquitted');
  });

  it('the signature: his print in a house where he did the same as in a proven episode', () => {
    const r = runFor('signature');
    const k = r.cs.killerIndex;
    r.cs.night = 3;
    r.cs.samples = [k];
    const print = (id: number, object: string) => ({ id, night: id, object, room: 'Гостиная', kind: 'print' as const, text: '' });
    const scene = (night: number, kind: 'mirror' | 'piano') => ({ night, kind, object: kind, room: 'Гостиная', victim: 'I' as const });
    r.cs.lab = { scenes: [scene(1, 'mirror'), scene(2, 'piano'), scene(3, 'piano')], results: [print(1, 'Зеркало'), print(3, 'Пианино')] };
    // He let slip what he did in house 2: proven; house 3 — his print and the same piano: the signature.
    r.cs.room = { [k]: { shown: [], slip: { night: 2, said: '', fact: 'играли на пианино' } } } as never;
    expect(episodes(r.cs, r, k).map((e) => e.proof)).toEqual([null, 'act', 'sign']);
    expect(caseVerdict(r.cs, r, k)).toMatchObject({ outcome: 'life', proven: 2 });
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

  const W = BALANCE.court.warrant;
  const g = (ground: Basis['ground'], about: number | null): Basis =>
    ({ id: `${ground}-${about}`, source: ground, text: '', about, weight: ground === 'alibi' ? 'soft' : 'hard', ground });

  it('Garrett weighs the grounds: a matched sample or a slip signs alone, a paper needs something more', () => {
    const { r, k } = setUp('w-weigh');
    expect(judge(r.cs, [g('sample', k)], k, W.need).signed).toBe(true);
    expect(judge(r.cs, [g('slip', k)], k, W.need).signed).toBe(true);
    expect(judge(r.cs, [g('paper', k)], k, W.need)).toMatchObject({ signed: false, text: expect.stringContaining('с одной бумагой') });
    expect(judge(r.cs, [g('paper', k), g('alibi', k)], k, W.need).signed).toBe(true);
    expect(judge(r.cs, [g('paper', k), g('trace', null)], k, W.need).signed).toBe(true);
    // A judge you know takes one paper.
    expect(judge(r.cs, [g('paper', k)], k, W.friendly).signed).toBe(true);
  });

  it('nothing that ties the person to the case: never signed, however much else there is', () => {
    const { r, k, other } = setUp('w-floor');
    const loose = [g('alibi', k), g('trace', null), { ...g('trace', null), id: 'trace-2' }];
    for (const need of [W.need, W.friendly]) expect(judge(r.cs, loose, k, need).signed).toBe(false);
    expect(judge(r.cs, [g('alibi', k)], k, W.need).text).toContain('полгорода');
    expect(judge(r.cs, [g('trace', null)], k, W.need).text).toContain('При чём');
    // Grounds about someone else are not his.
    expect(judge(r.cs, [g('sample', other), g('alibi', k)], k, W.need).signed).toBe(false);
  });

  it('the petition carries everything on the person, nothing on others', () => {
    const { k, all } = setUp('w-list');
    expect(grounds(all, k).map((b) => b.id).sort()).toEqual([`ask-${k}`, 'paper-900']);
  });

  it('a refusal costs nothing; a signed warrant is used by one search', () => {
    const { r, k } = setUp('w-use');
    r.cs.notes = r.cs.notes.filter((n) => n.id !== 900);
    expect(petition(r, k).answer.signed).toBe(false);
    expect(r.alert).toBe(0);
    r.cs.notes.push({ id: 900, title: 'Ежедневник жертвы', kind: 'hint', about: k, text: '' });
    expect(petition(r, k).answer.signed).toBe(true);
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

describe('the weapon', () => {
  it('fits the wounds, but nothing of the victims on it: alone it proves no episode; with his print in a house — that one', () => {
    const r = runFor('hammer');
    const k = r.cs.killerIndex;
    r.cs.night = 3;
    r.interrogated = [k];
    r.searched = [k];
    r.cs.notes.push({ id: 950, title: 'Обыск', kind: 'proof', about: k, text: '' } as never);
    r.cs.warrant = { signed: {}, used: { [k]: ['находка'] }, illegal: [] };
    r.cs.lab = { scenes: [], results: [] };
    expect(courtCase(r.cs, r, k).find((p) => p.id === 'weapon')!.ok).toBe(true);
    expect(caseVerdict(r.cs, r, k)).toMatchObject({ outcome: 'plea', proven: 0 });
    r.cs.samples = [k];
    r.cs.lab.results = [{ id: 1, night: 2, object: 'Зеркало', room: 'Прихожая', kind: 'print', text: '' }];
    expect(episodes(r.cs, r, k).map((e) => e.proof)).toEqual([null, 'act', null]);
  });
});

describe('the dive is the past: marks are re-checked years later', () => {
  const setUp = (seed: string, kind: 'book' | 'mirror' | 'drink' | 'trophy') => {
    for (let i = 0; i < 200; i++) {
      const r = runFor(`${seed}-${i}`);
      r.cs.mo = { gloves: false, entry: 'force', habits: [kind] };
      const night = createNight(new Rng(`${seed}-n${i}`), r.cs.killer, {});
      const scene = pickScene(new Rng(`${seed}-s${i}`), night.house, r.cs.mo);
      if (scene) return { r, night, scene };
    }
    throw new Error('no scene');
  };
  const rate = (kind: 'book' | 'mirror' | 'drink' | 'trophy') => {
    const { r, night, scene } = setUp(kind, kind);
    let kept = 0;
    for (let i = 0; i < 400; i++) {
      const x = examine(r.cs, 1, scene.piece, '', scene, 'I', i, new Rng(`keep-${kind}-${i}`));
      if (!x.lost) kept++;
      else expect(x.kind).toBe('none');
    }
    void night;
    return kept / 400;
  };

  it('paper keeps a print for years, a mirror rarely; what the police took then is in the store; a missing thing is the family’s word', () => {
    const K = BALANCE.court.keepTrace;
    expect(rate('book')).toBeCloseTo(K.paper, 1);
    expect(rate('mirror')).toBeCloseTo(K.surface, 1);
    expect(rate('drink')).toBeCloseTo(K.stored, 1);
    expect(rate('trophy')).toBe(1);
  });

  it('without a roll (old saves, tests) the trace is still there', () => {
    const { r, scene } = setUp('plain', 'mirror');
    expect(examine(r.cs, 1, scene.piece, '', scene, 'I', 0).lost).toBeUndefined();
  });
});

describe('after the arsonist’s fire', () => {
  const dresser = { kind: 'dresser', x: 3, y: 3, w: 2, h: 1, side: 'N' as const, roomId: 0 };
  const basin = { ...dresser, kind: 'basin' };
  const touched = (kind: 'photo' | 'radio', piece = dresser) => [{ kind, act: 'touch' as const, piece, after: 'turned' as const }];
  const withMo = (gloves: boolean) => {
    const r = runFor('fire-lab');
    r.cs.mo = { gloves, entry: 'key', habits: ['switch'] };
    return r.cs;
  };

  it('a print on glass lasts under the soot; wood, paper and a glove’s wool burn', () => {
    const glass = examine(withMo(false), 1, dresser, '', null, 'I', 0, undefined, touched('photo'), true);
    expect(glass.kind).toBe('print');
    expect(glass.text).toContain('копот');
    expect(examine(withMo(false), 1, dresser, '', null, 'I', 0, undefined, touched('radio'), true).kind).toBe('none');
    expect(examine(withMo(true), 1, dresser, '', null, 'I', 0, undefined, touched('photo'), true).kind).toBe('none');
  });

  it('the same glass without the fire still keeps the print; an untouched burnt piece is ash or soot', () => {
    expect(examine(withMo(false), 1, dresser, '', null, 'I', 0, undefined, touched('photo')).kind).toBe('print');
    expect(examine(withMo(false), 1, dresser, '', null, 'I', 0, undefined, [], true).text).toContain('выгорело');
    expect(examine(withMo(false), 1, basin, '', null, 'I', 0, undefined, [], true).text).toContain('копот');
  });

  it('what lasted was taken that night: it keeps like the evidence store', () => {
    let kept = 0;
    for (let i = 0; i < 400; i++) if (!examine(withMo(false), 1, dresser, '', null, 'I', i, new Rng(`burnt-${i}`), touched('photo'), true).lost) kept++;
    expect(kept / 400).toBeCloseTo(BALANCE.court.keepTrace.stored, 1);
  });
});

describe('the lab on the seized weapon', () => {
  it('a victim’s blood in its seams proves that murder; a pedant washes it; a shocker never keeps blood', () => {
    let bloody = 0, pedantBloody = 0;
    for (let i = 0; i < 60; i++) {
      for (const pedant of [false, true]) {
        const r = runFor(`blood-${i}`);
        const k = r.cs.killerIndex;
        r.cs.killer = { ...r.cs.killer, tool: 'hammer', pattern: pedant ? 'pedant' : 'brawler' };
        r.cs.night = 3;
        r.cs.lab = { scenes: [1, 2, 3].map((night) => ({ night, kind: 'mirror' as const, object: 'Зеркало', room: '', victim: 'II' as const })), results: [] };
        r.alert = 0;
        r.cs.warrant = { signed: { [k]: ['образец'] }, used: {}, illegal: [] };
        searchHome(r, k);
        const nights = r.cs.seized?.blood?.[k] ?? [];
        if (!r.cs.notes.some((n) => n.kind === 'proof' && n.about === k)) continue;
        if (pedant) pedantBloody += nights.length; else bloody += nights.length;
        // Blood on the weapon is one question of the court; the door's tool at his home is the second.
        r.cs.seized = { ...r.cs.seized, tools: [k] } as never;
        for (const n of nights) expect(episodes(r.cs, r, k).find((e) => e.night === n)!.proof).toBe('act');
      }
    }
    expect(bloody).toBeGreaterThan(pedantBloody * 2);
    const r = runFor('shock');
    const k = r.cs.killerIndex;
    r.cs.killer = { ...r.cs.killer, tool: 'shock' };
    r.cs.lab = { scenes: [{ night: 1, kind: 'mirror', object: 'Зеркало', room: '', victim: 'II' }], results: [] };
    r.alert = 0;
    r.cs.warrant = { signed: { [k]: ['образец'] }, used: {}, illegal: [] };
    searchHome(r, k);
    expect(r.cs.seized?.blood?.[k]).toBeUndefined();
  });
});
