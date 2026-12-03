import { describe, expect, it } from 'vitest';
import { consistentSuspects, cycleLook, cycleMark, fitsJournal, lookLocked, lookMark, generateCase, hintsAt, inPlay, isClose, isCleared, isDouble, isKiller, knownTrait, looksWrong, markOf, noteLeft, takeNote, pickedTrait, proofAgainst, revealClues, seePhobia, takeEvidence, toggleStruck } from '../src/core/caseGen';
import { looksSeen } from '../src/core/observe';
import { lookFor } from '../src/render/killerLook';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import { FULL_POOL, OPEN_LAYERS, profileOf, SUSPECT_LAYERS } from '../src/data/traits';

const fresh = () => Array.from({ length: 300 }, (_, i) => ({ rng: new Rng(500 + i), cs: generateCase(new Rng(500 + i)) }));
const many = fresh();

describe('generateCase', () => {
  it('makes 8 suspects with unique names, one of them the killer; nobody carries a weapon', () => {
    for (const { cs } of many) {
      expect(cs.suspects).toHaveLength(BALANCE.suspectCount);
      expect(new Set(cs.suspects.map((s) => s.name)).size).toBe(BALANCE.suspectCount);
      expect(cs.suspects[cs.killerIndex].traits).toEqual(profileOf(cs.killer));
      expect(isKiller(cs, cs.killerIndex)).toBe(true);
      for (const s of cs.suspects) expect('tool' in s.traits).toBe(false);
    }
  });

  it('the funnel: 2–3 share his file, at most one of them his fear too; the rest share one open trait at most', () => {
    for (const { cs } of many) {
      const k = profileOf(cs.killer);
      const innocents = cs.suspects.filter((s) => s.index !== cs.killerIndex);
      const close = innocents.filter((s) => isClose(s.traits, k));
      expect(close.length).toBeGreaterThanOrEqual(2);
      expect(close.length).toBeLessThanOrEqual(3);
      expect(close.filter((s) => isDouble(s.traits, k)).length).toBeLessThanOrEqual(1);
      for (const s of innocents) if (!isClose(s.traits, k)) expect(OPEN_LAYERS.filter((l) => s.traits[l] === k[l]).length).toBeLessThanOrEqual(1);
    }
  });

  it('bigger boards get more people sharing his file (12 → 3–4, 16 → 4–5)', () => {
    for (const [n, lo, hi] of [[12, 3, 4], [16, 4, 5]] as const) {
      for (let i = 0; i < 100; i++) {
        const cs = generateCase(new Rng(`big-${n}-${i}`), { suspectCount: n, pool: FULL_POOL });
        const close = cs.suspects.filter((s) => s.index !== cs.killerIndex && isClose(s.traits, profileOf(cs.killer))).length;
        expect(close).toBeGreaterThanOrEqual(lo);
        expect(close).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('fears start unknown: the file shows senses and habits only', () => {
    for (const { cs } of many.slice(0, 20)) {
      for (const s of cs.suspects) {
        expect(knownTrait(cs, s, 'phobia')).toBeNull();
        expect(knownTrait(cs, s, 'tool')).toBeNull();
        expect(knownTrait(cs, s, 'sense')).toBe(s.traits.sense);
      }
      seePhobia(cs, 0);
      expect(knownTrait(cs, cs.suspects[0], 'phobia')).toBe(cs.suspects[0].traits.phobia);
    }
  });
});

describe('clues and deduction', () => {
  it('all clues leave him and at most his double', () => {
    for (const { rng, cs } of fresh()) {
      expect(consistentSuspects(cs)).toHaveLength(BALANCE.suspectCount);
      revealClues(rng, cs, 4);
      const left = consistentSuspects(cs);
      expect(left).toContain(cs.killerIndex);
      expect(left.length).toBeLessThanOrEqual(2);
    }
  });

  it('one clue is rarely enough (keeps the board interesting)', () => {
    let solvedByOne = 0;
    const cases = fresh();
    for (const { cs } of cases) {
      revealClues(new Rng(1), cs, 1);
      if (consistentSuspects(cs).length === 1) solvedByOne++;
    }
    expect(solvedByOne / cases.length).toBeLessThan(0.05);
  });

  it('clues never repeat a layer and turn into surplus after four', () => {
    const { rng, cs } = fresh()[0];
    const clues = revealClues(rng, cs, 6);
    const layers = clues.filter((c) => c.kind === 'trait').map((c) => (c.kind === 'trait' ? c.layer : ''));
    expect(new Set(layers).size).toBe(4);
    expect(clues.filter((c) => c.kind === 'surplus')).toHaveLength(2);
  });

  it('striking is a toggle', () => {
    const { cs } = fresh()[1];
    toggleStruck(cs, 3);
    toggleStruck(cs, 5);
    toggleStruck(cs, 3);
    expect(cs.struck).toEqual([5]);
  });
});

describe('journal marks', () => {
  it('cycles nothing → ✓ → ✗ → nothing, one ✓ per layer', () => {
    const { cs } = fresh()[2];
    cycleMark(cs, 'sense', 'ear');
    expect(markOf(cs, 'sense', 'ear')).toBe('yes');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'ear')).toBeNull();
    expect(pickedTrait(cs, 'sense')).toBe('night');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'night')).toBe('no');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'night')).toBeNull();
  });

  it('facts are locked and the true killer always fits a journal made of facts', () => {
    for (const { rng, cs } of fresh().slice(0, 50)) {
      revealClues(rng, cs, 2);
      for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) {
        if (!cs.revealed[l]) continue;
        cycleMark(cs, l, cs.killer[l]);
        expect(markOf(cs, l, cs.killer[l])).toBe('yes');
      }
      expect(fitsJournal(cs, cs.suspects[cs.killerIndex])).toBe(true);
      for (const s of cs.suspects) seePhobia(cs, s.index);
      const fit = cs.suspects.filter((s) => fitsJournal(cs, s)).map((s) => s.index);
      expect(fit).toEqual(consistentSuspects(cs));
    }
  });

  it('✗ on a trait switches off everyone who has it — the weapon and unseen fears switch off nobody', () => {
    const { cs } = fresh()[3];
    cycleMark(cs, 'sense', 'ear');
    cycleMark(cs, 'sense', 'ear');
    for (const s of cs.suspects) expect(fitsJournal(cs, s)).toBe(s.traits.sense !== 'ear');
    cycleMark(cs, 'sense', 'ear');
    cycleMark(cs, 'tool', 'axe');
    cycleMark(cs, 'tool', 'axe');
    cycleMark(cs, 'phobia', 'lame');
    cycleMark(cs, 'phobia', 'lame');
    for (const s of cs.suspects) expect(fitsJournal(cs, s)).toBe(true);
    for (const s of cs.suspects) seePhobia(cs, s.index);
    for (const s of cs.suspects) expect(fitsJournal(cs, s)).toBe(s.traits.phobia !== 'lame');
  });
});

