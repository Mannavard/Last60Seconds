/**
 * The night on a desktop: the sounds on the left, the map in the middle, the hiding spots by room on the right,
 * items and actions along the bottom. Each sound keeps its place — three in a row stay readable.
 */
import { ROOM_NAMES } from '../../data/rooms';
import { GADGETS } from '../../data/office';
import { COACH } from '../../data/tutorial';
import { TAG_NAMES } from '../../data/tags';
import type { NightSpot } from '../../core/types';
import {
  canSearch, choose, chosen, gadgetsTonight, hovered, night, phase, purge, searchTick, searching, startSearch, useUv, uvCharges, uvRoom,
} from '../../state/night';
import { revealed, struck } from '../../state/purgePlayer';
import { coach, safeHint } from '../../state/tutorial';
import { helpLevel, signsTonight, verdictOf, type Sign } from '../signs';
import { VERDICT } from '../icons';
import { PaperIcon } from './PaperIcon';
import { Pix, TagIcon, VerdictMark } from './Pix';
import { TagChip } from './TagChip';

/** What one sound means for hiding: easy — in words, normal — icons and a shape, hard — nothing. */
function Means({ s }: { s: Sign }) {
  const help = helpLevel();
  if (help === 'none' || !s.pull || !s.tags.length) return null;
  const v = VERDICT[s.pull];
  return (
    <span class="snd__means">
      {s.tags.map((t) => (
        <span key={t} class={`chip chip--${t} chip--pull-${s.pull}`}>
          <Pix k={v.icon} color={v.color} />
          <TagIcon tag={t} />
          <span>{TAG_NAMES[t]}{help === 'words' ? ` — ${v.word}` : ''}</span>
        </span>
      ))}
    </span>
  );
}

/** Every sound heard tonight, newest on top; older ones stay full size — they matter as much. */
export function DeskSounds({ inside }: { inside: boolean }) {
  const signs = signsTonight();
  const door = phase.value === 'door';
  return (
    <section class="dsk-snd" aria-live="polite">
      <h3>{door ? (inside ? 'В ДОМЕ' : 'ЗА ДВЕРЬЮ') : 'ТИШИНА'}</h3>
      {!door || !signs.length ? (
        <p class="dsk-snd__quiet">{door ? 'Пока тихо…' : 'Тихо. Только дождь.'}</p>
      ) : (
        [...signs].reverse().map((s, i) => (
          <div key={s.i} class={`snd${i === 0 ? ' snd--new' : ''}`}>
            <span class="snd__n">{s.i + 1}</span>
            <div class="snd__body">
              <p>«{s.text}»</p>
              <span class={`snd__sure${s.sure ? ' snd__sure--yes' : ''}`}>{s.sureWord}</span>
              <Means s={s} />
            </div>
          </div>
        ))
      )}
    </section>
  );
}

