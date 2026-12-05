import { useEffect, useRef, useState } from 'preact/hooks';
import { useDesktop } from '../useDesktop';
import { coach, replayTour, tourNext } from '../../state/tutorial';
import officeArt from '../../assets/office.webp';
import officeArtSmall from '../../assets/office-sm.webp';
import { beginService, MAX_STARS } from '../../core/progress';
import { HOTSPOTS, type HubAction, type HubPanel } from '../../data/hub';
import { PEOPLE, type Person } from '../../data/people';
import { progress, updateProgress } from '../../state/progress';
import { CabinetPanel, CasesPanel, GearPanel, GoalsPanel, hasNews, PeoplePanel, SettingsPanel, TalkPanel } from '../office/panels';
import { go, reset, route } from '../router';
import { arrows } from '../components/Button';

/**
 * The office of Department 60 — the game's main screen between cases.
 * Two different interfaces, not one stretched layout:
 *  - desktop: the office fills the screen, objects light up under the mouse with a label and
 *    a hotkey, panels slide in from the right while the office stays in view;
 *  - phone: a strip of the office to swipe through on top, an app-style tab bar at the bottom,
 *    sections open as full pages in between.
 * The main menu is a dead end: you only get there through the exit door.
 */
const TITLES: Record<string, string> = {
  cases: 'ДЕЛА',
  gear: 'СНАРЯЖЕНИЕ',
  cabinet: 'КАБИНЕТ ПАМЯТИ',
  goals: 'ДЕЛО ВСЕЙ ЖИЗНИ',
  settings: 'РАДИО · НАСТРОЙКИ',
  people: 'ЛЮДИ ОТДЕЛА',
};

function Status() {
  const p = progress.value;
  return (
    <span class="hub-status__stats">
      <span class="stars-inline" title="Репутация">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span>
      <span title="Бюджет">${p.budget}</span>
      <span title="Осколки памяти" class="hub-status__shards">◆ {p.shards}</span>
      <button type="button" class="hub-status__learn" onClick={replayTour} title="Доктор Вельц снова покажет офис">? ОБУЧЕНИЕ</button>
    </span>
  );
}

function PanelContent({ panel, onTalk }: { panel: HubPanel; onTalk: (id: Person['id']) => void }) {
  if (panel.startsWith('talk:')) {
    const id = panel.slice(5) as Person['id'];
    return <TalkPanel key={id} id={id} />;
  }
  switch (panel) {
    case 'cases': return <CasesPanel />;
    case 'gear': return <GearPanel />;
    case 'cabinet': return <CabinetPanel />;
    case 'goals': return <GoalsPanel />;
    case 'settings': return <SettingsPanel />;
    default: return <PeoplePanel onTalk={onTalk} />;
  }
}

const titleOf = (panel: HubPanel) =>
  panel.startsWith('talk:') ? PEOPLE.find((x) => `talk:${x.id}` === panel)!.name.toUpperCase() : TITLES[panel];

export function Office() {
  // The app was closed on the verdict of a service's last case: start the next service now.
  useEffect(() => {
    if (progress.value.service.ended) updateProgress(beginService);
  }, []);
  const desk = useDesktop();
  // Right after the training, Dr. Welz shows the office around, one tip at a time.
  useEffect(() => {
    const id = window.setTimeout(tourNext, 400);
    return () => window.clearTimeout(id);
  }, [coach.value, progress.value.tourPending, progress.value.welcomed]);
  const initial = (route.value.params?.panel as HubPanel | undefined) ?? null;
  return desk ? <DeskOffice initial={initial} /> : <PhoneOffice initial={initial} />;
}

/* ---------- Desktop ---------- */