describe('the file, alibis and hints (part 35)', () => {
  const cases = () => Array.from({ length: 200 }, (_, i) => generateCase(new Rng(`ev-${i}`), { pool: FULL_POOL }));

  it('papers are alibis and hints; alibis never clear him, the deck fits into the nights', () => {
    for (const cs of cases()) {
      expect(cs.deck.length).toBeLessThanOrEqual(cs.maxNights);
      for (const e of cs.deck) {
        expect(['alibi', 'hint']).toContain(e.kind);
        expect(e.text.length).toBeGreaterThan(10);
        if (e.kind === 'alibi') expect(e.about).not.toBe(cs.killerIndex);
      }
      expect(cs.deck.filter((e) => e.kind === 'hint' && e.about === cs.killerIndex)).toHaveLength(BALANCE.evidence.trueHints);
    }
  });

  it('his double has an alibi in the house', () => {
    for (const cs of cases()) {
      const k = profileOf(cs.killer);
      const alibied = new Set(cs.deck.filter((e) => e.kind === 'alibi').map((e) => e.about));
      for (const s of cs.suspects) if (s.index !== cs.killerIndex && isDouble(s.traits, k)) expect(alibied.has(s.index)).toBe(true);
    }
  });

  it('notes about fears: one per house, about different people, never about someone the papers clear; half about others', () => {
    for (const cs of cases()) {
      const k = profileOf(cs.killer);
      const notes = cs.fearNotes!;
      const alibied = new Set(cs.deck.filter((e) => e.kind === 'alibi').map((e) => e.about));
      expect(notes.length).toBeLessThanOrEqual(cs.maxNights);
      expect(new Set(notes.map((e) => e.about)).size).toBe(notes.length);
      for (const e of notes) {
        expect(e.kind).toBe('fact');
        expect(alibied.has(e.about)).toBe(false);
      }
      const close = notes.filter((e) => isClose(cs.suspects[e.about].traits, k)).length;
      expect(close).toBeGreaterThanOrEqual(1);
      expect(close).toBeLessThanOrEqual(3);
    }
  });

  it('a found note makes that fear known, and they run out', () => {
    for (const cs of cases().slice(0, 30)) {
      const notes = cs.fearNotes!;
      for (const e of notes) {
        expect(noteLeft(cs)).toBe(true);
        expect(takeNote(cs)).toBe(e);
        expect(knownTrait(cs, cs.suspects[e.about], 'phobia')).toBe(cs.suspects[e.about].traits.phobia);
      }
      expect(noteLeft(cs)).toBe(false);
      expect(takeNote(cs)).toBeNull();
    }
  });

  it('a found alibi crosses the person out for good', () => {
    const cs = cases()[0];
    while (takeEvidence(cs));
    for (const e of cs.deck.filter((x) => x.kind === 'alibi')) {
      expect(isCleared(cs, e.about)).toBe(true);
      expect(inPlay(cs, cs.suspects[e.about])).toBe(false);
    }
    expect(isCleared(cs, cs.killerIndex)).toBe(false);
  });

  it('his three traits + all the papers + every fear seen leave him alone, and a hint points at him', () => {
    for (const cs of cases()) {
      for (const l of SUSPECT_LAYERS) cycleMark(cs, l, cs.killer[l]);
      while (takeEvidence(cs));
      for (const s of cs.suspects) seePhobia(cs, s.index);
      const left = cs.suspects.filter((s) => inPlay(cs, s));
      expect(left.map((s) => s.index)).toEqual([cs.killerIndex]);
      expect(hintsAt(cs, cs.killerIndex)).toBeGreaterThan(0);
      expect(proofAgainst(cs, cs.killerIndex)).toBe(2);
    }
  });

  it('without his fear seen, his file is no proof', () => {
    for (const cs of cases().slice(0, 30)) {
      for (const l of SUSPECT_LAYERS) cycleMark(cs, l, cs.killer[l]);
      expect(proofAgainst(cs, cs.killerIndex)).toBe(0);
      seePhobia(cs, cs.killerIndex);
      expect(proofAgainst(cs, cs.killerIndex)).toBe(1);
    }
  });

  it('the deck is spent one paper at a time', () => {
    const cs = cases()[0];
    const seen = new Set<number>();
    for (let e = takeEvidence(cs); e; e = takeEvidence(cs)) seen.add(e.id);
    expect(seen.size).toBe(cs.deck.length);
    expect(takeEvidence(cs)).toBeNull();
  });

  it('the killer never has a day alibi', () => {
    for (const cs of cases()) expect(cs.alibis[cs.killerIndex]).toBeUndefined();
  });
});

