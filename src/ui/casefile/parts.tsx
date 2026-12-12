import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { spriteCanvas, spriteUrl, type SpriteName } from '../../render/sprites';
import { personFace } from '../../render/faceGen';
import type { Height } from '../../data/suspects';
import type { Victim } from '../../data/victims';

/**
 * Pieces of the case-file screens (desktop): a 1280×720 desk over the blurred office,
 * paper, stamps, the height chart. The screens are drawn for that size and scaled whole.
 */

/** The desk page, scaled to fit the window. */
export function Stage({ id, children }: { id: string; children: ComponentChildren }) {
  useEffect(() => {
    const root = document.documentElement;
    const fit = () => root.style.setProperty('--cfz', String(Math.min(innerWidth / 1280, innerHeight / 720)));
    fit();
    addEventListener('resize', fit);
    return () => {
      removeEventListener('resize', fit);
      root.style.removeProperty('--cfz');
    };
  }, []);
  return (
    <>
      <div class="f-bg" aria-hidden="true" />
      <div class={`f-stage k-${id}`}>
        <div class="k">{children}</div>
      </div>
    </>
  );
}

/** Wood under the papers; a cup and a pen unless the screen needs the corner. */
export const Desk = ({ children, props = true }: { children: ComponentChildren; props?: boolean }) => (
  <div class="k-desk">
    {props && <><span class="k-cup" /><span class="k-pen" /></>}
    {children}
  </div>
);

export const rot = (d: number) => `--r: ${d}deg`;

export const Stamp = ({ children, cls = '', color = 'red' }: { children: ComponentChildren; cls?: string; color?: 'red' | 'blue' }) => (
  <div class={`f-stamp f-stamp--${color} ${cls}`}>{children}</div>
);

/** A victim's photo: head and shoulders at an integer pixel scale; from k=4 up the 64 px close-up. */
export const Face = ({ v, k = 4 }: { v: Victim; k?: number }) => (
  <div class="f-photo"><img class="f-sprite" src={personFace(v, k >= 4)} style={{ width: `${16 * k}px` }} alt="" /></div>
);
export const NoFace = () => <div class="f-photo f-photo--none">?</div>;

const bodyOf = (she: boolean, h: Height): SpriteName =>
  `plain${she ? 'Woman' : 'Man'}${h === 'low' ? 'Low' : h === 'tall' ? 'Tall' : ''}` as SpriteName;

/** Mugshot against a height chart: the same three heights the night reads off a silhouette. */
export function Mug({ she = false, height = 'mid', k = 5, plate, wanted, cls = '' }: { she?: boolean; height?: Height; k?: number; plate?: string; wanted?: boolean; cls?: string }) {
  const at = (h: Height) => spriteCanvas(bodyOf(she, h)).height * k;
  return (
    <div class={`f-mug${wanted ? ' f-mug--wanted' : ''} ${cls}`}>
      <span class="f-mug__mark" style={{ bottom: `${at('tall')}px` }}>высокий</span>
      <span class="f-mug__mark" style={{ bottom: `${at('mid')}px` }}>средний</span>
      <span class="f-mug__mark" style={{ bottom: `${at('low')}px` }}>низкий</span>
      <img class="f-sprite" src={spriteUrl(bodyOf(she, height), '#3a3440')} style={{ height: `${at(height)}px` }} alt="" />
      {plate && <span class="f-mug__plate">{plate}</span>}
    </div>
  );
}

/** How tall each height reads on the wall, cm; the crown of the head sits there. */
const CM: Record<Height, number> = { low: 162, mid: 176, tall: 189 };
/** The 64 px close-up: the crown's row from the top, and how many of its pixels make a centimetre. */
const CROWN = 9;
const PX_CM = 1.25;

/**
 * A police photo: the person's own face (the same seed as on the board) against a height chart,
 * a plate on the chest. The chart moves, not the person: the crown lands on his height.
 * Without a person, the empty wall and a question mark — nobody stood there.
 */
export function MugShot({ p, k = 2, plate, cls = '' }: { p?: { name: string; tint: string; she?: boolean; height?: Height }; k?: number; plate?: [string, string]; cls?: string }) {
  const img = 64 * k;
  const crown = img - CROWN * k; // from the bottom edge
  const tall = p ? CM[p.height ?? 'mid'] : CM.mid;
  const marks: number[] = [];
  for (let cm = 120; cm <= 220; cm += 5) marks.push(cm);
  return (
    <div class={`f-shot ${cls}`} data-overlap-ok>
      {marks.map((cm) => {
        const at = crown + (cm - tall) * PX_CM * k;
        const big = cm % 10 === 0;
        return (
          <span key={cm} class={`f-shot__line${big ? ' is-big' : ''}`} style={{ bottom: `${at}px` }}>
            {big && <><i>{cm}</i><i>{cm}</i></>}
          </span>
        );
      })}
      {p ? <img class="f-sprite f-shot__face" src={personFace(p, true)} style={{ width: `${img}px` }} alt="" /> : <span class="f-shot__none">?</span>}
      {p && plate && <span class="f-shot__plate"><b>{plate[0]}</b><i>{plate[1]}</i></span>}
    </div>
  );
}

/**
 * Milliseconds since the screen opened: the result counts up line by line.
 * Dev builds take ?t=<ms> to hold one moment (for screenshots).
 */
export function useClock(): number {
  const held = import.meta.env.DEV ? new URLSearchParams(location.search).get('t') : null;
  const [t, setT] = useState(held ? +held : 0);
  useEffect(() => {
    if (held) return;
    const start = Date.now();
    const id = window.setInterval(() => setT(Date.now() - start), 40);
    return () => window.clearInterval(id);
  }, []);
  return t;
}
export const shown = (t: number, at: number) => (t >= at ? ' is-in' : '');