function DeskOffice({ initial }: { initial: HubPanel | null }) {
  const [panel, setPanel] = useState<HubPanel | null>(initial);
  const [hover, setHover] = useState<string | null>(null);

  const act = (a: HubAction) => {
    (document.activeElement as HTMLElement | null)?.blur();
    if (a === 'exit') reset('menu');
    else if (a === 'encyclopedia') go('encyclopedia');
    // The cases are a desk of their own: folders, not a list in the drawer.
    else if (a === 'cases') go('cases');
    else setPanel((cur) => (cur === a ? null : a));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanel(null);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const spot = HOTSPOTS.find((h) => h.key && e.code === `Digit${h.key}`);
      if (spot) act(spot.action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const current = HOTSPOTS.find((h) => h.id === hover);

  return (
    <div class={`hub hub--desk${panel ? ' hub--open' : ''}`}>
      <div class="hub-stage">
        <div class="hub-art">
          <img src={officeArt} alt="" draggable={false} />
          {HOTSPOTS.map((h) => {
            const person = h.action.startsWith('talk:') ? (h.action.slice(5) as Person['id']) : null;
            const news = person ? hasNews(person) : false;
            const [x, y, w, hgt] = h.rect;
            return (
              <button
                key={h.id}
                type="button"
                data-spot={h.id}
                class={`hotspot${panel === h.action ? ' hotspot--on' : ''}${news ? ' hotspot--news' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${hgt}%` }}
                onMouseEnter={() => setHover(h.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(h.id)}
                onBlur={() => setHover(null)}
                onClick={() => act(h.action)}
                aria-label={`${h.label} — ${h.hint}`}
              >
                {news && <span class="hotspot__news">!</span>}
                <span class="hotspot__tag">
                  <b>{h.label}</b>
                  <span>{h.hint}{h.key ? ` · [${h.key}]` : ''}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <header class="hub-status">
        <span class="hub-status__title">ОТДЕЛ 60</span>
        <Status />
        <span class="hub-status__hint">
          {current ? `${current.label} — ${current.hint}` : 'Наведи на предмет или человека. Клавиши 1–9, 0 · Esc — закрыть'}
        </span>
      </header>

      {panel && (
        <aside class="hub-drawer" aria-label={titleOf(panel)}>
          <header class="hub-drawer__head">
            <h2>{titleOf(panel)}</h2>
            <button type="button" class="hub-drawer__close" onClick={() => setPanel(null)} aria-label="Закрыть">ESC ✕</button>
          </header>
          <div class="hub-drawer__scroll">
            <PanelContent panel={panel} onTalk={(id) => setPanel(`talk:${id}`)} />
          </div>
        </aside>
      )}
    </div>
  );
}

/* ---------- Phone ---------- */

type Tab = 'cases' | 'people' | 'gear' | 'cabinet' | 'more';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'cases', label: 'Дела', icon: '▤' },
  { id: 'people', label: 'Люди', icon: '☻' },
  { id: 'gear', label: 'Снаряж.', icon: '⚒' },
  { id: 'cabinet', label: 'Память', icon: '◆' },
  { id: 'more', label: 'Ещё', icon: '≡' },
];

function tabOf(panel: HubPanel | null): { tab: Tab; talk: Person['id'] | null } {
  if (!panel) return { tab: 'cases', talk: null };
  if (panel.startsWith('talk:')) return { tab: 'people', talk: panel.slice(5) as Person['id'] };
  if (panel === 'goals' || panel === 'settings') return { tab: 'more', talk: null };
  return { tab: panel as Tab, talk: null };
}

function PhoneOffice({ initial }: { initial: HubPanel | null }) {
  const start = tabOf(initial);
  const [tab, setTab] = useState<Tab>(start.tab);
  const [talk, setTalk] = useState<Person['id'] | null>(start.talk);
  const strip = useRef<HTMLDivElement>(null);

  // Start the swipeable strip on the desk.
  useEffect(() => {
    const el = strip.current;
    if (el) el.scrollLeft = el.scrollWidth * 0.2;
  }, []);

  const act = (a: HubAction) => {
    if (a === 'exit') reset('menu');
    else if (a === 'encyclopedia') go('encyclopedia');
    else {
      const t = tabOf(a);
      setTab(t.tab);
      setTalk(t.talk);
    }
  };
  const news = PEOPLE.filter((x) => hasNews(x.id)).length;

  return (
    <div class="hub hub--phone">
      <div class="hub-strip" ref={strip}>
        <div class="hub-art">
          <img src={officeArtSmall} alt="" draggable={false} />
          {HOTSPOTS.map((h) => {
            const person = h.action.startsWith('talk:') ? (h.action.slice(5) as Person['id']) : null;
            const [x, y, w, hgt] = h.rect;
            return (
              <button
                key={h.id}
                type="button"
                class={`hotspot${person && hasNews(person) ? ' hotspot--news' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${hgt}%` }}
                onClick={() => act(h.action)}
                aria-label={`${h.label} — ${h.hint}`}
              >
                {person && hasNews(person) && <span class="hotspot__news">!</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div class="hub-phone__bar">
        <span class="hub-status__title">ОТДЕЛ 60</span>
        <Status />
      </div>

      <main class="hub-phone__page">
        {tab === 'cases' && <CasesPanel />}
        {tab === 'people' && (talk ? (
          <>
            <button type="button" class="hub-phone__back" onClick={() => setTalk(null)}>{arrows('◀ Все люди')}</button>
            <TalkPanel key={talk} id={talk} />
          </>
        ) : (
          <PeoplePanel onTalk={setTalk} />
        ))}
        {tab === 'gear' && <GearPanel />}
        {tab === 'cabinet' && <CabinetPanel />}
        {tab === 'more' && (
          <>
            <div class="hub-panel__body">
              <button type="button" class="hub-more__item" onClick={() => go('encyclopedia')}>▦ Энциклопедия <span class="dim">как играть, укрытия, убийцы, память</span></button>
            </div>
            <h2 class="hub-phone__h">ДЕЛО ВСЕЙ ЖИЗНИ</h2>
            <GoalsPanel />
            <h2 class="hub-phone__h">НАСТРОЙКИ</h2>
            <SettingsPanel />
          </>
        )}
      </main>

      <nav class="hub-tabs" aria-label="Разделы офиса">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-tab={t.id}
            class={`hub-tab${tab === t.id ? ' hub-tab--on' : ''}`}
            aria-current={tab === t.id}
            onClick={() => {
              setTab(t.id);
              if (t.id !== 'people') setTalk(null);
            }}
          >
            <span class="hub-tab__icon">{t.icon}</span>
            {t.label}
            {t.id === 'people' && news > 0 && <span class="hub-tab__badge">{news}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