/** One hiding spot in the list: number, name, tags, what the sounds make of it. Same hover / choice as the map. */
function Row({ s, signs }: { s: NightSpot; signs: Sign[] }) {
  const n = night.value!;
  void searchTick.value;
  const inPurge = phase.value === 'purge' && purge.value !== null;
  const done = inPurge && revealed.value;
  const me = chosen.value === s.index;
  const door = phase.value === 'door';
  const v = door ? verdictOf(s, signs) : { bad: [], good: [], kind: null };
  const marks = coach.value ? COACH[coach.value].tags : undefined;
  const empty = n.searched.includes(s.index) && s.index !== n.evidenceIndex && s.index !== n.noteIndex;
  const showNote = s.index === n.noteIndex && (n.foundNote || done);
  const showEvidence = s.index === n.evidenceIndex && (n.foundEvidence || done);
  const progress = searching.value?.spot === s.index ? searching.value.progress : null;
  const order = inPurge ? struck.value.indexOf(s.index) : -1;
  const cls = ['row'];
  if (phase.value !== 'purge') cls.push('row--pick');
  if (me) cls.push('row--me');
  if (hovered.value === s.index) cls.push('row--hl');
  if (v.kind) cls.push(`row--${v.kind}`);
  if (empty) cls.push('row--empty');
  if (safeHint.value.includes(s.index) && door) cls.push('row--hint');
  if (order >= 0) cls.push('row--cleared');
  else if (done) cls.push('row--safe');
  return (
    <button
      type="button"
      data-i={s.index}
      role="option"
      aria-selected={me}
      class={cls.join(' ')}
      onClick={() => choose(s.index)}
      onPointerEnter={() => (hovered.value = s.index)}
      onPointerLeave={() => (hovered.value = null)}
    >
      <span class="row__n">{me && <Pix k="you" size={11} color="#fff" />}{s.index + 1}</span>
      <span class="row__name">{s.template.name}</span>
      <span class="row__end">
        {showEvidence && <span class="row__flag" title="Улика"><PaperIcon size={13} /></span>}
        {showNote && <span class="row__flag row__flag--note" title="Записка">✎</span>}
        {empty && !done && <span class="row__empty">пусто</span>}
        {done && <span class={`row__order${order < 0 ? ' row__order--safe' : ''}`}>{order >= 0 ? `проверил ${order + 1}-м` : 'не тронул'}</span>}
        {v.kind && <VerdictMark kind={v.kind} />}
      </span>
      <span class="row__tags">
        {[...s.tags].map((t) => (
          <TagChip key={t} tag={t} highlight={s.addedTags.has(t)} mark={marks?.[t]} pull={v.bad.includes(t) ? 'bad' : v.good.includes(t) ? 'good' : null} />
        ))}
      </span>
      {progress !== null && <span class="row__search" style={{ width: `${Math.round(progress * 100)}%` }} />}
    </button>
  );
}

/** The hiding spots grouped by room, in the house's order. */
export function RoomList() {
  const n = night.value!;
  const signs = signsTonight();
  const rooms = n.house.rooms.filter((r) => n.spots.some((s) => s.roomId === r.id));
  return (
    <div class="spots rooms" role="listbox" aria-label="Укрытия">
      {rooms.map((r) => (
        <section key={r.id} class={`room${uvRoom.value === r.id ? ' room--uv' : ''}`}>
          <h4>{ROOM_NAMES[r.type]}{uvRoom.value === r.id && <span>следы под лампой</span>}</h4>
          {n.spots.filter((s) => s.roomId === r.id).map((s) => <Row key={s.index} s={s} signs={signs} />)}
        </section>
      ))}
    </div>
  );
}

/** Items taken into the night. */
export function DeskTools() {
  const g = gadgetsTonight.value;
  const passive = g.filter((x) => x !== 'uv');
  const lit = uvRoom.value !== null;
  return (
    <div class="night__groups">
      <section class="night__group night__group--items" aria-label="Предметы">
        {g.includes('uv') && (
          <button type="button" class={`btn btn--item tool${lit ? ' tool--on' : ''}`} disabled={uvCharges.value <= 0 || lit || phase.value === 'purge'} onClick={useUv}>
            <span class="tool__name">УФ-лампа <b>×{uvCharges.value}</b></span>
            <span class="tool__st">{lit ? 'горит' : uvCharges.value > 0 ? 'включить' : 'заряды кончились'}</span>
          </button>
        )}
        {passive.map((x) => (
          <div key={x} class="tool tool--passive" title={GADGETS[x].desc}>
            <span class="tool__name">{GADGETS[x].name}</span>
            <span class="tool__st">на это погружение</span>
          </div>
        ))}
        {!g.length && <div class="tool tool--none"><span class="tool__st">без предметов</span></div>}
      </section>
    </div>
  );
}

/** The one action on your spot: beside «Дальше», where the hand already is. */
export function DeskSearch() {
  const n = night.value!;
  const spot = chosen.value !== null ? n.spots[chosen.value] : null;
  return (
    <section class="night__group night__group--acts" aria-label="Действия">
      <button type="button" class="btn btn--act tool" disabled={!canSearch()} onClick={startSearch}>
        <span class="tool__name">{searching.value ? 'ИЩУ…' : spot ? `ОБЫСКАТЬ №${spot.index + 1}` : 'ОБЫСКАТЬ'}</span>
        <span class="tool__st">{spot ? spot.template.name : '—'}</span>
      </button>
    </section>
  );
}
