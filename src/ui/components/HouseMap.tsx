import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ROOM_NAMES } from '../../data/rooms';
import { PaperIcon } from './PaperIcon';
import { renderHouse } from '../../render/mapRenderer';
import { safeHint } from '../../state/tutorial';
import { spriteUrl } from '../../render/sprites';
import { run } from '../../state/run';
import { bubble, canSearch, choose, chosen, startSearch, hovered, limitedViewRooms, night, phase, purge, searchTick, searching, timeLeft, uvRoom } from '../../state/night';
import { blackout, finished, fireTick, ghost, hunter, hunterMark, lairOpen, runner, sniffing, speed, struck, targeting, trail } from '../../state/purgePlayer';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** Pixel map of tonight's house with clickable numbered furniture and the killer. */
export function HouseMap() {
  const n = night.value!;
  const { house } = n;
  const canvas = useRef<HTMLCanvasElement>(null);
  const fireCanvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [widthPx, setWidthPx] = useState(0);
  // Which way he faces: from his last tile to this one (his torch points there).
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const facing = useRef(0);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const img = renderHouse(house);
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

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidthPx(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const inPurge = phase.value === 'purge' && purge.value !== null;
  const hits = inPurge ? struck.value : [];
  const done = inPurge && finished.value;
  const pickable = phase.value !== 'purge';
  const rumor = bubble.value;
  const h = hunter.value;
  const tile = widthPx / house.w;

  if (h) {
    const prev = lastPos.current;
    if (prev && (prev.x !== h.x || prev.y !== h.y)) facing.current = (Math.atan2(h.y - prev.y, h.x - prev.x) * 180) / Math.PI;
    lastPos.current = h;
  } else lastPos.current = null;

  // The house goes dark when he is inside; only his torch and a small halo around him are lit.
  const dark =
    inPurge && h && !done
      ? {
          background: `radial-gradient(circle at ${((h.x + 0.5) / house.w) * 100}% ${((h.y + 0.5) / house.h) * 100}%, rgba(0,0,0,0) ${tile * 1.2}px, rgba(4,3,16,.6) ${tile * 3}px, rgba(4,3,16,.9) ${tile * 7}px)`,
          opacity: 1,
        }
      : { opacity: 0 };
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
      ref={box}
      class={`map map--${house.orientation}${inPurge && ghost.value ? ' map--ghost' : ''}${inPurge && blackout.value && !done ? ' map--blackout' : ''}`}
      style={{ aspectRatio: `${house.w} / ${house.h}`, '--ratio': String(house.w / house.h), '--step': `${0.11 / speed.value}s` }}
    >
      <canvas ref={canvas} class="map__canvas px" aria-hidden="true" />
      <div class="map__trail" aria-hidden="true">
        {inPurge && trail.value.map((p, i) => (
          <span key={i} style={{ left: pct(p.x + 0.35 + ((i * 7) % 3) * 0.1, house.w), top: pct(p.y + 0.4 + ((i * 5) % 3) * 0.1, house.h) }} />
        ))}
      </div>
      <div class="map__dark" style={dark} aria-hidden="true" />
      <canvas ref={fireCanvas} class={`map__fire px${ft !== null ? ' map__fire--on' : ''}`} aria-hidden="true" />
      {blind && house.rooms.filter((rm) => !view!.has(rm.id)).map((rm) => (
        <span key={rm.id} class="fog" style={{ left: pct(rm.x - 0.5, house.w), top: pct(rm.y - 0.5, house.h), width: pct(rm.w + 1, house.w), height: pct(rm.h + 1, house.h) }} aria-hidden="true" />
      ))}
      {inPurge && h && !done && hunterSeen && (
        <div
          class="beam"
          style={{ left: pct(h.x + 0.5, house.w), top: pct(h.y + 0.5, house.h), width: `${tile * 6}px`, height: `${tile * 4}px`, transform: `translateY(-50%) rotate(${facing.current}deg)` }}
          aria-hidden="true"
        />
      )}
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

        {n.spots.map((s) => {
          const order = hits.indexOf(s.index);
          const cls = ['pin'];
          if (pickable) cls.push('pin--pick');
          if (chosen.value === s.index) cls.push('pin--me');
          if (hovered.value === s.index) cls.push('pin--hl');
          if (uvRoom.value === s.roomId) cls.push('pin--uv');
          if (blind && !view!.has(s.roomId)) cls.push('pin--unseen');
          void searchTick.value;
          const empty = n.searched.includes(s.index) && s.index !== n.evidenceIndex && s.index !== n.noteIndex;
          const showNote = s.index === n.noteIndex && (n.foundNote || done);
          const showEvidence = s.index === n.evidenceIndex && (n.foundEvidence || done);
          if (empty) cls.push('pin--empty');
          if (safeHint.value.includes(s.index) && phase.value === 'door') cls.push('pin--hint');
          if (searching.value?.spot === s.index) cls.push('pin--search');
          if (order >= 0) cls.push('pin--cleared');
          else if (done) cls.push('pin--safe');
          if (sniffing.value === s.index) cls.push('pin--sniff');
          if (targeting.value === s.index) cls.push('pin--target');
          if (n.odd.includes(s.index)) cls.push('pin--odd');
          const isDen = s.index === n.lair && (lairOpen.value === s.index || done);
          if (isDen) cls.push('pin--lair');
          const burnt = done && purge.value?.fire?.burnedSpots.includes(s.index);
          if (burnt) cls.push('pin--burnt');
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
                {chosen.value === s.index ? 'ТЫ·' : ''}
                {s.index + 1}
                {order >= 0 ? <em>✕</em> : ''}
              </span>
              {showEvidence && <span class="pin__flag" title="Улика"><PaperIcon size={12} /></span>}
              {showNote && <span class="pin__flag pin__flag--note" title="Записка">✎</span>}
              {n.odd.includes(s.index) && !isDen && <span class="pin__odd" title="Здесь что-то не так">?</span>}
              {isDen && <span class="pin__lair">ЛОГОВО</span>}
              {searching.value?.spot === s.index && (
                <span class="pin__search" style={{ width: `${Math.round(searching.value.progress * 100)}%` }} />
              )}
              {done && order >= 0 && <span class="pin__order" title={`Проверил ${order + 1}-м`}>{order + 1}-й</span>}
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

        {inPurge && run1 && (
          <div class="runner" style={{ left: pct(run1.x - 0.1, house.w), top: pct(run1.y - 0.2, house.h), width: pct(1.2, house.w) }} aria-hidden="true">ТЫ</div>
        )}

        {inPurge && h && hunterSeen && (
          <div
            class={`hunter${hunterMark.value === '!' ? ' hunter--strike' : ''}`}
            style={{ left: pct(h.x - 0.2, house.w), top: pct(h.y - 0.9, house.h), width: pct(1.4, house.w) }}
            aria-hidden="true"
          >
            <span class="hunter__mark">{hunterMark.value}</span>
            <img class="px" src={spriteUrl('maniac')} alt="" />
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
              <small>{rumor.sure ? 'точно' : den ? 'в доме · можно ослышаться' : 'за дверью · можно ослышаться'}</small>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
