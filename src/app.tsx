import type { FunctionComponent } from 'preact';
import { route, type ScreenId } from './ui/router';
import { MainMenu } from './ui/screens/MainMenu';
import { Intro } from './ui/screens/Intro';
import { Prologue } from './ui/screens/Prologue';
import { Briefing } from './ui/screens/Briefing';
import { Night } from './ui/screens/Night';
import { Dossier } from './ui/screens/Dossier';
import { Verdict } from './ui/screens/Verdict';
import { Court } from './ui/screens/Court';
import { Interrogation } from './ui/screens/Interrogation';
import { Lab } from './ui/screens/Lab';
import { Encyclopedia } from './ui/screens/Encyclopedia';
import { Office } from './ui/screens/Office';
import { Coach } from './ui/components/Coach';
import { useDesktop } from './ui/useDesktop';
import { CasesDesk } from './ui/casefile/CasesDesk';
import { DeskBriefing } from './ui/casefile/Brief';
import { DeskVerdict } from './ui/casefile/CaseEnd';
import { reset } from './ui/router';

/** The case file (cases, briefing, verdict) is a desk of papers on a computer; a phone keeps its own screens. */
const onDesk = (desk: FunctionComponent, phone: FunctionComponent): FunctionComponent => () => {
  const Screen = useDesktop() ? desk : phone;
  return <Screen />;
};
/** On a phone the cases are a tab of the office. */
function PhoneCases() {
  queueMicrotask(() => reset('office', { panel: 'cases' }));
  return null;
}

const SCREENS: Record<ScreenId, FunctionComponent> = {
  menu: MainMenu,
  prologue: Prologue,
  intro: Intro,
  cases: onDesk(CasesDesk, PhoneCases),
  briefing: onDesk(DeskBriefing, Briefing),
  night: Night,
  dossier: Dossier,
  court: Court,
  interrogation: Interrogation,
  lab: Lab,
  verdict: onDesk(DeskVerdict, Verdict),
  encyclopedia: Encyclopedia,
  office: Office,
};

export function App() {
  const Current = SCREENS[route.value.id];
  return (
    <>
      <Current />
      <Coach />
      <div class="crt" aria-hidden="true" />
    </>
  );
}
