import { useEffect, useMemo, useRef } from 'preact/hooks';
import { ROOM_NAMES } from '../../data/rooms';
import { PaperIcon } from './PaperIcon';
import { TagChip } from './TagChip';
import { Pix, VerdictMark } from './Pix';
import { signsTonight, verdictOf } from '../signs';
import { HuntLight } from './HuntLight';
import { renderHouse } from '../../render/mapRenderer';
import { safeHint } from '../../state/tutorial';
import { spriteUrl } from '../../render/sprites';
import { lookFor } from '../../render/killerLook';
import { lightAt } from '../../core/sight';
import { run } from '../../state/run';
import { bubble, canSearch, choose, chosen, startSearch, hovered, limitedViewRooms, night, phase, purge, searchTick, searching, timeLeft, uvRoom } from '../../state/night';
import {
  blackout, envelopes, facing, lureAnim, lureStates, finished, revealed, fireTick, ghost, hunter, hunterPose, lairOpen, limp, litRooms, petrol, runner, scenePlayed, sniffing, speed, stepMs, struck, sway, targeting, trail,
} from '../../state/purgePlayer';
import { inspecting, toggleEnvelope } from '../../state/inspect';
import { envelopesOf, pieceName, piecesOf, samePiece } from '../../core/court';
import { paintScene } from '../../render/scene';
import { Dripper, paintDrips, paintLures } from '../../render/lures';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** Pixel map of tonight's house with clickable numbered furniture and the killer. */
export function HouseMap() {
  const n = night.value!;
  const { house } = n;
  const canvas = useRef<HTMLCanvasElement>(null);
  const fireCanvas = useRef<HTMLCanvasElement>(null);
  const sceneCanvas = useRef<HTMLCanvasElement>(null);
  const played = scenePlayed.value;
  useEffect(() => {
    const c = sceneCanvas.current;
    if (c) paintScene(c, house.w, house.h, played?.what ?? null, played?.piece ?? null);
  }, [house, played]);
  // The small things about the house, as they are now; what gives off light, over the dark too.
  const lureCanvas = useRef<HTMLCanvasElement>(null);
  const lureGlow = useRef<HTMLCanvasElement>(null);
  const lures = n.lures ?? [];
  const states = lureStates.value;
  const anim = lureAnim.value;
  useEffect(() => {
    if (lureCanvas.current) paintLures(lureCanvas.current, house.w, house.h, lures, states, anim);
    if (lureGlow.current) paintLures(lureGlow.current, house.w, house.h, lures, states, anim, true);
  }, [house, lures, states, anim]);
  // A dripping tap: its drop falls now and then, so this layer repaints while one is running.
  const dripCanvas = useRef<HTMLCanvasElement>(null);
  const dripper = useRef(new Dripper());
  const dripping = lures.some((l, i) => l.kind === 'tap' && (states[i] ?? l.start) !== 'off');
  useEffect(() => {
    const c = dripCanvas.current;
    if (!c || !dripping) {
      if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
      return;
    }
    const id = window.setInterval(() => {
      const now = performance.now();
      paintDrips(c, house.w, house.h, lures, states, lures.map((_, i) => dripper.current.phase(i, now)));
    }, 70);
    return () => window.clearInterval(id);
  }, [house, lures, states, dripping]);
  // The morning: every piece of furniture can go into an envelope.
  const morning = inspecting.value;
  const pieces = useMemo(() => piecesOf(house), [house]);
  const squint = useRef({ key: '', on: false });

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    // A chair that is one of tonight's things is drawn by the things' layer: it may get moved.
    const img = renderHouse(house, (n.lures ?? []).filter((l) => l.kind === 'chair').map((l) => l.piece));
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
  }, [house]);

  // The fire: one pixel per tile, stretched over the map — fresh flames yellow, then orange, red, embers.
  const times = purge.value?.fire?.times ?? null;
  const ft = fireTick.value;
  useEffect(() => {
    const c = fireCanvas.current;
    if (!c) return;
    c.width = house.w;
    c.height = house.h;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, house.w, house.h);
    if (!times || ft === null) return;
    for (let y = 0; y < house.h; y++) {
      for (let x = 0; x < house.w; x++) {
        const t = times[y][x];
        if (t < 0 || t > ft) continue;
        const age = ft - t;
        const flick = ((x * 7 + y * 13 + ft) % 5) / 10;
        g.fillStyle = age < 2 ? `rgba(255,214,80,${0.85 + flick / 5})`
          : age < 7 ? `rgba(255,${110 + flick * 120},30,${0.8 + flick / 5})`
          : age < 16 ? `rgba(215,${50 + flick * 60},25,0.78)`
          : `rgba(70,28,20,${0.75 + flick / 4})`;
        g.fillRect(x, y, 1, 1);
      }
    }
  }, [house, times, ft]);

  const inPurge = phase.value === 'purge' && purge.value !== null;
  const hits = inPurge ? struck.value : [];
  const done = inPurge && finished.value;
  // Dead on normal / hard: nothing he did after the dark is shown.
  const reveal = inPurge && revealed.value;
  const pickable = phase.value !== 'purge';
  const rumor = bubble.value;
  const h = hunter.value;
  const signs = signsTonight();
  const shade = Boolean(inPurge && h && !lightAt(house, run.value?.cs.killer, litRooms.value, h));

  const killer = run.value?.cs.killer;
  const him = run.value ? run.value.cs.suspects[run.value.cs.killerIndex] : undefined;
  const plain = run.value?.cs.plain;
  const real = useMemo(
    () => lookFor(run.value?.seed ?? '', { height: him?.height, she: him?.she, plain }),
    [run.value?.seed, him?.height, him?.she, plain],
  );
  // In the dark he is a shadow with eyes: the same shape whatever his height. Only light shows him.
  const shadow = useMemo(() => lookFor(run.value?.seed ?? '', { height: 'mid', plain }), [run.value?.seed, plain]);
  const look = shade ? shadow : real;
  // A cell of his sprite in tiles; taller looks grow upward, feet stay on his tile.
  const cell = 1.4 / 12;
  const sw = sway.value;
  const heading = facing.value;
  const glide = `${stepMs.value / 1000 / speed.value}s`;
  // His eyes follow his gaze inside the eye slit: a cell left/right, a little down, barely up (the hood).
  const rad = (heading * Math.PI) / 180;
  const gazeX = Math.cos(rad) * 1.1;
  const gazeY = Math.sin(rad) > 0 ? Math.sin(rad) * 0.9 : Math.sin(rad) * 0.25;
  const pose = hunterPose.value;
  // At a stop he narrows his eyes only now and then — one stop in four, decided once per stop.
  if (pose !== 'stop') squint.current.key = '';
  else if (squint.current.key !== `${h?.x},${h?.y}`) squint.current = { key: `${h?.x},${h?.y}`, on: Math.random() < 0.25 };
  const eyeMood = pose === 'stop' ? (squint.current.on ? 'squint' : '') : pose === 'raise' ? 'wide' : pose === 'twitch' ? 'twitch' : pose === 'lean' ? 'squint' : pose === 'look' ? 'scan' : '';

  // Light under the front door in the last seconds before he comes in (not when he's already inside).
  const doorLight = phase.value === 'door' && timeLeft.value <= 3.5 && n.lair === null;
  // A lair night: the sounds come from his hiding place, not from behind the front door.
  const den = n.lair !== null ? n.spots[n.lair] : null;
  const run1 = runner.value;
  // Experiment: hidden and alive, you only see the rooms visible from your spot.
  const view = useMemo(() => (inPurge ? limitedViewRooms() : null), [inPurge, n, n.playerSpot]);
  const blind = Boolean(view && !ghost.value && !done);
  const hunterRoom = h ? house.roomOf[h.y]?.[h.x] ?? -1 : -1;
  const hunterSeen = !blind || hunterRoom < 0 || view!.has(hunterRoom);

  return (
    <div
      class={`map map--${house.orientation}${inPurge && ghost.value ? ' map--ghost' : ''}${inPurge && blackout.value && !done ? ' map--blackout' : ''}`}
      style={{ aspectRatio: `${house.w} / ${house.h}`, '--ratio': String(house.w / house.h), '--step': `${0.11 / speed.value}s` }}
    >
      <canvas ref={canvas} class="map__canvas px" aria-hidden="true" />
      <canvas ref={sceneCanvas} class="map__scene px" aria-hidden="true" data-overlap-ok />
      <canvas ref={lureCanvas} class="map__scene px" aria-hidden="true" data-overlap-ok />
      <canvas ref={dripCanvas} class="map__scene px" aria-hidden="true" data-overlap-ok />
      <div class="map__trail" aria-hidden="true">
        {inPurge && petrol.value.map((p, i) => (
          <span key={`p${i}`} class="petrol" style={{ left: pct(p.x + 0.25 + ((i * 5) % 3) * 0.12, house.w), top: pct(p.y + 0.3 + ((i * 7) % 3) * 0.12, house.h) }} />
        ))}
        {inPurge && trail.value.map((p, i) => (
          <span key={i} style={{ left: pct(p.x + 0.35 + ((i * 7) % 3) * 0.1, house.w), top: pct(p.y + 0.4 + ((i * 5) % 3) * 0.1, house.h) }} />
        ))}
      </div>
      {/* The house goes dark when he is inside: only what gives off light is seen. */}
      <HuntLight house={house} killer={killer} on={Boolean(inPurge && h && !done)} />
      <canvas ref={lureGlow} class="map__scene px" aria-hidden="true" data-overlap-ok />
      <canvas ref={fireCanvas} class={`map__fire px${ft !== null ? ' map__fire--on' : ''}`} aria-hidden="true" />
      {blind && house.rooms.filter((rm) => !view!.has(rm.id)).map((rm) => (
        <span key={rm.id} class="fog" style={{ left: pct(rm.x - 0.5, house.w), top: pct(rm.y - 0.5, house.h), width: pct(rm.w + 1, house.w), height: pct(rm.h + 1, house.h) }} aria-hidden="true" />
      ))}
      {doorLight && (
        <div class="door-light" style={{ left: pct(house.entry.x - 0.5, house.w), top: pct(house.entry.y - 0.5, house.h), width: pct(2, house.w), height: pct(2, house.h) }} aria-hidden="true" />
      )}
      <div class="map__ov">
        {uvRoom.value !== null && (() => {
          const r = house.rooms[uvRoom.value];
          return <span class="room-uv" style={{ left: pct(r.x, house.w), top: pct(r.y, house.h), width: pct(r.w, house.w), height: pct(r.h, house.h) }} />;
        })()}
        {house.rooms.map((r) => (
          <span key={r.id} class="room-label" style={{ left: pct(r.x + 0.2, house.w), top: pct(r.y + 0.1, house.h) }}>
            {ROOM_NAMES[r.type]}
          </span>
        ))}

        {morning && pieces.map((p) => {
          const at = envelopes.value.findIndex((x) => samePiece(x, p));
          // ev--scene has no look of its own: the lesson points at it (where he did his thing).
          const full = at < 0 && envelopes.value.length >= (run.value ? envelopesOf(run.value.cs) : 2);
          return (
            <button
              key={`${p.kind}-${p.x}-${p.y}`}
              type="button"
              class={`ev${at >= 0 ? ' ev--on' : ''}${full ? ' ev--full' : ''}${n.scene && samePiece(p, n.scene.piece) ? ' ev--scene' : ''}`}
              style={{ left: pct(p.x, house.w), top: pct(p.y, house.h), width: pct(p.w, house.w), height: pct(p.h, house.h) }}
              aria-label={pieceName(p)}
              aria-pressed={at >= 0}
              onClick={() => toggleEnvelope(p)}
            >
              <span class="ev__name">{at >= 0 && <b>{at + 1}</b>}{pieceName(p)}</span>
            </button>
          );
        })}

        {!morning && n.spots.map((s) => {
          const order = hits.indexOf(s.index);
          const verdict = phase.value === 'door' ? verdictOf(s, signs).kind : null;
          const cls = ['pin'];
          if (pickable) cls.push('pin--pick');
          if (chosen.value === s.index) cls.push('pin--me');
          if (hovered.value === s.index) cls.push('pin--hl');
          if (uvRoom.value === s.roomId) cls.push('pin--uv');
          if (blind && !view!.has(s.roomId)) cls.push('pin--unseen');
          void searchTick.value;
          const empty = n.searched.includes(s.index) && s.index !== n.evidenceIndex && s.index !== n.noteIndex;
          const showNote = s.index === n.noteIndex && (n.foundNote || reveal);
          const showEvidence = s.index === n.evidenceIndex && (n.foundEvidence || reveal);
          if (empty) cls.push('pin--empty');
          if (safeHint.value.includes(s.index) && phase.value === 'door') cls.push('pin--hint');
          if (searching.value?.spot === s.index) cls.push('pin--search');
          if (order >= 0) cls.push('pin--cleared');
          else if (reveal) cls.push('pin--safe');
          if (sniffing.value === s.index) cls.push('pin--sniff');
          if (targeting.value === s.index) cls.push('pin--target');
          if (n.odd.includes(s.index)) cls.push('pin--odd');
          const isDen = s.index === n.lair && (lairOpen.value === s.index || reveal);
          if (isDen) cls.push('pin--lair');
          const burnt = reveal && purge.value?.fire?.burnedSpots.includes(s.index);
          if (burnt) cls.push('pin--burnt');
          if (verdict) cls.push(`pin--v-${verdict}`);
          return (
            <button
              key={s.index}
              type="button"
              class={cls.join(' ')}
              style={{ left: pct(s.x, house.w), top: pct(s.y, house.h), width: pct(s.w, house.w), height: pct(s.h, house.h) }}
              aria-label={`Укрытие ${s.index + 1}: ${s.template.name}`}
              onClick={() => choose(s.index)}
              onPointerEnter={() => (hovered.value = s.index)}
              onPointerLeave={() => (hovered.value = null)}
            >
              <span class="pin__num">
                {chosen.value === s.index && <Pix k="you" size={11} color="#fff" />}
                {s.index + 1}
                {order >= 0 ? <em>✕</em> : ''}
              </span>
              {verdict && <span class="pin__v"><VerdictMark kind={verdict} /></span>}
              {showEvidence && <span class="pin__flag" title="Улика"><PaperIcon size={12} /></span>}
              {showNote && <span class="pin__flag pin__flag--note" title="Записка">✎</span>}
              {n.odd.includes(s.index) && !isDen && <span class="pin__odd" title="Здесь что-то не так">?</span>}
              {isDen && <span class="pin__lair">ЛОГОВО</span>}
              {searching.value?.spot === s.index && (
                <span class="pin__search" style={{ width: `${Math.round(searching.value.progress * 100)}%` }} />
              )}
              {reveal && order >= 0 && <span class="pin__order" title={`Проверил ${order + 1}-м`}>{order + 1}-й</span>}
            </button>
          );
        })}

        {pickable && chosen.value !== null && !(run.value?.tutorial && run.value.cs.night === 1) && (() => {
          const s = n.spots[chosen.value!];
          if (!s) return null;
          const below = s.y + s.h + 2.2 < house.h;
          return (
            <button
              type="button"
              class={`btn btn--small btn--act pin-act${canSearch() ? ' pin-act--ready' : ''}`}
              style={{ left: pct(s.x + s.w / 2, house.w), top: below ? pct(s.y + s.h + 0.3, house.h) : pct(Math.max(0, s.y - 2.2), house.h) }}
              disabled={!canSearch()}
              onClick={startSearch}
            >
              {searching.value ? 'ИЩУ…' : `ОБЫСКАТЬ №${s.index + 1}`}
            </button>
          );
        })()}

        {/* Desktop: the chosen spot's card right at the furniture — name, tags as tonight's sounds paint them, what you can do there. */}
        {pickable && chosen.value !== null && n.spots[chosen.value] && (() => {
          const s = n.spots[chosen.value!];
          const v = phase.value === 'door' ? verdictOf(s, signs) : { bad: [], good: [], kind: null };
          const cx = s.x + s.w / 2;
          const below = s.y + s.h + 4.5 < house.h;
          const lesson = Boolean(run.value?.tutorial && run.value.cs.night === 1);
          const empty = n.searched.includes(s.index) && s.index !== n.evidenceIndex && s.index !== n.noteIndex;
          const x = cx < 6 ? '0' : cx > house.w - 6 ? '-100%' : '-50%';
          return (
            <div
              class={`spot-card${below ? '' : ' spot-card--up'}`}
              style={{ left: pct(cx < 6 ? s.x : cx > house.w - 6 ? s.x + s.w : cx, house.w), top: pct(below ? s.y + s.h + 0.45 : s.y - 0.45, house.h), '--x': x }}
            >
              <div class="spot-card__head">
                <span class="spot-card__num"><Pix k="you" size={11} color="#fff" />{s.index + 1}</span>
                <b>{s.template.name}</b>
                {v.kind && <VerdictMark kind={v.kind} />}
              </div>
              <div class="spot-card__tags">
                {[...s.tags].map((t) => <TagChip key={t} tag={t} highlight={s.addedTags.has(t)} pull={v.bad.includes(t) ? 'bad' : v.good.includes(t) ? 'good' : null} />)}
              </div>
              {phase.value === 'door' || lesson ? (
                <span class="spot-card__here">ТЫ ЗДЕСЬ</span>
              ) : empty ? (
                <span class="spot-card__here spot-card__here--off">ПУСТО</span>
              ) : (
                <button type="button" class={`btn btn--small btn--act spot-card__act${searching.value ? ' spot-card__act--on' : ''}`} disabled={!canSearch()} onClick={startSearch}>
                  {searching.value ? 'ИЩУ…' : 'ОБЫСКАТЬ'}
                  {searching.value?.spot === s.index && <span class="spot-card__bar" style={{ width: `${Math.round(searching.value.progress * 100)}%` }} />}
                </button>
              )}
            </div>
          );
        })()}

        {inPurge && run1 && (
          <div class="runner" style={{ left: pct(run1.x - 0.1, house.w), top: pct(run1.y - 0.2, house.h), width: pct(1.2, house.w) }} aria-hidden="true">ТЫ</div>
        )}

        {inPurge && h && hunterSeen && (
          <div
            class={`hunter${hunterPose.value ? ` hunter--${hunterPose.value}` : ''}${limp.value ? ' hunter--limp' : ''}${shade ? ' hunter--shade' : ''}`}
            style={{
              left: pct(h.x - 0.2 + sw.x, house.w), top: pct(h.y + 0.967 - look.rows * cell + sw.y, house.h), width: pct(1.4, house.w), '--step': glide,
              // Leaning in: toward where he looks.
              '--lx': `${(Math.cos(rad) * 14).toFixed(1)}%`, '--ly': `${(Math.sin(rad) * 7).toFixed(1)}%`, '--lr': `${(Math.cos(rad) * 8).toFixed(1)}deg`,
            }}
            aria-hidden="true"
          >
            <span class="hunter__body" style={{ '--rows': look.rows, '--eye-y': look.eyeY, '--eye-l': look.eyeL, '--eye-r': look.eyeR }}>
              <img class="px" src={spriteUrl(look.sprite)} alt="" />
              <span
                class={`eyes${eyeMood ? ` eyes--${eyeMood}` : ''}${killer?.sense === 'night' ? ' eyes--shine' : ''} eyes--${killer?.pattern ?? 'pedant'}`}
                style={{ transform: `translate(${(gazeX * 100) / 12}%, ${(gazeY * 100) / look.rows}%)` }}
              >
                <span class="eye eye--l" />
                <span class="eye eye--r" />
              </span>
            </span>
          </div>
        )}

        <div
          class={`bubble bubble--${house.orientation}${rumor && !inPurge ? ' bubble--on' : ''}`}
          style={
            den
              ? { left: pct(Math.max(0.5, Math.min(den.x - 3, house.w - 12)), house.w), top: pct(Math.max(0.5, Math.min(den.y - 4, house.h - 6)), house.h) }
              : house.orientation === 'landscape'
              ? { left: pct(house.entry.x + 1.4, house.w), top: pct(Math.max(0.5, Math.min(house.entry.y - 1.5, house.h - 6)), house.h) }
              : { left: pct(Math.max(0.5, Math.min(house.entry.x - 5, house.w - 12)), house.w), bottom: pct(1.4, house.h) }
          }
          aria-live="polite"
        >
          {rumor && (
            <>
              {rumor.text}
              <small>{rumor.sure ? 'точно слышал' : den ? 'в доме · не уверен' : 'за дверью · не уверен'}</small>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
