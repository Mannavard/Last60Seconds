/**
 * The five finalists. Each is one desktop layout drawn for 1280×720, in two moments of the night.
 * Shared rules: one picture per tag everywhere; a sign is shown once; one place for each action, with its key.
 */
import type { ComponentChildren } from 'preact';
import { TAG_NAMES, type TagId } from '../../src/data/tags';
import { hasSprite, spriteUrl } from '../../src/render/sprites';
import type { NightSpot } from '../../src/core/types';
import {
  AtSpot, belief, chosen, Glyph, heardSigns, hot, isEmpty, Map, N, PHASE, phase, phaseTotal, pullOf, roomName, secs, Tag, tagsOf, timeLeft, uvCharges, uvRoom, verdict,
  type Sign,
} from './shared';

export interface Final { id: string; title: string; idea: string; render: () => preact.JSX.Element }

const Kbd = ({ k }: { k: string }) => <kbd class="kb">{k}</kbd>;
const here = (): NightSpot | null => (chosen.value !== null ? N().spots[chosen.value] : null);
const SURE = (s: Sign) => (s.sure ? 'точно' : 'можно ослышаться');

function Clock({ big = false }: { big?: boolean }) {
  return (
    <div class={`ck${hot() ? ' ck--hot' : ''}${big ? ' ck--big' : ''}`}>
      <div class="ck__row">
        <span class="ck__night">НОЧЬ 2/5</span>
        <span class="ck__phase">{PHASE()}</span>
        <span class="ck__secs">{secs()}</span>
      </div>
      <div class="ck__bar"><div style={{ width: `${(timeLeft.value / phaseTotal.value) * 100}%` }} /></div>
    </div>
  );
}

/** What a sign means for hiding, in pictures: ✗ pulls him in, ✓ keeps him away. */
function Pulls({ s, size = 12 }: { s: Sign; size?: number }) {
  if (!s.tags.length) return <span class="pl pl--route">маршрут</span>;
  return (
    <span class="pls">
      {s.tags.map((t) => (
        <span key={t} class={`pl pl--${s.pull}`}>
          {s.pull === 'danger' ? '✗' : '✓'} <Tag tag={t} pull={s.pull} size={size} />
        </span>
      ))}
    </span>
  );
}

function Lamp({ compact = false }: { compact?: boolean }) {
  const used = uvRoom.value !== null;
  return (
    <button type="button" class={`slot slot--uv${used ? ' slot--on' : ''}${compact ? ' slot--c' : ''}`} disabled={phase.value !== 'recon'}>
      <Kbd k="Q" />
      <span class="slot__name">УФ-ЛАМПА</span>
      <span class="slot__n">×{uvCharges.value}</span>
      {used && !compact && <span class="slot__state">горит · {roomName(N().spots.find((s) => s.roomId === uvRoom.value)!)}</span>}
    </button>
  );
}

function Go({ wide = true }: { wide?: boolean }) {
  return (
    <button type="button" class={`go${hot() ? ' go--hot' : ''}${wide ? '' : ' go--c'}`}>
      <span>{phase.value === 'recon' ? 'ДАЛЬШЕ' : 'Я ГОТОВ'}</span>
      <Kbd k="␣" />
    </button>
  );
}

function Foot() {
  return (
    <footer class="ft">
      <button type="button" class="ft__b"><Kbd k="J" /> ЖУРНАЛ</button>
      <button type="button" class="ft__b">ЗВУК ♪</button>
    </footer>
  );
}

/** Tag glyphs under each spot on the map, painted by what the signs say. */
function PinGlyphs({ paint }: { paint: boolean }) {
  const signs = paint ? heardSigns() : [];
  return (
    <>
      {N().spots.map((s) => {
        const v = verdict(s, signs);
        return (
          <AtSpot key={s.index} s={s} below dy={0.15} cls={`pg${isEmpty(s) ? ' pg--empty' : ''}`}>
            {tagsOf(s).map((t) => (
              <span key={t} class={`pg__t${v.bad.includes(t) ? ' pg__t--bad' : v.good.includes(t) ? ' pg__t--good' : paint ? ' pg__t--mute' : ''}`}>
                <Glyph tag={t} size={11} color={paint && !v.bad.includes(t) && !v.good.includes(t) ? '#6a6488' : undefined} />
              </span>
            ))}
          </AtSpot>
        );
      })}
    </>
  );
}

