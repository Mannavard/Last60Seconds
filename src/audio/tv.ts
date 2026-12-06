/**
 * A television left on in the victim's house (branch witness, core/court.ts): a muffled murmur of voices
 * the whole night, until someone switches it off. Synthesised: band-passed noise, its loudness wobbling
 * like speech.
 */
import { audioContext, isMuted, onMuteChange } from './sfx';

const VOL = 0.05;
let tv: { out: GainNode; stop: () => void } | null = null;

onMuteChange((m) => {
  if (tv) tv.out.gain.value = m ? 0 : VOL;
});

export function tvOn(): void {
  if (tv) return;
  const a = audioContext();
  if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const band = a.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 820;
  band.Q.value = 1.3;
  // Speech: the loudness rises and falls a few times a second, slower drifts on top.
  const am = a.createGain();
  am.gain.value = 0.45;
  const syll = a.createOscillator();
  syll.frequency.value = 4.3;
  const syllG = a.createGain();
  syllG.gain.value = 0.35;
  const drift = a.createOscillator();
  drift.frequency.value = 0.37;
  const driftG = a.createGain();
  driftG.gain.value = 0.2;
  syll.connect(syllG).connect(am.gain);
  drift.connect(driftG).connect(am.gain);
  const out = a.createGain();
  out.gain.value = isMuted() ? 0 : VOL;
  src.connect(band).connect(am).connect(out).connect(a.destination);
  src.start();
  syll.start();
  drift.start();
  tv = {
    out,
    stop: () => {
      const t = a.currentTime;
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 0.08);
      for (const n of [src, syll, drift]) n.stop(t + 0.1);
    },
  };
}

export function tvOff(): void {
  tv?.stop();
  tv = null;
}
