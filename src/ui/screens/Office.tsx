import { buyGadget, gadgetPrice, MAX_STARS, openSlot, switchSlot, toggleLoadout } from '../../core/progress';
import { CABINET } from '../../data/cabinet';
import { nextLine, PEOPLE } from '../../data/people';
import { carryTrophy, markHeard } from '../../core/progress';
import { GOALS, TROPHIES } from '../../data/meta';
import { useEffect, useState } from 'preact/hooks';
import { GADGETS, LOADOUT_SIZE, PERKS, type GadgetId } from '../../data/office';
import { progress, updateProgress } from '../../state/progress';
import { Button } from '../components/Button';
import { MusicToggle } from '../components/MusicToggle';
import { Screen } from '../components/Screen';

/** Between cases: spend the budget on gadgets, pick what to take, see your perks. */
export function Office() {
  const p = progress.value;
  // What everyone says this visit is fixed when you walk in; new lines count as heard.
  const [talk] = useState(() => PEOPLE.map((person) => ({ person, ...nextLine(person, progress.value) })));
  useEffect(() => {
    updateProgress((x) => talk.forEach(({ person, line }) => line && markHeard(x, person.id, line.id)));
  }, []);
  const stats = (
    <span class="case-stats">
      <span class="stars">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span> ${p.budget}
    </span>
  );
  return (
    <Screen title="ОФИС" canGoBack headerRight={stats}>
      <section class="panel office__section">
        <h3>ОТДЕЛ 60</h3>
        <div class="people">
          {talk.map(({ person, line, text }) => (
            <div key={person.id} class={`person${line ? ' person--new' : ''}`}>
              <span class="person__name">{person.name} <span class="dim">· {person.role}</span>{line && <span class="person__new">новое</span>}</span>
              <span class="person__text">«{text}»</span>
            </div>
          ))}
        </div>
      </section>

      <section class="panel office__section">
        <h3>СНАРЯЖЕНИЕ · с собой {p.loadout.length} из {LOADOUT_SIZE}</h3>
        <p class="dim">Купленное остаётся навсегда. В дело берёшь не больше {LOADOUT_SIZE}.</p>
        <div class="office__grid">
          {(Object.keys(GADGETS) as GadgetId[]).map((id) => {
            const g = GADGETS[id];
            const owned = p.gadgets.includes(id);
            const taken = p.loadout.includes(id);
            return (
              <div key={id} class={`office__card${taken ? ' office__card--on' : ''}`}>
                <b>{g.name}</b>
                <span class="dim">{g.desc}</span>
                {owned ? (
                  <Button small selected={taken} disabled={!taken && p.loadout.length >= LOADOUT_SIZE} onClick={() => updateProgress((x) => toggleLoadout(x, id))}>
                    {taken ? 'БЕРУ ✓' : 'ВЗЯТЬ'}
                  </Button>
                ) : (
                  <Button small disabled={p.budget < gadgetPrice(p, id)} onClick={() => updateProgress((x) => void buyGadget(x, id))}>
                    КУПИТЬ ${gadgetPrice(p, id)}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section class="panel office__section">
        <h3>КАБИНЕТ ПАМЯТИ · осколков: {p.shards}</h3>
        <p class="dim">Осколки остаются, даже когда всё идёт не так. Открытую ячейку можно переключать бесплатно.</p>
        <div class="cabinet">
          {CABINET.map((slot, i) => {
            const chosen = p.cabinet[i];
            if (chosen === undefined) {
              return (
                <div key={i} class="cabinet__slot cabinet__slot--locked">
                  <span class="dim">{slot.options[0].name} / {slot.options[1].name}</span>
                  <Button small disabled={p.shards < slot.cost} onClick={() => updateProgress((x) => void openSlot(x, i))}>
                    ОТКРЫТЬ · {slot.cost} осколк.
                  </Button>
                </div>
              );
            }
            return (
              <div key={i} class="cabinet__slot">
                {slot.options.map((t, k) => (
                  <button
                    key={t.id}
                    type="button"
                    class={`cabinet__opt${chosen === k ? ' cabinet__opt--on' : ''}`}
                    onClick={() => chosen !== k && updateProgress((x) => switchSlot(x, i))}
                  >
                    <b>{t.name}</b>
                    <span>{t.desc}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section class="panel office__section">
        <h3>ТРОФЕИ · {p.trophies.length} из {TROPHIES.length}</h3>
        <p class="dim">С каждого пойманного — его оружие или вещь, выдающая привычку. В дело берёшь один.</p>
        <div class="office__grid">
          {TROPHIES.map((t) => {
            const owned = p.trophies.includes(t.id);
            const on = p.trophy === t.id;
            return (
              <div key={t.id} class={`office__card${on ? ' office__card--on' : ''}${owned ? '' : ' office__card--locked'}`}>
                <b>{owned ? t.name : '???'}</b>
                <span class="dim">{owned ? t.desc : 'Поймай убийцу с этой чертой.'}</span>
                {owned && (
                  <Button small selected={on} onClick={() => updateProgress((x) => carryTrophy(x, t.id))}>{on ? 'БЕРУ ✓' : 'ВЗЯТЬ'}</Button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section class="panel office__section">
        <h3>ДЕЛО ВСЕЙ ЖИЗНИ · {p.goals.length} из {GOALS.length}</h3>
        <ul class="goals">
          {GOALS.map((g) => (
            <li key={g.id} class={p.goals.includes(g.id) ? 'goal--done' : ''}>
              <span class="goal__box">{p.goals.includes(g.id) ? '✓' : ''}</span>
              {g.text} <span class="dim">· {g.shards} оск.</span>
            </li>
          ))}
        </ul>
      </section>

      <section class="panel office__section">
        <h3>ВСПЫШКИ ИНТУИЦИИ</h3>
        {p.perks.length ? (
          <ul class="office__perks">
            {p.perks.map((id) => (
              <li key={id}><b>{PERKS[id].name}</b> <span class="dim">— {PERKS[id].desc}</span></li>
            ))}
          </ul>
        ) : (
          <p class="dim">Пока нет. Раскрой дело — и выбери одну из трёх.</p>
        )}
      </section>

      <section class="panel office__section">
        <h3>НАСТРОЙКИ</h3>
        <div class="threat__opts"><MusicToggle /></div>
        <h3>ЭКСПЕРИМЕНТ: ОБЗОР ИЗ УКРЫТИЯ</h3>
        <p class="dim">
          Из укрытия видно только свою комнату (из открытого — ещё соседние). Остальное — темнота и звук. Наблюдения — только о том, что видел.
        </p>
        <Button small selected={p.limitedView} onClick={() => updateProgress((x) => (x.limitedView = !x.limitedView))}>
          {p.limitedView ? 'ВКЛЮЧЁН ✓' : 'ВЫКЛЮЧЕН'}
        </Button>
      </section>

      <section class="panel office__section">
        <h3>РЕПУТАЦИЯ</h3>
        <p class="dim">Ошибся с арестом или упустил убийцу — минус звезда. Раскрыл дело и ни разу не погиб в трансе — звезда возвращается.</p>
      </section>
    </Screen>
  );
}
