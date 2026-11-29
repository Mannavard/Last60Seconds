import { useState } from 'preact/hooks';
import type { Suspect } from '../../core/caseGen';
import { isLastNight } from '../../core/run';
import { LAYERS, LAYER_NAMES, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { spriteUrl } from '../../render/sprites';
import { closeCase, nextNight, run, toggleSuspect } from '../../state/run';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Screen } from '../components/Screen';
import { back, reset, route } from '../router';

const traitDef = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];

export function Dossier() {
  const r = run.value;
  const [arresting, setArresting] = useState(false);
  const [confirm, setConfirm] = useState<Suspect | null>(null);
  const [confirmEscape, setConfirmEscape] = useState(false);

  if (!r) {
    queueMicrotask(() => reset('caseSelect'));
    return null;
  }
  // Opened mid-night: read-only peek, return to the map.
  const fromNight = Boolean(route.value.params?.fromNight);
  const { cs } = r;
  const left = cs.suspects.length - cs.struck.length;

  const finish = (suspect: number | null) => {
    const verdict = closeCase(suspect);
    reset('verdict', { verdict });
  };

  const onSuspect = (s: Suspect) => {
    if (arresting) setConfirm(s);
    else toggleSuspect(s.index);
  };

  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : arresting ? (
    <>
      <span class="dossier__prompt">Кого арестовать? Нажми на карточку.</span>
      <Button variant="ghost" onClick={() => setArresting(false)}>ОТМЕНА</Button>
    </>
  ) : (
    <>
      <Button variant="danger" onClick={() => setArresting(true)}>АРЕСТОВАТЬ</Button>
      {isLastNight(r) ? (
        <Button onClick={() => setConfirmEscape(true)}>ДОЖДАТЬСЯ УТРА</Button>
      ) : (
        <Button onClick={() => { nextNight(); reset('night'); }}>НОЧЬ {cs.night + 1} ▶</Button>
      )}
    </>
  );

  return (
    <Screen title="ДОСЬЕ" footer={footer} headerRight={<span class="dossier__nights">Ночь {cs.night}/{cs.maxNights}</span>}>
      <section class="dossier__known panel">
        <h3>ПРИМЕТЫ УБИЙЦЫ</h3>
        <ul>
          {LAYERS.map((l) => {
            const def = traitDef(l, cs.killer[l]);
            return (
              <li key={l} class={cs.revealed[l] ? 'known' : ''}>
                <span class="dim">{LAYER_NAMES[l]}:</span>{' '}
                {cs.revealed[l] ? <><b>{def.name}</b> <span class="dim">— {def.desc}</span></> : <span class="dim">неизвестно</span>}
              </li>
            );
          })}
        </ul>
        {r.rumors.length > 0 && (
          <details class="dossier__rumors">
            <summary>Слухи из-за двери ({r.rumors.length}) — могут врать</summary>
            <ul>
              {[...r.rumors].reverse().map((x, i) => (
                <li key={i}><span class="dim">н{x.night}:</span> {x.text}</li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section class={`dossier__board${arresting ? ' dossier__board--arrest' : ''}`}>
        <h3>ПОДОЗРЕВАЕМЫЕ · осталось {left} из {cs.suspects.length}</h3>
        <p class="dim dossier__help">
          {arresting ? 'Ошибёшься — газета и минус звезда.' : 'Тап — вычеркнуть. Зелёное совпадает с приметами, красное — нет.'}
        </p>
        <div class="suspects">
          {cs.suspects.map((s) => {
            const struckOut = cs.struck.includes(s.index);
            return (
              <button
                key={s.index}
                type="button"
                class={`suspect${struckOut ? ' suspect--struck' : ''}`}
                onClick={() => onSuspect(s)}
                aria-pressed={struckOut}
              >
                <img class="px suspect__face" src={spriteUrl('face', s.tint)} alt="" />
                <span class="suspect__info">
                  <span class="suspect__name">{s.name}</span>
                  <span class="suspect__job">{s.job}</span>
                  {LAYERS.map((l) => {
                    const match = cs.revealed[l] ? (s.traits[l] === cs.killer[l] ? 'ok' : 'bad') : '';
                    return <span key={l} class={`suspect__trait ${match}`}>{traitDef(l, s.traits[l]).name}</span>;
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {confirm && (
        <Modal title={`АРЕСТ: ${confirm.name}`} onClose={() => setConfirm(null)}>
          <p>{confirm.job}. {LAYERS.map((l) => traitDef(l, confirm.traits[l]).name).join(' · ')}</p>
          <p class="dim">
            {cs.struck.includes(confirm.index) ? 'Ты сам вычеркнул этого человека. ' : ''}
            Неверный арест — утренняя газета, штраф и минус звезда репутации.
          </p>
          <div class="modal__actions">
            <Button variant="danger" onClick={() => finish(confirm.index)}>АРЕСТОВАТЬ</Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>ОТМЕНА</Button>
          </div>
        </Modal>
      )}

      {confirmEscape && (
        <Modal title="ОТПУСТИТЬ?" onClose={() => setConfirmEscape(false)}>
          <p>Это была последняя ночь. Утром он уедет в другой город — и там всё начнётся заново.</p>
          <p class="dim">Минус звезда репутации и штраф.</p>
          <div class="modal__actions">
            <Button onClick={() => finish(null)}>ДОЖДАТЬСЯ УТРА</Button>
            <Button variant="danger" onClick={() => { setConfirmEscape(false); setArresting(true); }}>ВСЁ-ТАКИ АРЕСТОВАТЬ</Button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
