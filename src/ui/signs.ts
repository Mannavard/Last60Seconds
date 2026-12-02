/**
 * What tonight's sounds say about the hiding spots — read off the sounds the player heard, the same for map and list.
 * How much of it the screen says depends on the difficulty:
 *  - easy (and the lesson): every sound is read out in words ("дерево — опасно") and the spots are painted;
 *  - normal: a sound shows its tags and a shape, the spots are painted, no words;
 *  - hard: only the sound itself — what it means is the player's to work out.
 */
import type { TagId } from '../data/tags';
import { TRAITS, type LayerId, type TraitDef } from '../data/traits';
import type { NightSpot } from '../core/types';
import { difficultyOf } from '../core/progress';
import { progress } from '../state/progress';
import { run } from '../state/run';
import { gadgetsTonight } from '../state/night';
import type { Verdict } from './icons';

export interface Sign {
  i: number;
  text: string;
  sure: boolean;
  layer: LayerId;
  tags: TagId[];
  /** Danger: the trait draws him to these tags; safe: it keeps him away. Null: a habit, nothing about tags. */
  pull: 'bad' | 'good' | null;
  /** How a sure sign is known: "точно видел — глазок". */
  sureWord: string;
}

export type Help = 'words' | 'icons' | 'none';
export function helpLevel(): Help {
  const d = difficultyOf(progress.value, run.value?.tutorial).id;
  return d === 'easy' ? 'words' : d === 'normal' ? 'icons' : 'none';
}

export function signsTonight(): Sign[] {
  const r = run.value;
  if (!r) return [];
  const g = gadgetsTonight.value;
  return r.rumors
    .filter((x) => x.night === r.cs.night)
    .map((x, i) => {
      const e = ((TRAITS[x.layer] as Record<string, TraitDef>)[x.traitId])?.effect;
      const saw = x.layer === 'tool' && g.includes('peephole') ? 'точно видел — глазок' : x.layer === 'phobia' && g.includes('camera') ? 'точно видел — камера' : 'точно слышал';
      return {
        i, text: x.text, sure: x.sure, layer: x.layer,
        tags: e ? [...e.tags] : [],
        pull: e ? (e.kind === 'phobia' ? 'good' : 'bad') : null,
        sureWord: x.sure ? saw : 'не уверен',
      };
    });
}

export interface SpotVerdict { bad: TagId[]; good: TagId[]; kind: Verdict | null }

/** The spot as the sounds paint it (nothing on hard: there the player reads the sounds himself). */
export function verdictOf(s: NightSpot, signs = signsTonight()): SpotVerdict {
  if (helpLevel() === 'none') return { bad: [], good: [], kind: null };
  const tags = [...s.tags];
  const bad = tags.filter((t) => signs.some((x) => x.pull === 'bad' && x.tags.includes(t)));
  const good = tags.filter((t) => signs.some((x) => x.pull === 'good' && x.tags.includes(t)));
  return { bad, good, kind: bad.length && good.length ? 'mixed' : bad.length ? 'bad' : good.length ? 'good' : null };
}
