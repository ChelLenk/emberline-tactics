// Generated WebAudio: soft UI ticks, bow/magic/melee strikes, a low bell for
// the turn change. No audio files; everything is oscillators and noise.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.06, freq = 900, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.05); },
  move() { noise(0.12, 0.03, 500); },
  melee() { noise(0.16, 0.1, 1400); tone(180, 0.14, "square", 0.05, 90); },
  bow() { tone(900, 0.16, "sawtooth", 0.03, 300); noise(0.1, 0.04, 2400); },
  magic() { tone(520, 0.3, "sine", 0.07, 1040); tone(780, 0.3, "triangle", 0.04, 1560, 0.05); },
  heal() { tone(523, 0.25, "sine", 0.06); tone(659, 0.25, "sine", 0.06, null, 0.1); tone(784, 0.35, "sine", 0.06, null, 0.2); },
  miss() { noise(0.14, 0.05, 3000); },
  hurt() { tone(220, 0.18, "square", 0.06, 110); },
  death() { tone(330, 0.5, "triangle", 0.08, 55); noise(0.4, 0.05, 400); },
  bell() { tone(392, 0.7, "sine", 0.07); tone(587, 0.5, "sine", 0.03); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.07, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.07, null, i * 0.16)); },
};
