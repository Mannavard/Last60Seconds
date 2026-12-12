import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { BALANCE } from '../../data/balance';
import { caseById, caseLabel, DAILY_MIN, isRevengeCase, knownHint, REVENGE_BASE, revengeCase, type BagLook, type CaseInfo } from '../../data/cases';
import { authority, suspectsFor } from '../../core/run';
import { difficultyOf, type CaseFile } from '../../core/progress';
import { LAYER_NAMES, LAYERS, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { GADGETS } from '../../data/office';
import { PACT, TROPHIES } from '../../data/meta';
import { ARCHIVE_CASES, archiveFlag } from '../../data/archive';
import { victimsFor, type Victim } from '../../data/victims';
import { progress } from '../../state/progress';
import { startRun } from '../../state/run';
import { markLabel } from '../../core/caseGen';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { arrows, Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { RealStory } from '../components/RealStory';
import { back, go, route } from '../router';
import { Desk, Face, MugShot, rot, Stage, Stamp } from './parts';

/** Victim rows that fit on the right flap. */
const SHOWN_VICTIMS = 6;
/** Lines of the inventory: what police sent, then blanks for what the nights will add. */
const OPIS_LINES = 7;

const traitName = (l: LayerId, id: string) => (TRAITS[l] as Record<string, TraitDef> | undefined)?.[id]?.name ?? id;

/** One exhibit as it lies in the box. */
interface Exhibit { kind: 'photo' | 'bag' | 'paper'; title: string; from: string; note?: string; body: JSX.Element }

/** Where small loose things lie in a bag: left %, top %, turn. */
const SCATTER: readonly (readonly [number, number, number])[] = [
  [14, 14, 20], [46, 6, -35], [72, 20, 70], [24, 50, -60], [56, 44, 15], [80, 56, -20], [8, 76, 45], [40, 80, -80], [66, 82, 30],
];

/** What lies in an evidence bag, drawn in a few blocks. */
function BagContents({ look }: { look: BagLook }) {
  const scatter = (n: number) => SCATTER.slice(0, n).map(([x, y, r], i) => (
    <i key={i} style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)` }} />
  ));
  switch (look) {
    case 'chips': return <span class="k-bag k-bag--chips">{scatter(9)}</span>;
    case 'matches': return <span class="k-bag k-bag--matches">{scatter(5)}</span>;
    case 'wrappers': return <span class="k-bag k-bag--wrappers">{scatter(5)}</span>;
    case 'cord': return <span class="k-bag k-bag--cord"><i class="k-cord__loop" /><i class="k-cord__tail" /><i class="k-cord__plug" /></span>;
    case 'cast': return <span class="k-bag k-bag--cast"><i class="k-cast__sole" /><i class="k-cast__heel" /></span>;
    case 'clock': return <span class="k-bag k-bag--clock"><i class="k-clock__face"><b class="k-clock__h" /><b class="k-clock__m" /></i></span>;
  }
}

/** The case as it reaches the desk (desktop): the folder, and the box of what police sent with it. */
export function DeskBriefing() {
  const caseId = (route.value.params?.caseId as number | undefined) ?? 1;
  const p = progress.value;
  // A returning killer keeps the name the papers gave him the first time.
  const fugitive = isRevengeCase(caseId) ? p.fugitives.find((f) => f.n === caseId - REVENGE_BASE) : undefined;
  const info: CaseInfo = fugitive ? revengeCase(fugitive.n, fugitive.title) : caseById(caseId);
  const plain = caseId === 0 || caseId >= DAILY_MIN;
  // A closed case keeps the record of how it was closed: reopened, it opens on that.
  const file = p.caseFiles?.[info.id];
  const closed = Boolean(file) || p.solvedCases.includes(info.id);
  const [tab, setTab] = useState<'case' | 'ev' | 'end'>(closed ? 'end' : 'case');
  const nights = plain ? BALANCE.maxNights : authority(p.stars).nights;
  const victims = victimsFor(info.id, Math.max(info.victims, nights));
  const known = knownHint(info);
  const old = ARCHIVE_CASES.find((c) => c.id === info.id);
  const suspects = suspectsFor(info, plain ? 0 : difficultyOf(p).moreSuspects);
  const carry = [
    ...p.loadout.map((g) => `${GADGETS[g].name} ×${p.stock[g] ?? 0}`),
    ...TROPHIES.filter((t) => t.id === p.trophy).map((t) => t.name),
  ].join(', ') || 'ничего';

  const enter = () => {
    // A fresh attempt starts from a clean night: nothing of the last house, purge or morning stays.
    clearNight();
    resetPurge();
    startRun(info.id);
    go('night');
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const exhibits: Exhibit[] = [
    { kind: 'photo', title: 'Снимок с места', from: 'Полиция', body: <span class="k-snap"><CasePhoto info={info} /></span> },
  ];
  if (info.bag) exhibits.push({ kind: 'bag', title: info.bag.title, from: info.bag.from, note: info.bag.note, body: <BagContents look={info.bag.look} /> });
  if (known) {
    const t = traitName(known.layer, known.trait);
    exhibits.push({ kind: 'paper', title: 'Акт экспертизы', from: 'Экспертиза', note: `${LAYER_NAMES[known.layer]}: ${t}`, body: <p class="k-item__text">{known.text}</p> });
  }
  if (fugitive) {
    // Traits and looks alike («Рост: высокий»); a mark this version can't read is left out.
    const guesses = Object.entries(fugitive.marks).filter(([, m]) => m === 'yes').map(([k]) => markLabel(k)).filter((x): x is string => Boolean(x));
    exhibits.push({
      kind: 'paper', title: 'Старая доска', from: 'Отдел 60', note: 'твои записи о нём',
      body: (
        <div class="k-item__text">
          {fugitive.revealed.map((l) => <p key={l}>{LAYER_NAMES[l]}: <b>{traitName(l, fugitive.killer[l])}</b></p>)}
          {guesses.map((g) => <p key={g} class="f-hand">{g}?</p>)}
          {!fugitive.revealed.length && !guesses.length && <p class="f-dim">Записей почти нет.</p>}
        </div>
      ),
    });
  }
  const threats = [
    ...(info.extraChecks ? [`Дотошный: в каждом погружении проверяет на ${info.extraChecks} укрытие больше.`] : []),
    ...(info.pact ?? []).map((id) => `${PACT[id].name}: ${PACT[id].desc}`),
  ];

  return (
    <Stage id={`b2-${tab}`}>
      <button type="button" class="f-back" onClick={back}>{arrows('◀ В ДЕЛА')}</button>
      <Desk>
        <div class={`k-b2 k-b2--${tab}`}>
          <div class="k-b2__tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'case'} class={`k-b2__tab k-b2__tab--case${tab === 'case' ? ' is-on' : ''}`} onClick={() => setTab('case')}>
              {info.id === 0 ? 'УЧЕБНОЕ ДЕЛО' : `ДЕЛО ${caseLabel(info.id)}`}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'ev'} class={`k-b2__tab k-b2__tab--ev${tab === 'ev' ? ' is-on' : ''}`} onClick={() => setTab('ev')}>
              ВЕЩДОКИ · {exhibits.length}
            </button>
            {closed && (
              <button type="button" role="tab" aria-selected={tab === 'end'} class={`k-b2__tab k-b2__tab--end${tab === 'end' ? ' is-on' : ''}`} onClick={() => setTab('end')}>
                ИТОГ
              </button>
            )}
          </div>
          {tab === 'end' ? <ClosedFile info={info} file={file} /> : tab === 'case' ? (
            <div class="k-manila k-manila--open k-b2c">
              <div class="k-flap">
                <div class="f-paper k-brief" style={rot(-0.6)}>
                  <p class="k-small">{info.id === 0 ? 'ОТДЕЛ 60 · УЧЕБНОЕ ДЕЛО' : `ОТДЕЛ 60 · ДЕЛО ${caseLabel(info.id)}`}</p>
                  <h1 class="k-title">«{info.title.toUpperCase()}»</h1>
                  <p class="f-dim">{info.district}</p>
                  <div class="k-scene"><CasePhoto info={info} large /></div>
                  {info.plot.map((l) => <p key={l}>{l}</p>)}
                  {threats.map((l) => <p key={l} class="k-threat">{l}</p>)}
                  {known
                    ? <p class="k-known">Известно: {known.text[0].toLowerCase() + known.text.slice(1)} <u>{LAYER_NAMES[known.layer]} — {traitName(known.layer, known.trait).toLowerCase()}.</u></p>
                    : fugitive ? <p class="k-known">Известно: <u>твоя старая доска по нему — в вещдоках.</u></p>
                    : <p class="k-known f-dim">Известно: ничего. Придётся начинать с нуля.</p>}
                </div>
              </div>
              <div class="k-fold" />
              <div class="k-flap">
                <span class="c-prong" />
                <div class="f-paper k-sheet">
                  <h4>ПОТЕРПЕВШИЕ · {victims.length}</h4>
                  {victims.slice(0, SHOWN_VICTIMS).map((v) => (
                    <div key={v.name} class="k-victim">
                      <Face v={v} />
                      <div class="k-victim__text">
                        <p class="f-strong">{v.name}, {v.age}</p>
                        <p class="f-dim">{v.who} · {v.address}</p>
                      </div>
                    </div>
                  ))}
                  {victims.length > SHOWN_VICTIMS && <p class="f-dim k-more">и ещё {victims.length - SHOWN_VICTIMS}</p>}
                </div>
              </div>
            </div>
          ) : (
            <div class="k-ev k-b2ev">
              <div class="k-ev__floor">
                {exhibits.map((e, i) => (
                  <div key={e.title} class={`k-item k-item--${e.kind} k-p${i}`} style={rot([-6, 4, -2, 3][i % 4])}>
                    {e.body}
                    <span class="k-tag"><b>№{i + 1}</b> {e.title}{e.note && <small>{e.note}</small>}</span>
                  </div>
                ))}
                {old && p.flags.includes(archiveFlag(old.id)) && <div class="k-real"><RealStory story={old.real} /></div>}
                <div class="f-paper k-opis" style={rot(1)}>
                  <h4>ОПИСЬ</h4>
                  <table>
                    <thead><tr><th>№</th><th>Предмет</th><th>Откуда</th></tr></thead>
                    <tbody>
                      {exhibits.map((e, i) => <tr key={e.title}><td>{i + 1}</td><td>{e.title}</td><td class="f-hand">{e.from}</td></tr>)}
                      {Array.from({ length: OPIS_LINES - exhibits.length }, (_, i) => <tr key={`b${i}`}><td>{exhibits.length + i + 1}</td><td /><td /></tr>)}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </Desk>
      <div class="f-foot k-foot">
        <p class="f-facts">Подозреваемых <b>{suspects}</b> · С собой <b>{carry}</b></p>
        <Button variant="danger" onClick={enter}>{closed ? 'ПРОЙТИ ЗАНОВО ▶' : 'ПОГРУЗИТЬСЯ ▶'}</Button>
      </div>
    </Stage>
  );
}

const DIVE_WORD = { alive: 'выжил', dead: 'погиб', unused: 'не понадобилось' } as const;
const HEIGHT_WORD = { low: 'невысокого роста', mid: 'среднего роста', tall: 'высокого роста' } as const;

/** The closed case: who it was, the dives, what the agent read right — as it stood when the case was closed. */
function ClosedFile({ info, file }: { info: CaseInfo; file: CaseFile | undefined }) {
  if (!file) {
    return (
      <div class="k-manila k-manila--open k-b2c k-end">
        <div class="k-flap"><div class="f-paper k-sheet"><h4>ЗАКЛЮЧЕНИЕ</h4><p class="f-dim">Дело закрыто раньше, чем Отдел начал хранить заключения. Пройди его заново — запись появится.</p></div></div>
        <div class="k-fold" />
        <div class="k-flap" />
      </div>
    );
  }
  const victims: Victim[] = victimsFor(info.id, Math.max(info.victims, file.maxDives)).slice(0, file.maxDives);
  const weapon = traitName('tool', file.killer.tool).toLowerCase();
  return (
    <div class="k-manila k-manila--open k-b2c k-end">
      <div class="k-flap">
        <div class="f-paper k-sheet k-end__who" style={rot(-0.5)}>
          <h4>ЗАКЛЮЧЕНИЕ</h4>
          <div class="k-concl__who k-concl__who--big">
            {/* Files closed before the photos have no tint: the face is seeded by the name alone. */}
            <MugShot p={{ name: file.name, tint: file.tint ?? '', she: file.she, height: file.height }} plate={['ОТДЕЛ 60', `ДЕЛО ${caseLabel(info.id)}`]} />
            <div>
              <p class="f-strong">{file.name}</p>
              <p>{file.job}, {HEIGHT_WORD[file.height]}.</p>
              <p>При обыске найден {weapon}.</p>
            </div>
          </div>
          <p class="k-end__line"><span>Погружений</span><b class="f-hand">{file.dives} из {file.maxDives}</b></p>
          <p class="k-end__line"><span>Улик против {file.she ? 'неё' : 'него'}</span><b class="f-hand">{file.proof}</b></p>
          {file.reward > 0 && <p class="k-end__line"><span>Выплачено</span><b class="f-hand">${file.reward}</b></p>}
          <Stamp cls="k-end__stamp">ДЕЛО ЗАКРЫТО</Stamp>
        </div>
      </div>
      <div class="k-fold" />
      <div class="k-flap">
        <span class="c-prong" />
        <div class="f-paper k-sheet">
          <h4>ПОГРУЖЕНИЯ</h4>
          <div class="k-dives">
            {victims.map((v, i) => {
              const dive = i + 1 > file.dives ? 'unused' : file.died.includes(i + 1) ? 'dead' : 'alive';
              return (
                <div key={v.name} class={`k-dives__row is-${dive}`}>
                  <Face v={v} k={2} />
                  <span>{v.name}</span>
                  <i>{DIVE_WORD[dive]}</i>
                </div>
              );
            })}
          </div>
          <h4 class="k-end__h">РАЗБОР</h4>
          <ul class="f-debrief">
            {LAYERS.map((l) => {
              const d = file.debrief[l];
              return (
                <li key={l} class={`is-${d.status}`}>
                  <span class="k">{LAYER_NAMES[l]}</span>
                  <b>{traitName(l, file.killer[l])}</b>
                  <span class="n">{d.status === 'fact' ? 'было известно' : d.status === 'right' ? 'угадал' : d.status === 'wrong' ? `думал: ${traitName(l, d.guess ?? '')}` : 'догадки не было'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