describe('what the player makes out of him: height, man or woman', () => {
  it('at least two innocents look like him (height and sex), one of them fitting his file too', () => {
    for (const n of [8, 12, 16]) {
      for (let i = 0; i < 200; i++) {
        const cs = generateCase(new Rng(`looks-${n}-${i}`), { suspectCount: n, pool: FULL_POOL });
        const him = cs.suspects[cs.killerIndex];
        const twins = cs.suspects.filter((s) => s.index !== cs.killerIndex && s.height === him.height && s.she === him.she);
        expect(twins.length).toBeGreaterThanOrEqual(2);
        expect(twins.some((s) => isClose(s.traits, profileOf(cs.killer)))).toBe(true);
      }
    }
  });

  it('once seen, a different height (and, without the cloak, sex) takes a person out of the journal', () => {
    for (const { cs } of many.slice(0, 50)) {
      const him = cs.suspects[cs.killerIndex];
      cs.seen = { height: true };
      for (const s of cs.suspects) {
        if (s.height !== him.height) expect(looksWrong(cs, s)).toBe(true);
        else if (s.she !== him.she) expect(looksWrong(cs, s)).toBe(false);
      }
      cs.seen = { height: true, sex: true };
      for (const s of cs.suspects) expect(looksWrong(cs, s)).toBe(s.height !== him.height || s.she !== him.she);
      expect(fitsJournal(cs, him)).toBe(true);
    }
  });

  it('a cloak tells only the height; without it, man or woman too', () => {
    expect(looksSeen({ height: 'tall', she: true, plain: false })).toEqual({ kind: 'looks', text: 'Прошёл совсем рядом, на свету. Силуэт в балахоне: высокий.' });
    expect(looksSeen({ height: 'tall', she: true, plain: true })).toMatchObject({ sex: true, text: 'Прошла совсем рядом, на свету. Без балахона: высокая, женщина.' });
  });

  it('the player marks height and sex himself: ✓ puts out the others, ✗ his own; a fact locks them', () => {
    for (const { cs } of many.slice(0, 50)) {
      const him = cs.suspects[cs.killerIndex];
      delete cs.seen;
      expect(cs.suspects.some((s) => looksWrong(cs, s))).toBe(false);
      cycleLook(cs, 'height', him.height!);
      for (const s of cs.suspects) expect(looksWrong(cs, s)).toBe(s.height !== him.height);
      // A wrong guess puts the killer out too: the journal is the player's opinion.
      const other = him.height === 'tall' ? 'low' : 'tall';
      cycleLook(cs, 'height', other);
      expect(looksWrong(cs, him)).toBe(true);
      cycleLook(cs, 'height', other);
      cycleLook(cs, 'height', other);
      expect(lookMark(cs, 'height', other)).toBeNull();
      cycleLook(cs, 'height', him.height!);
      cycleLook(cs, 'sex', him.she ? 'he' : 'she');
      cycleLook(cs, 'sex', him.she ? 'he' : 'she');
      expect(lookMark(cs, 'sex', him.she ? 'he' : 'she')).toBe('no');
      for (const s of cs.suspects) expect(looksWrong(cs, s)).toBe(s.height !== him.height || s.she !== him.she);
      // Seen close in light: a fact, whatever the marks said.
      cs.marks = {};
      cs.seen = { height: true };
      expect(lookLocked(cs, 'height')).toBe(true);
      expect(lookMark(cs, 'height', him.height!)).toBe('yes');
      cycleLook(cs, 'height', other);
      expect(lookMark(cs, 'height', other)).toBe('no');
      expect(lookLocked(cs, 'sex')).toBe(false);
      cs.marks = {};
      delete cs.seen;
    }
  });

  it('some killers come without a robe; then the hunt shows a man or a woman of his height', () => {
    const plain = many.filter(({ cs }) => cs.plain).length / many.length;
    expect(plain).toBeGreaterThan(BALANCE.evidence.plainChance - 0.1);
    expect(plain).toBeLessThan(BALANCE.evidence.plainChance + 0.1);
    expect(lookFor('x', { height: 'tall', she: true, plain: true })).toMatchObject({ sprite: 'plainWomanTall', rows: 23 });
    expect(lookFor('x', { height: 'low', she: false, plain: true })).toMatchObject({ sprite: 'plainManLow', rows: 15 });
    expect(lookFor('x', { height: 'mid', she: true }).sprite).toMatch(/^cloak(Pointed|Brim)$/);
  });
});
