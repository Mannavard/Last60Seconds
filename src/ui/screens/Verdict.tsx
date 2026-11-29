import { useEffect } from 'preact/hooks';
import { sfx } from '../../audio/sfx';
import { MAX_STARS } from '../../core/progress';
import type { Verdict as VerdictResult } from '../../core/verdict';
import { CASES, caseById } from '../../data/cases';
import { TRAITS } from '../../data/traits';
import { progress, resetProgress } from '../../state/progress';
import { endRun, run } from '../../state/run';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { reset, route } from '../router';

const CITIES = ['Верхнедонске', 'Озёрске-2', 'Старых Липах', 'Каменоломске', 'Заречье', 'Глухово'];

export function Verdict() {
  const v = route.value.params?.verdict as VerdictResult | undefined;
  const r = run.value;

  useEffect(() => {
    if (v?.kind === 'solved') sfx.good();
    else if (v) sfx.sting();
  }, []);

  if (!v || !r) {
    queueMicrotask(() => reset('caseSelect'));
    return null;
  }

  const killer = r.cs.suspects[r.cs.killerIndex];
  const info = caseById(v.caseId);
  const stars = progress.value.stars;
  const starLine = '★'.repeat(stars) + '☆'.repeat(MAX_STARS - stars);
  const toCases = () => {
    endRun();
    reset('caseSelect');
  };

  if (v.kind === 'solved') {
    const next = CASES.find((c) => c.id === v.caseId + 1);
    return (
      <Screen center footer={<Button variant="danger" onClick={toCases}>К ДЕЛАМ ▶</Button>}>
        <h1>ДЕЛО ЗАКРЫТО</h1>
        <p class="verdict__big">«{info.title}» пойман.</p>
        <p>{killer.name}, {killer.job}. При обыске найден {TRAITS.tool[r.cs.killer.tool].name.toLowerCase()}.</p>
        <div class="panel verdict__reward">
          <p>Награда: <b>${v.reward}</b></p>
          <p class="dim">$1000 + $250 × {v.savedNights} сэкономленных ночей</p>
        </div>
        {next && <p class="verdict__unlock">Открыто новое дело: №{next.id} «{next.title}»</p>}
        {!next && <p class="verdict__unlock">Ты раскрыл все дела этой версии. Спасибо, что играл!</p>}
      </Screen>
    );
  }

  const city = CITIES[(r.seed.length + v.caseId) % CITIES.length];
  const date = new Date(Date.now() + 86400000 * (1 + (v.caseId % 2))).toLocaleDateString('ru-RU');
  const arrested = v.kind === 'wrong' ? r.cs.suspects[v.suspect] : null;
  const headline = arrested
    ? `ПОКА НЕВИНОВНЫЙ В СИЗО, МАНЬЯК УБИЛ ЕЩЁ ДВОИХ В ${city.toUpperCase()}`
    : `УБИЙЦА ПОКИНУЛ ГОРОД. НОВЫЕ ЖЕРТВЫ — В ${city.toUpperCase()}`;

  return (
    <Screen
      center
      footer={
        v.gameOver ? (
          <Button variant="danger" onClick={() => { endRun(); resetProgress(); reset('menu'); }}>НАЧАТЬ ЗАНОВО</Button>
        ) : (
          <Button onClick={toCases}>К ДЕЛАМ ▶</Button>
        )
      }
    >
      <article class="paper">
        <div class="paper__mast">ВЕЧЕРНИЙ ВЕСТНИК</div>
        <div class="paper__date">{date} · цена 3 коп.</div>
        <h2 class="paper__head">{headline}</h2>
        <p>
          {arrested
            ? `${arrested.name} (${arrested.job}) — ночь в камере, обвинение снято. `
            : 'Следствие не успело. '}
          Позже установлено, кто убийца: {killer.name}, {killer.job}. Достать убийцу там уже нельзя.
        </p>
        <p>Бюджет отдела урезан на ${v.penalty}. Репутация детектива: <span class="paper__stars">{starLine}</span></p>
      </article>
      {v.gameOver && (
        <div class="panel verdict__over">
          <h2>ОТСТРАНЁН ОТ СЛУЖБЫ</h2>
          <p>Три ошибки. Значок на стол.</p>
        </div>
      )}
    </Screen>
  );
}
