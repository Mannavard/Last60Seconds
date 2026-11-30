import art from '../../assets/menu-bg-sm.webp';
import { caseLabel, type CaseInfo } from '../../data/cases';

/** Case "evidence photo": a crop of the key art, desaturated, with a case-number stamp. */
export function CasePhoto({ info, locked, large }: { info: CaseInfo; locked?: boolean; large?: boolean }) {
  const { x, y, zoom } = info.photo;
  return (
    <div class={`case-photo${large ? ' case-photo--large' : ''}${locked ? ' case-photo--locked' : ''}`}>
      <img
        src={art}
        alt=""
        style={{ objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${zoom})` }}
      />
      <span class="case-photo__stamp">{caseLabel(info.id)}</span>
      {locked && <span class="case-photo__lock">???</span>}
    </div>
  );
}
