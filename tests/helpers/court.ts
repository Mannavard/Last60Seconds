import type { Run } from '../../src/core/run';

/**
 * A case built for the court (core/court.ts): he was asked and has no alibi, his picks were found, a paper points at him,
 * his print from a scene matched his sample, the weapon was found at his place. All four answered.
 */
export function proveInCourt<R extends Run>(r: R): R {
  const k = r.cs.killerIndex;
  r.interrogated = [...r.interrogated, k];
  r.searched = [...r.searched, k];
  const note = (kind: 'proof' | 'hint') => ({ id: 1000 + r.cs.notes.length, title: 'test', kind, about: k, text: '' });
  r.cs.notes.push(note('proof'));
  r.cs.notes.push(note('hint'));
  r.cs.lab = { scenes: [], results: [{ id: 0, night: 1, object: 'Торшер', room: 'Гостиная', kind: 'print', text: '', timed: true }, { id: 1, night: 2, object: 'Телевизор', room: 'Гостиная', kind: 'print', text: '', timed: true }] };
  r.cs.samples = [k];
  r.cs.seized = { gloves: [], trophies: [], tools: [k] };
  return r;
}
