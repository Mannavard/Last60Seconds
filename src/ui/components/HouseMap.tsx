import { useEffect, useRef } from 'preact/hooks';
import { ROOM_NAMES } from '../../data/rooms';
import { renderHouse } from '../../render/mapRenderer';
import { bubble, choose, chosen, hovered, night, phase, purge, uvSpots } from '../../state/night';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** Pixel map of tonight's house with clickable numbered furniture. */
export function HouseMap() {
  const n = night.value!;
  const { house } = n;
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const img = renderHouse(house);
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
  }, [house]);

  const p = purge.value;
  const targets = p?.plan.targets ?? [];
  const pickable = phase.value === 'hide';
  const rumor = bubble.value;

  return (
    <div
      class={`map map--${house.orientation}`}
      style={{ aspectRatio: `${house.w} / ${house.h}`, '--ratio': String(house.w / house.h) }}
    >
      <canvas ref={canvas} class="map__canvas px" aria-hidden="true" />
      <div class="map__ov">
        {house.rooms.map((r) => (
          <span key={r.id} class="room-label" style={{ left: pct(r.x + 0.2, house.w), top: pct(r.y + 0.1, house.h) }}>
            {ROOM_NAMES[r.type]}
          </span>
        ))}

        {n.spots.map((s) => {
          const order = targets.indexOf(s.index);
          const cls = ['pin'];
          if (pickable) cls.push('pin--pick');
          if (chosen.value === s.index) cls.push('pin--me');
          if (hovered.value === s.index) cls.push('pin--hl');
          if (uvSpots.value.includes(s.index)) cls.push('pin--uv');
          if (p) cls.push(order >= 0 ? 'pin--cleared' : 'pin--safe');
          return (
            <button
              key={s.index}
              type="button"
              class={cls.join(' ')}
              style={{ left: pct(s.x, house.w), top: pct(s.y, house.h), width: pct(1, house.w), height: pct(1, house.h) }}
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
              {s.index === n.evidenceIndex && <span class="pin__flag" title="Улика">✉</span>}
            </button>
          );
        })}

        <div
          class={`bubble bubble--${house.orientation}${rumor ? ' bubble--on' : ''}`}
          style={
            house.orientation === 'landscape'
              ? { left: pct(house.entry.x + 1.4, house.w), top: pct(Math.max(0.5, Math.min(house.entry.y - 1.5, house.h - 6)), house.h) }
              : { left: pct(Math.max(0.5, Math.min(house.entry.x - 5, house.w - 12)), house.w), bottom: pct(1.4, house.h) }
          }
          aria-live="polite"
        >
          {rumor && (
            <>
              {rumor.text}
              <small>{rumor.sure ? 'интуиция: точно' : 'за дверью · может врать'}</small>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
