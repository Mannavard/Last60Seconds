import { computed } from '@preact/signals';
import { courtOn, envelopesOf } from '../core/court';
import { samePiece } from '../core/court';
import type { ScenePiece } from '../data/court';
import { night, phase, purge } from './night';
import { envelopes, finished, labPaper } from './purgePlayer';
import { labSend, run } from './run';
import { handledIn } from '../core/lures';

/**
 * The morning after (core/court.ts): the house in daylight, two envelopes for the lab. Only in cases
 * with a court; the lab answers only about what was sent.
 */
export const inspecting = computed(() => {
  const r = run.value;
  return Boolean(r && courtOn(r) && phase.value === 'purge' && purge.value?.outcome.survived && finished.value && !labPaper.value);
});

/** Put a piece into an envelope, or take it out. */
export function toggleEnvelope(p: ScenePiece): void {
  const cur = envelopes.value;
  if (cur.some((x) => samePiece(x, p))) envelopes.value = cur.filter((x) => !samePiece(x, p));
  else if (run.value && cur.length < envelopesOf(run.value.cs)) envelopes.value = [...cur, p];
}

/** Leaving the dive: the marked places go to the experts (none marked — nothing goes); their paper reaches the board. */
export function sendEnvelopes(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r || labPaper.value || !envelopes.value.length) return;
  const victim = n.victim ?? r.cs.bloods?.[(r.cs.killerIndex + 1) % r.cs.suspects.length] ?? 'I';
  // A fire night has no scene: he was out of the house at once.
  const did = purge.value?.script.some((st) => st.kind === 'scene') ? n.scene ?? null : null;
  labPaper.value = labSend(n.house, did, victim, envelopes.value, handledIn(n.lures, purge.value?.script ?? []), purge.value?.fire?.times ?? null);
}
