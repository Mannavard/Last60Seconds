import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { go } from '../router';
import { spriteUrl } from '../../render/sprites';

export function MainMenu() {
  return (
    <Screen center>
      <img class="px logo-sprite" src={spriteUrl('maniac')} alt="" />
      <h1>ПОСЛЕДНИЕ<br />60 СЕКУНД</h1>
      <p class="dim">Отдел 60 · бюро посмертных показаний</p>
      <nav class="menu">
        <Button variant="danger" onClick={() => go('intro')}>НОВАЯ ИГРА</Button>
        <Button disabled>ПРОДОЛЖИТЬ</Button>
        <Button onClick={() => go('encyclopedia')}>ЭНЦИКЛОПЕДИЯ</Button>
      </nav>
    </Screen>
  );
}