/** Verdict badge on a pin: red ✗ / green ✓ / amber ± when the signs disagree. */
function PinBadges() {
  const signs = heardSigns();
  const h = N().house;
  const p = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <>
      {N().spots.map((s) => {
        const v = verdict(s, signs);
        if (v.kind === 'none') return null;
        return (
          <span key={s.index} class={`pb pb--${v.kind}`} style={{ left: p(s.x, h.w), top: p(s.y, h.h), width: p(s.w, h.w), height: p(s.h, h.h) }}>
            <span class="pb__mark">{v.kind === 'bad' ? '✗' : v.kind === 'good' ? '✓' : '±'}</span>
          </span>
        );
      })}
    </>
  );
}

// ---------- F1: Досье укрытия ----------
function Inspector() {
  const s = here();
  if (!s) return null;
  const signs = phase.value === 'door' ? heardSigns() : [];
  const v = verdict(s, signs);
  const empty = isEmpty(s);
  return (
    <section class="insp">
      <div class="insp__head">
        <span class="insp__num">{s.index + 1}</span>
        {hasSprite(s.template.sprite) && <img class="px insp__img" src={spriteUrl(s.template.sprite)} alt="" />}
        <div class="insp__title">
          <b>{s.template.name}</b>
          <span class="dim">{roomName(s)}{uvRoom.value === s.roomId ? ' · следы под лампой' : ''}</span>
        </div>
      </div>
      <div class="insp__tags">
        {tagsOf(s).map((t) => (
          <Tag key={t} tag={t} size={14} pull={v.bad.includes(t) && v.good.includes(t) ? 'mixed' : v.bad.includes(t) ? 'danger' : v.good.includes(t) ? 'safe' : null} />
        ))}
      </div>
      {phase.value === 'recon' ? (
        <button type="button" class={`act${empty ? ' act--off' : ''}`} disabled={empty}>
          <Kbd k="E" /> {empty ? 'ПУСТО' : 'ОБЫСКАТЬ'}
        </button>
      ) : (
        <div class={`insp__here insp__here--${v.kind}`}>ТЫ ЗДЕСЬ</div>
      )}
    </section>
  );
}

const F1: Final = {
  id: 'f1',
  title: 'Досье укрытия',
  idea: 'Список из 10 карточек убран: карта и есть список. Слева — часы, знаки за дверью со значками последствий и одна большая карточка выбранного укрытия. Значки тегов стоят прямо под мебелью на карте.',
  render: () => (
    <div class={`L f1${hot() ? ' L--hot' : ''}`}>
      <aside class="side">
        <Clock />
        {phase.value === 'door' && (
          <section class="sigs">
            <h3>ЗА ДВЕРЬЮ</h3>
            {heardSigns().map((s) => (
              <div key={s.i} class={`sig${s.i === 2 ? ' sig--new' : ''}`}>
                <p>«{s.text}»</p>
                <div class="sig__row"><Pulls s={s} /><span class="dim sig__sure">{SURE(s)}</span></div>
              </div>
            ))}
          </section>
        )}
        <Inspector />
        {phase.value === 'recon' && <Lamp />}
        <div class="grow" />
        <Go />
        <Foot />
      </aside>
      <main class="mapcol">
        <Map cls="map--nobubble">
          <PinGlyphs paint={phase.value === 'door'} />
        </Map>
      </main>
    </div>
  ),
};

