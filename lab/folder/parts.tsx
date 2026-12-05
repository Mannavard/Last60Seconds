import type { ComponentChildren } from 'preact';
import { arrows } from '../../src/ui/components/Button';
import { spriteCanvas } from '../../src/render/sprites';
import { DEBRIEF, debriefNote, img, KILLER, PERKS, type Victim } from '../case/data';

export const Btn = ({ children, kind = 'danger', cls = '' }: { children: ComponentChildren; kind?: string; cls?: string }) => (
  <button type="button" class={`btn btn--${kind} f-btn ${cls}`}>{arrows(children)}</button>
);

/** A victim's photo: head and shoulders, integer pixel scale. */
export const Photo = ({ v, k = 5, cls = '' }: { v: Victim; k?: number; cls?: string }) => (
  <div class={`f-photo ${cls}`}><img class="f-sprite" src={img('face', v.tint)} style={{ width: `${12 * k}px` }} alt="" /></div>
);
export const NoPhoto = ({ cls = '' }: { cls?: string }) => <div class={`f-photo f-photo--none ${cls}`}>?</div>;

/** Mugshot against a height chart: the same three heights the night reads off his silhouette. */
export const Mug = ({ k = 6, cls = '', plate, wanted }: { k?: number; cls?: string; plate?: string; wanted?: boolean }) => {
  const h = spriteCanvas(KILLER.sprite).height * k;
  const mark = (name: 'plainManTall' | 'plainManLow') => spriteCanvas(name).height * k;
  return (
    <div class={`f-mug${wanted ? ' f-mug--wanted' : ''} ${cls}`}>
      <span class="f-mug__mark" style={{ bottom: `${mark('plainManTall')}px` }}>высокий</span>
      <span class="f-mug__mark" style={{ bottom: `${h}px` }}>средний</span>
      <span class="f-mug__mark" style={{ bottom: `${mark('plainManLow')}px` }}>низкий</span>
      <img class="f-sprite" src={img(KILLER.sprite, KILLER.tint)} style={{ height: `${h}px` }} alt="" />
      {plate && <span class="f-mug__plate">{plate}</span>}
    </div>
  );
};

export const Debrief = ({ cls = '' }: { cls?: string }) => (
  <ul class={`f-debrief ${cls}`}>
    {DEBRIEF.map((d) => (
      <li key={d.layer} class={`is-${d.status}`}>
        <span class="k">{d.layer}</span>
        <b>{d.real}</b>
        <span class="n">{debriefNote(d)}</span>
      </li>
    ))}
  </ul>
);

/** The one game choice on the page: stays game UI (cyan), never paper. */
export const Perks = ({ cls = '', title = true }: { cls?: string; title?: boolean }) => (
  <div class={`f-perks ${cls}`}>
    {title && <h3>ВСПЫШКА ИНТУИЦИИ</h3>}
    {PERKS.map((p) => (
      <button key={p.name} type="button">
        <b>{p.name}</b>
        <span>{p.desc}</span>
      </button>
    ))}
  </div>
);

export const Panic = ({ n, max }: { n: number; max: number }) => (
  <span class="f-panic">{Array.from({ length: max }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
);

export const Stamp = ({ children, cls = '', color = 'red' }: { children: ComponentChildren; cls?: string; color?: 'red' | 'blue' | 'violet' }) => (
  <div class={`f-stamp f-stamp--${color} ${cls}`}>{children}</div>
);

/** A typed form line: label, then a value on the underline (or blank). */
export const Field = ({ label, children, hand }: { label: string; children?: ComponentChildren; hand?: boolean }) => (
  <div class="f-field">
    <span class="f-field__l">{label}</span>
    <span class={`f-field__v${hand ? ' f-hand' : ''}`}>{children ?? ' '}</span>
  </div>
);

export const Clip = ({ cls = '' }: { cls?: string }) => <span class={`f-clip ${cls}`} />;
