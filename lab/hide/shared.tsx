/**
 * Hide-screen redesign lab (dev only, not part of the build): one real night, frozen in one moment,
 * drawn by several layouts. The map is the game's own HouseMap; layouts only add to it and around it.
 * ?s=recon — the quiet part (lamp lit, one spot searched); ?s=door — he's at the door, three signs heard.
 */
import { ICONS, shade, shine } from '../../src/ui/icons';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '../../src/styles/theme.css';
import '../../src/styles/components.css';
import '../../src/styles/scenes.css';
import '../../src/styles/encyclopedia.css';
import '../../src/styles/night.css';
import '../../src/styles/dossier.css';
import { signal } from '@preact/signals';
import { createPortal } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { TAG_NAMES, type TagId } from '../../src/data/tags';
import { TRAITS, type LayerId, type TraitDef } from '../../src/data/traits';
import { ROOM_NAMES } from '../../src/data/rooms';
import type { Rumor, NightState } from '../../src/core/night';
import type { NightSpot } from '../../src/core/types';
import { beginNight, chosen, diving, night, pauseNight, phase, phaseTotal, startHide, timeLeft, useUv, uvCharges, uvRoom, notice, choose, bubble, hovered } from '../../src/state/night';
import { recordRumor, run, startRun, nextNight } from '../../src/state/run';
import { endHide, purge } from '../../src/state/night';
import { playPurge, speed } from '../../src/state/purgePlayer';
import { search } from '../../src/core/night';
import { progress } from '../../src/state/progress';
import type { Difficulty } from '../../src/data/difficulty';
import { HouseMap } from '../../src/ui/components/HouseMap';

// ---------- One frozen night ----------
let seed = 11;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
Date.now = () => 1_760_000_000_000;
localStorage.clear();

const q = new URLSearchParams(location.search);
/** recon / door / hunt (he's inside) / morning (the night is over: lived or not depends on `at`). */
export const STATE = (q.get('s') ?? 'door') as 'recon' | 'door' | 'hunt' | 'morning';
export const DIFF = (q.get('d') ?? 'normal') as Difficulty;
/** The g-variants run tonight's real signs and the real hunt; the f-finalists keep three made-up signs. */
const REAL = (q.get('v') ?? '').startsWith('g');
/** The h-variants: three true signs in a row (light, water, wood), to see how a stack of sounds reads. */
const VV = q.get('v') ?? '';
const THREE = VV.startsWith('h') || VV.startsWith('i');
/** Key caps are an option (settings), not part of the screen: ?keys=1 shows them. */
export const KEYS = q.get('keys') === '1';
progress.value = { ...progress.value, difficulty: DIFF };

const rumorOf = (layer: LayerId, id: string, sure: boolean, i = 0): Rumor => {
  const def = (TRAITS[layer] as Record<string, TraitDef>)[id];
  return { layer, traitId: id, text: def.rumors[i], hint: def.doorHint, truthful: true, sure };
};

startRun(3);
nextNight();
beginNight();
diving.value = false;
const n0 = night.value!;
// A spot in the lamp's room to stand at, and one already searched elsewhere.
uvCharges.value = 2;
useUv();
notice.value = null;
const lit = uvRoom.value!;
const inLit = n0.spots.filter((s) => s.roomId === lit && s.index !== n0.evidenceIndex);
const standAt = inLit[0]?.index ?? 0;
const emptyOne = n0.spots.find((s) => s.roomId !== lit && s.index !== n0.evidenceIndex && s.index !== n0.noteIndex)!.index;
n0.searched.push(emptyOne);
if (STATE === 'recon') {
  choose(standAt);
  timeLeft.value = 16;
  pauseNight();
} else if (REAL && STATE !== 'door') {
  // Hide where ?at= says (by default where you stand), with tonight's paper in your pocket, and let him in.
  search(n0, n0.evidenceIndex);
  startHide();
  uvRoom.value = null;
  choose(Number(q.get('at') ?? standAt));
  speed.value = 3;
  endHide();
  void playPurge().then(() => ((window as unknown as { __done: boolean }).__done = true));
} else {
  // Three signs: two can be misheard, one is sure. Hearing + phobia + weapon: a real conflict on some spots.
  if (THREE) n0.rumors = [rumorOf('sense', 'sharp', false, 0), rumorOf('phobia', 'hydro', false, 1), rumorOf('tool', 'axe', VV.startsWith('i'), 1)];
  else if (!REAL) n0.rumors = [rumorOf('sense', 'ear', false, 1), rumorOf('phobia', 'claustro', true, 1), rumorOf('tool', 'axe', false, 0)];
  startHide();
  uvRoom.value = null;
  for (const r of n0.rumors) recordRumor(r);
  bubble.value = n0.rumors[n0.rumors.length - 1];
  choose(standAt);
  timeLeft.value = 9;
  pauseNight();
}
(window as unknown as { __lab: unknown }).__lab = { purge, night, run, standAt };
export const N = (): NightState => night.value!;
export { chosen, hovered, phase, phaseTotal, timeLeft, uvCharges, uvRoom, choose, run };

