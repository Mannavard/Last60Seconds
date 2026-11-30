import type { FunctionComponent } from 'preact';
import { route, type ScreenId } from './ui/router';
import { MainMenu } from './ui/screens/MainMenu';
import { Intro } from './ui/screens/Intro';
import { CaseSelect } from './ui/screens/CaseSelect';
import { Briefing } from './ui/screens/Briefing';
import { Night } from './ui/screens/Night';
import { Dossier } from './ui/screens/Dossier';
import { Verdict } from './ui/screens/Verdict';
import { Encyclopedia } from './ui/screens/Encyclopedia';
import { Office } from './ui/screens/Office';

const SCREENS: Record<ScreenId, FunctionComponent> = {
  menu: MainMenu,
  intro: Intro,
  caseSelect: CaseSelect,
  briefing: Briefing,
  night: Night,
  dossier: Dossier,
  verdict: Verdict,
  encyclopedia: Encyclopedia,
  office: Office,
};

export function App() {
  const Current = SCREENS[route.value.id];
  return (
    <>
      <Current />
      <div class="crt" aria-hidden="true" />
    </>
  );
}
