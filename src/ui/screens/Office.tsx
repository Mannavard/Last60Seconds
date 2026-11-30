import { buyGadget, MAX_STARS, toggleLoadout } from '../../core/progress';
import { GADGETS, LOADOUT_SIZE, PERKS, type GadgetId } from '../../data/office';
import { progress, updateProgress } from '../../state/progress';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';

/** Between cases: spend the budget on gadgets, pick what to take, see your perks. */
export function Office() {
  const p = progress.value;
  const stats = (
    <span class="case-stats">
      <span class="stars">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span> ${p.budget}
    </span>
  );
  return (
    <Screen title="ОФИС" canGoBack headerRight={stats}>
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
                  <Button small disabled={p.budget < g.price} onClick={() => updateProgress((x) => void buyGadget(x, id))}>
                    КУПИТЬ ${g.price}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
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