// ---------- Signs → tags ----------
export type Pull = 'danger' | 'safe';
export interface Sign { i: number; text: string; hint: string; sure: boolean; layer: LayerId; name: string; tags: TagId[]; pull: Pull | null }

export function heardSigns(): Sign[] {
  const r = run.value!;
  return r.rumors
    .filter((x) => x.night === r.cs.night)
    .map((x, i) => {
      const def = (TRAITS[x.layer] as Record<string, TraitDef>)[x.traitId];
      const e = def.effect;
      return { i, text: x.text, hint: x.hint, sure: x.sure, layer: x.layer, name: def.name, tags: e ? [...e.tags] : [], pull: e ? (e.kind === 'phobia' ? 'safe' : 'danger') : null };
    });
}

/** The player's belief per sign (F2): null = undecided (counts), false = "не верю" (ignored). */
export const belief = signal<Record<number, boolean>>({});
const believed = (s: Sign) => belief.value[s.i] !== false;

export function pullOf(tag: TagId, signs: Sign[]): { danger: Sign[]; safe: Sign[] } {
  const on = signs.filter((s) => believed(s) && s.tags.includes(tag));
  return { danger: on.filter((s) => s.pull === 'danger'), safe: on.filter((s) => s.pull === 'safe') };
}

/** What the believed signs say about one spot: tags that pull him in, tags that keep him away. */
export function verdict(s: NightSpot, signs: Sign[]) {
  const bad: TagId[] = [];
  const good: TagId[] = [];
  for (const t of s.tags) {
    const p = pullOf(t, signs);
    if (p.danger.length) bad.push(t);
    if (p.safe.length) good.push(t);
  }
  const kind = bad.length && good.length ? 'mixed' : bad.length ? 'bad' : good.length ? 'good' : 'none';
  return { bad, good, kind };
}

export const roomName = (s: NightSpot) => ROOM_NAMES[N().house.rooms[s.roomId].type];
export const tagsOf = (s: NightSpot) => [...s.tags] as TagId[];
export const isEmpty = (s: NightSpot) => N().searched.includes(s.index) && s.index !== N().evidenceIndex && s.index !== N().noteIndex;

// ---------- Tag glyphs: one 7×7 pixel picture per tag, the same everywhere ----------

export const TAG_COLOR: Record<TagId, string> = {
  wood: '#d29a5e', metal: '#aab6c8', cloth: '#e095bd', dark: '#a08ae0', light: '#f2e07c',
  water: '#74baf0', noise: '#f2954c', tight: '#9fd78c', high: '#86ecf6', open: '#d8d4e6',
};

/** A 13×13 pixel icon from icons.ts: '#' colour, '+' shine, '=' shade. */
export function Pix({ k, size = 13, color }: { k: string; size?: number; color: string }) {
  const fill: Record<string, string> = { '#': color, '+': shine(color), '=': shade(color) };
  const rows = ICONS[k];
  return (
    <svg class="gl" width={size} height={size} viewBox={`0 0 ${rows.length} ${rows.length}`} shape-rendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (fill[c] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" style={{ fill: fill[c] }} /> : null)))}
    </svg>
  );
}
export function Glyph({ tag, size = 13, color }: { tag: TagId; size?: number; color?: string }) {
  return <Pix k={tag} size={size} color={color ?? TAG_COLOR[tag]} />;
}

/** A tag as glyph + word; `pull` paints it as the signs see it. */
export function Tag({ tag, pull, word = true, size = 13 }: { tag: TagId; pull?: Pull | 'mixed' | null; word?: boolean; size?: number }) {
  return (
    <span class={`tg${pull ? ` tg--${pull}` : ''}`} style={{ '--tag': TAG_COLOR[tag] }} title={TAG_NAMES[tag]}>
      <Glyph tag={tag} size={size} />
      {word && <span>{TAG_NAMES[tag]}</span>}
    </span>
  );
}

// ---------- The game's map, with a layer of our own on top (portalled into its overlay) ----------
export function Map({ children, cls = '' }: { children?: ComponentChildren; cls?: string }) {
  const [ov, setOv] = useState<Element | null>(null);
  useEffect(() => setOv(document.querySelector('.map__ov')), []);
  return (
    <div class={`lx-map ${cls}`}>
      <HouseMap />
      {ov && children && createPortal(<>{children}</>, ov)}
    </div>
  );
}

export const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** Place something over a spot on the map. */
export function AtSpot({ s, children, cls = '', dy = 0, below = false }: { s: NightSpot; children: ComponentChildren; cls?: string; dy?: number; below?: boolean }) {
  const h = N().house;
  return (
    <div class={`atspot ${cls}`} style={{ left: pct(s.x + s.w / 2, h.w), top: pct(below ? s.y + s.h + dy : s.y + dy, h.h) }}>
      {children}
    </div>
  );
}

export const secs = () => Math.ceil(timeLeft.value);
export const hot = () => phase.value !== 'recon';
export const PHASE = () => (phase.value === 'recon' ? 'ПОДГОТОВКА' : 'ТРЕВОГА');
