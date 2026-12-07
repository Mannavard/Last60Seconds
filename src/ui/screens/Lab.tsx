import { useEffect, useState } from 'preact/hooks';
import labArt from '../../assets/lab.webp';
import labArtSmall from '../../assets/lab-sm.webp';
import { sfx } from '../../audio/sfx';
import { buyLab } from '../../core/progress';
import { LAB_UPGRADES, type LabId } from '../../data/lab';
import { progress, updateProgress } from '../../state/progress';
import { arrows, Button } from '../components/Button';
import { back } from '../router';
import { useDesktop } from '../useDesktop';

/** What Emma says when nothing on the bench is picked. */
function greeting(grants: number, owned: number): string {
  if (owned === LAB_UPGRADES.length) return 'Всё, о чём я просила, у меня есть. Теперь дело за вами — отмечайте, что перепроверить.';
  if (grants > 0) return grants > 1 ? `Город дал нам ${grants} гранта — за пожизненные. Давайте потратим их с умом.` : 'Суд дал пожизненное — город выделил лаборатории грант. Давайте потратим его с умом.';
  return 'Моё хозяйство. Скажете, чего не хватает, — я скажу, сколько это стоит.';
}

/**
 * Emma Korn's lab (data/lab.ts): the room in the basement, three things it could do better. Bought with
 * the bureau's budget or a grant the court's life sentences earn; each one works from the next case.
 */
export function Lab() {
  const desk = useDesktop();
  const p = progress.value;
  const [sel, setSel] = useState<LabId | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (sel ? setSel(null) : back());
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const u = sel ? LAB_UPGRADES.find((x) => x.id === sel)! : null;
  const owned = u ? p.lab.includes(u.id) : false;
  const pick = (id: LabId) => {
    setSel(id === sel ? null : id);
    setSaid(null);
  };
  const buy = (grant: boolean) => {
    if (!u) return;
    let ok = false;
    updateProgress((x) => void (ok = buyLab(x, u.id, grant)));
    if (!ok) return;
    sfx.tidy();
    setSaid('Спасибо. К следующему делу всё будет готово.');
  };

  return (
    <div class={`court lab ${desk ? 'court--desk' : 'court--phone'}`}>
      <div class="court-stage">
        <div class="court-art lab-art" onClick={() => setSel(null)}>
          <img src={desk ? labArt : labArtSmall} alt="" draggable={false} data-overlap-ok />
          {LAB_UPGRADES.map((x) => {
            const [l, t, w, h] = x.spot;
            const has = p.lab.includes(x.id);
            return (
              <button
                key={x.id}
                type="button"
                class={`court-spot lab-spot${has ? ' lab-spot--has' : ''}${sel === x.id ? ' lab-spot--sel' : ''}`}
                style={{ left: `${l}%`, top: `${t}%`, width: `${w}%`, height: `${h}%` }}
                aria-label={x.name}
                onClick={(e) => {
                  e.stopPropagation();
                  pick(x.id);
                }}
              >
                <span class="court-spot__tag">{x.name}{has ? ' ✓' : ''}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div class="court-say lab-say" aria-live="polite">
        <div class="court-say__who lab-say__who">
          Эмма Корн, судмедэксперт{' '}
          <span>· бюджет ${p.budget}{p.grants > 0 ? ` · гранты: ${p.grants}` : ''}</span>
        </div>
        <p class="court-say__text">«{said ?? (u ? u.says : greeting(p.grants, p.lab.length))}»</p>
        {u && (
          <div class="lab-item">
            <b>{u.name}{owned ? ' ✓' : ''}</b>
            <span>{u.desc}</span>
          </div>
        )}
        <div class="lab-bench" role="tablist">
          {LAB_UPGRADES.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={sel === x.id} class={`jd-chip lab-chip${sel === x.id ? ' jd-chip--yes' : ''}${p.lab.includes(x.id) ? ' lab-chip--has' : ''}`} onClick={() => pick(x.id)}>
              {x.name}{p.lab.includes(x.id) ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <div class="court-say__acts">
          {u && !owned && (
            <>
              {p.grants > 0 && <Button small variant="go" onClick={() => buy(true)}>ЗА ГРАНТ</Button>}
              <Button small disabled={p.budget < u.price} onClick={() => buy(false)}>КУПИТЬ ${u.price}</Button>
            </>
          )}
          <button type="button" class="btn btn--small" onClick={back}>{arrows('◀ В ОФИС')}</button>
        </div>
      </div>
    </div>
  );
}