// ---------- F2: Линза слуха ----------
function TagLegend() {
  const signs = heardSigns();
  const n = N();
  const present = [...new Set(n.spots.flatMap((s) => tagsOf(s)))] as TagId[];
  return (
    <section class="lg">
      <h3>ДОМ</h3>
      <div class="lg__grid">
        {present.map((t) => {
          const p = pullOf(t, signs);
          const pull = p.danger.length && p.safe.length ? 'mixed' : p.danger.length ? 'danger' : p.safe.length ? 'safe' : null;
          const nums = n.spots.filter((s) => s.tags.has(t)).map((s) => s.index + 1);
          return (
            <div key={t} class={`lg__row${pull ? ` lg__row--${pull}` : ''}`}>
              <Tag tag={t} pull={pull} size={12} />
              <span class="lg__nums">{nums.join(' ')}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const F2: Final = {
  id: 'f2',
  title: 'Линза слуха',
  idea: 'Знак за дверью — карточка с выбором ВЕРЮ / НЕ ВЕРЮ. Решение игрока сразу перекрашивает дом: укрытия на карте обводятся красным (опасно), зелёным (безопасно), жёлтым (знаки спорят). Внизу — словарь тегов дома с номерами укрытий.',
  render: () => {
    const signs = heardSigns();
    return (
      <div class={`L f2${hot() ? ' L--hot' : ''}`}>
        <aside class="side">
          <Clock />
          {phase.value === 'door' ? (
            <section class="sigs">
              <h3>ЗА ДВЕРЬЮ</h3>
              {signs.map((s) => {
                const b = belief.value[s.i];
                return (
                  <div key={s.i} class={`sig sig--card${b === false ? ' sig--off' : ''}`}>
                    <p>«{s.text}»</p>
                    <div class="sig__row">
                      <Pulls s={s} />
                    </div>
                    <div class="sig__vote">
                      {s.sure ? <span class="sig__lock">ТОЧНО</span> : (
                        <>
                          <button type="button" class={`vote${b === true ? ' vote--on' : ''}`}>ВЕРЮ</button>
                          <button type="button" class={`vote vote--no${b === false ? ' vote--on' : ''}`}>НЕ ВЕРЮ</button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          ) : (
            <section class="here1">
              {here() && (
                <>
                  <span class="here1__num">{here()!.index + 1}</span>
                  <b>{here()!.template.name}</b>
                  <button type="button" class="act act--c"><Kbd k="E" /> ОБЫСКАТЬ</button>
                </>
              )}
            </section>
          )}
          <TagLegend />
          <div class="grow" />
          {phase.value === 'recon' && <Lamp />}
          <Go />
          <Foot />
        </aside>
        <main class="mapcol">
          <Map cls="map--nobubble">
            {phase.value === 'door' && <PinBadges />}
          </Map>
        </main>
      </div>
    );
  },
};

// ---------- F3: Кинорежим ----------
function FloatCard() {
  const s = here();
  if (!s) return null;
  const signs = phase.value === 'door' ? heardSigns() : [];
  const v = verdict(s, signs);
  const below = s.y + s.h + 4 < N().house.h;
  return (
    <AtSpot s={s} below={below} dy={below ? 0.9 : -4.2} cls="fc">
      <div class="fc__card">
        <div class="fc__head"><span class="fc__num">{s.index + 1}</span><b>{s.template.name}</b></div>
        <div class="fc__tags">
          {tagsOf(s).map((t) => <Tag key={t} tag={t} size={11} pull={v.bad.includes(t) ? 'danger' : v.good.includes(t) ? 'safe' : null} />)}
        </div>
        {phase.value === 'recon' ? <span class="fc__act"><Kbd k="E" /> ОБЫСКАТЬ</span> : <span class="fc__act fc__act--here">ТЫ ЗДЕСЬ</span>}
      </div>
    </AtSpot>
  );
}

const F3: Final = {
  id: 'f3',
  title: 'Кинорежим',
  idea: 'Карта на весь экран, как в экшене. Сверху тонкая полоса времени, снизу — хотбар: предметы с клавишами, звуки за дверью как субтитры (с последствием значками) и кнопка готовности. Всё про укрытие — во всплывающей карточке у самой мебели.',
  render: () => {
    const signs = heardSigns();
    const last = signs[signs.length - 1];
    return (
      <div class={`L f3${hot() ? ' L--hot' : ''}`}>
        <header class="top">
          <span class="ck__night">НОЧЬ 2/5</span>
          <span class="top__phase">{PHASE()}</span>
          <div class="top__bar"><div style={{ width: `${(timeLeft.value / phaseTotal.value) * 100}%` }} /></div>
          <span class="top__secs">{secs()}</span>
        </header>
        <main class="mapcol">
          <Map cls="map--nobubble">
            {phase.value === 'door' && <PinBadges />}
            <FloatCard />
          </Map>
        </main>
        <footer class="bar">
          <div class="bar__l">
            <Lamp compact />
            <button type="button" class="slot slot--c"><Kbd k="J" /><span class="slot__name">ЖУРНАЛ</span></button>
          </div>
          <div class="bar__sub">
            {phase.value === 'door' && last ? (
              <>
                {signs.length > 1 && (
                  <div class="sub__old">
                    {signs.slice(0, -1).map((s) => <span key={s.i} class="sub__chip"><Pulls s={s} size={10} /></span>)}
                  </div>
                )}
                <p class="sub__now">«{last.text}» <span class="dim">· {SURE(last)}</span></p>
                <Pulls s={last} />
              </>
            ) : (
              <p class="sub__quiet">Тихо. Только дождь.</p>
            )}
          </div>
          <div class="bar__r"><Go wide={false} /></div>
        </footer>
      </div>
    );
  },
};

// ---------- F4: Две фазы ----------
/** The last sound in full, the earlier ones only by what they mean. */
function Heard() {
  const signs = heardSigns();
  const last = signs[signs.length - 1];
  return (
    <section class="hd">
      <div class="hd__all">{signs.map((x) => <span key={x.i} class={`hd__one${x === last ? ' hd__one--new' : ''}`}><Pulls s={x} size={11} /></span>)}</div>
      <p>«{last.text}» <span class="dim">· {SURE(last)}</span></p>
    </section>
  );
}

function Rooms({ paint }: { paint: boolean }) {
  const n = N();
  const signs = paint ? heardSigns() : [];
  const rooms = n.house.rooms.filter((r) => n.spots.some((s) => s.roomId === r.id));
  return (
    <section class="rm">
      {rooms.map((r) => {
        const lit = uvRoom.value === r.id;
        return (
          <div key={r.id} class={`rm__room${lit ? ' rm__room--uv' : ''}`}>
            <h4>{roomName(n.spots.find((s) => s.roomId === r.id)!)}{lit && <span class="rm__uv">следы</span>}</h4>
            {n.spots.filter((s) => s.roomId === r.id).map((s) => {
              const v = verdict(s, signs);
              const empty = isEmpty(s);
              return (
                <div key={s.index} class={`rm__spot${chosen.value === s.index ? ' rm__spot--me' : ''}${empty ? ' rm__spot--empty' : ''} rm__spot--${v.kind}`}>
                  <span class="rm__num">{s.index + 1}</span>
                  <span class="rm__name" title={s.template.name}>{s.template.name}</span>
                  <span class="rm__tags">
                    {tagsOf(s).map((t) => (
                      <span key={t} class={`rm__t${v.bad.includes(t) ? ' rm__t--bad' : v.good.includes(t) ? ' rm__t--good' : paint ? ' rm__t--mute' : ''}`} title={TAG_NAMES[t]}>
                        <Glyph tag={t} size={11} color={paint && !v.bad.includes(t) && !v.good.includes(t) ? '#5a5480' : undefined} />
                      </span>
                    ))}
                  </span>
                  {empty && <span class="rm__state">пусто</span>}
                  {chosen.value === s.index && !empty && (phase.value === 'recon' ? <span class="rm__state rm__state--act"><Kbd k="E" /> обыскать</span> : <span class="rm__state rm__state--me">ты</span>)}
                </div>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}

const F4: Final = {
  id: 'f4',
  title: 'Две фазы',
  idea: 'Колонка меняется вместе с ночью. Подготовка — спокойная, синяя: предмет и укрытия по комнатам, как они лежат на карте (обыскано / следы под лампой). Тревога — красная: сверху звуки за дверью, а укрытия в той же раскладке окрашиваются по знакам.',
  render: () => (
    <div class={`L f4${hot() ? ' L--hot' : ''}`}>
      <aside class="side">
        <Clock />
        {phase.value === 'recon' ? <Lamp /> : <Heard />}
        <Rooms paint={phase.value === 'door'} />
        <div class="grow" />
        <Go />
        <Foot />
      </aside>
      <main class="mapcol">
        <Map cls="map--nobubble" />
      </main>
    </div>
  ),
};

// ---------- F5: Матрица ----------
function Matrix() {
  const n = N();
  const paint = phase.value === 'door';
  const signs = paint ? heardSigns() : [];
  const cols = [...new Set(n.spots.flatMap((s) => tagsOf(s)))] as TagId[];
  const colPull = (t: TagId) => {
    const p = pullOf(t, signs);
    return p.danger.length && p.safe.length ? 'mixed' : p.danger.length ? 'danger' : p.safe.length ? 'safe' : null;
  };
  return (
    <section class="mx">
      <table>
        <thead>
          <tr>
            <th class="mx__n" />
            <th class="mx__name" />
            {cols.map((t) => <th key={t} class={`mx__col${colPull(t) ? ` mx__col--${colPull(t)}` : ''}`} title={TAG_NAMES[t]}><Glyph tag={t} size={12} /></th>)}
            {paint && <th class="mx__sum">✗</th>}
            {paint && <th class="mx__sum">✓</th>}
          </tr>
        </thead>
        <tbody>
          {n.spots.map((s) => {
            const v = verdict(s, signs);
            const empty = isEmpty(s);
            return (
              <tr key={s.index} class={`${chosen.value === s.index ? 'mx__me' : ''}${empty ? ' mx__empty' : ''}${uvRoom.value === s.roomId ? ' mx__uv' : ''}`}>
                <td class="mx__n">{s.index + 1}</td>
                <td class="mx__name">{s.template.name}</td>
                {cols.map((t) => (
                  <td key={t} class={`mx__c${colPull(t) ? ` mx__c--${colPull(t)}` : ''}`}>
                    {s.tags.has(t) && <span class="mx__dot" style={{ background: colPull(t) === 'danger' ? 'var(--red)' : colPull(t) === 'safe' ? 'var(--ok)' : colPull(t) === 'mixed' ? 'var(--warn)' : `var(--t-${t})` }} />}
                  </td>
                ))}
                {paint && <td class="mx__sum mx__sum--bad">{v.bad.length || ''}</td>}
                {paint && <td class="mx__sum mx__sum--good">{v.good.length || ''}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

const F5: Final = {
  id: 'f5',
  title: 'Матрица',
  idea: 'Детективная таблица: строки — укрытия, столбцы — теги дома значками. Знак за дверью окрашивает целый столбец, и по строкам сразу видно, где он найдёт, а где пройдёт мимо. Считает игрок глазами, решает сам.',
  render: () => (
    <div class={`L f5${hot() ? ' L--hot' : ''}`}>
      <aside class="side side--wide">
        <Clock />
        {phase.value === 'door' && (
          <section class="sigs sigs--tight">
            {heardSigns().map((s) => (
              <div key={s.i} class={`sig sig--line${s.i === 2 ? ' sig--new' : ''}`}>
                <Pulls s={s} size={11} />
                <p>«{s.text}»</p>
              </div>
            ))}
          </section>
        )}
        <Matrix />
        <div class="grow" />
        <div class="row2">
          {phase.value === 'recon' && <Lamp compact />}
          {phase.value === 'recon' && <button type="button" class="act act--c"><Kbd k="E" /> ОБЫСКАТЬ №{(chosen.value ?? 0) + 1}</button>}
        </div>
        <Go />
        <Foot />
      </aside>
      <main class="mapcol">
        <Map cls="map--nobubble" />
      </main>
    </div>
  ),
};

export const FINALS: Final[] = [F1, F2, F3, F4, F5];
export const Frame = ({ children }: { children: ComponentChildren }) => <>{children}</>;
