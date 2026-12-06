import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { Rng } from '../src/core/rng';
import { createNight } from '../src/core/night';
import { compareLines, comparable, courtCase, envelopesOf, examine, pickScene, traceMatch, type LabResult } from '../src/core/court';
import { buyLab, defaultProgress } from '../src/core/progress';
import { BALANCE } from '../src/data/balance';
import { LAB_UPGRADES } from '../src/data/lab';
import type { CaseState } from '../src/core/caseGen';

const runFor = (seed: string) => createRun(CASES[1], seed);
const trace = (x: Partial<LabResult>): LabResult => ({ id: 'x', night: 1, object: 'Стакан', room: 'Кухня', text: '', kind: 'saliva', ...x }) as LabResult;

describe('the lab (data/lab.ts)', () => {
  it('an upgrade is bought once, with money or with a grant', () => {
    const p = defaultProgress();
    p.budget = 1000;
    expect(buyLab(p, 'rhesus')).toBe(false);
    expect(buyLab(p, 'envelope')).toBe(true);
    expect(p.budget).toBe(1000 - LAB_UPGRADES.find((u) => u.id === 'envelope')!.price);
    expect(buyLab(p, 'envelope')).toBe(false);
    expect(buyLab(p, 'rhesus', true)).toBe(false);
    p.grants = 1;
    expect(buyLab(p, 'rhesus', true)).toBe(true);
    expect(p.grants).toBe(0);
    expect(p.lab).toEqual(['envelope', 'rhesus']);
  });

  it('the third envelope comes only with the upgrade', () => {
    const cs = runFor('env').cs;
    expect(envelopesOf(cs)).toBe(BALANCE.court.envelopes);
    expect(envelopesOf({ ...cs, kit: ['envelope'] })).toBe(BALANCE.court.envelopes + 1);
  });

  it('with the rhesus, an innocent of his blood group no longer matches his saliva', () => {
    const cs = runFor('rh').cs;
    const k = cs.killerIndex;
    const other = (k + 1) % cs.suspects.length;
    const bloods = cs.bloods!.map(() => 'II' as const);
    const rh = cs.bloods!.map((_, i) => (i === k ? '−' : '+') as '+' | '−');
    const base: CaseState = { ...cs, bloods, rh };
    expect(traceMatch(base, other, trace({ blood: 'II' }))).toBe(true);
    expect(traceMatch(base, other, trace({ blood: 'II', rh: '−' }))).toBe(false);
    expect(traceMatch(base, k, trace({ blood: 'II', rh: '−' }))).toBe(true);

    // The lab types the rhesus only when it can.
    const night = createNight(new Rng('rh-n'), cs.killer, {});
    const scene = pickScene(new Rng('rh-s'), night.house, { ...cs.mo!, gloves: false, habits: ['drink', 'smoke'] })!;
    const at = { ...base, mo: { ...cs.mo!, gloves: false } };
    expect(examine(at, 1, scene.piece, 'Кухня', scene, 'I', 0).rh).toBeUndefined();
    const typed = examine({ ...at, kit: ['rhesus'] }, 1, scene.piece, 'Кухня', scene, 'I', 0);
    expect(typed.rh).toBe('−');
    expect(typed.text).toContain('резус отрицательный');
  });

  it('with the fibre microscope, his wool is proven by his sample, without a search', () => {
    const r = runFor('wool');
    const k = r.cs.killerIndex;
    const other = (k + 1) % r.cs.suspects.length;
    const night = createNight(new Rng('w-n'), r.cs.killer, {});
    const scene = pickScene(new Rng('w-s'), night.house, { ...r.cs.mo!, gloves: true, habits: ['switch', 'book'] })!;
    const cs = { ...r.cs, mo: { ...r.cs.mo!, gloves: true } };
    const plain = examine(cs, 1, scene.piece, 'Комната', scene, 'I', 0);
    expect(plain.kind).toBe('fiber');
    expect(plain.wool).toBeUndefined();
    const kept = examine({ ...cs, kit: ['wool'] }, 1, scene.piece, 'Комната', scene, 'I', 0);
    expect(kept.wool).toBe(true);

    const withLab = (x: LabResult): CaseState => ({ ...cs, kit: ['wool'], lab: { results: [x], scenes: [] } as CaseState['lab'], samples: [k, other] });
    expect(comparable(withLab(plain))).toHaveLength(0);
    expect(comparable(withLab(kept))).toHaveLength(1);
    expect(compareLines(withLab(kept), k)[0].match).toBe(true);
    expect(compareLines(withLab(kept), other)[0].match).toBe(false);
    const run = { interrogated: [], searched: [] };
    const physical = (c: CaseState, i: number) => courtCase(c, run, i).find((p) => p.id === 'physical')!;
    expect(physical(withLab(kept), k).ok).toBe(true);
    expect(physical(withLab(kept), other).ok).toBe(false);
    expect(physical(withLab(plain), k).ok).toBe(false);
  });
});
