'use client';

/**
 * Move sounds made with Web Audio, so there are no audio files to ship.
 * Each move is a soft tap; heavier pieces tap lower and fuller. A capture is a sharp
 * knock, a short slide, then the capturer's tap.
 * Check pings, checkmate plays a short rising chime, a wrong move buzzes.
 */

type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
const KEY = 'chess-snap-muted';

export function isMuted() {
  return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
}

export function setMuted(muted: boolean) {
  localStorage.setItem(KEY, muted ? '1' : '0');
}

function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.05), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

/** One enveloped oscillator note. Frequencies glide from `from` to `to`. */
function tone(type: OscillatorType, from: number, to: number, start: number, length: number, volume: number) {
  const a = audio();
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/**
 * One soft tap, like a fingertip or a felted piece set down on a wooden table.
 * A single short noise grain through a gentle low-pass and a broad mid
 * resonance, over a soft round knock. No crunch, no ring.
 * @param pitch  resonance in Hz (higher = smaller, lighter piece)
 * @param body   knock in Hz
 * @param weight 0..1, how heavy the piece lands
 */
function tap(start: number, pitch: number, body: number, weight: number) {
  const a = audio();
  const t = a.currentTime + start;

  const out = a.createGain();
  out.gain.value = 0.55 + weight * 0.35;
  out.connect(a.destination);

  // Softness: roll off the hiss.
  const soft = a.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = pitch * 2.2;
  soft.Q.value = 0.5;
  soft.connect(out);

  const tone = a.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = pitch;
  tone.Q.value = 2.2;
  const toneGain = a.createGain();
  toneGain.gain.value = 3.2;
  tone.connect(toneGain).connect(soft);

  // The tap: one grain, rounded 1.5 ms attack, quick fade.
  const src = a.createBufferSource();
  src.buffer = noise;
  const env = a.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(1, t + 0.0015);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.02 + weight * 0.015);
  src.connect(env).connect(tone);
  src.start(t, Math.random() * 0.02);
  src.stop(t + 0.05);

  // A soft round knock gives it body.
  const knock = a.createOscillator();
  const knockGain = a.createGain();
  knock.type = 'sine';
  knock.frequency.setValueAtTime(body * 1.3, t);
  knock.frequency.exponentialRampToValueAtTime(body, t + 0.025);
  knockGain.gain.setValueAtTime(0.0001, t);
  knockGain.gain.exponentialRampToValueAtTime(0.2 + weight * 0.3, t + 0.003);
  knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 + weight * 0.05);
  knock.connect(knockGain).connect(out);
  knock.start(t);
  knock.stop(t + 0.14);
}

// [resonance, knock, weight] per piece: light and bright for a pawn, low and full for the king.
export const VOICES: Record<PieceType, [number, number, number]> = {
  p: [1500, 260, 0.15],
  n: [1100, 210, 0.45],
  b: [1300, 230, 0.4],
  r: [800, 170, 0.7],
  q: [950, 190, 0.6],
  k: [650, 140, 0.9],
};

/** Capture, part 1: a sharp, bright knock, piece against piece. */
function knock(start: number) {
  const a = audio();
  const t = a.currentTime + start;
  const src = a.createBufferSource();
  src.buffer = noise;
  const ring = a.createBiquadFilter();
  ring.type = 'bandpass';
  ring.frequency.value = 3200;
  ring.Q.value = 9;
  const env = a.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(5, t + 0.001);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  src.connect(ring).connect(env).connect(a.destination);
  src.start(t, Math.random() * 0.02);
  src.stop(t + 0.05);
  tone('triangle', 2400, 1900, start, 0.035, 0.05);
}

/** Capture, part 2: the taken piece slides off the board. */
function swish(start: number) {
  const a = audio();
  const t = a.currentTime + start;
  const length = 0.09;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const sweep = a.createBiquadFilter();
  sweep.type = 'bandpass';
  sweep.Q.value = 1.4;
  sweep.frequency.setValueAtTime(3500, t);
  sweep.frequency.exponentialRampToValueAtTime(900, t + length);
  const env = a.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(sweep).connect(env).connect(a.destination);
  src.start(t);
}

export function playMove(move: { piece: string; captured?: string }, after: { check: boolean; mate: boolean }) {
  if (isMuted()) return;
  const [pitch, body, weight] = VOICES[move.piece as PieceType] ?? VOICES.p;
  if (move.captured) {
    // The taken piece is struck, slides off, then the capturer lands firmly.
    knock(0);
    swish(0.025);
    tap(0.09, pitch, body, Math.min(1, weight + 0.25));
  } else {
    tap(0, pitch, body, weight);
  }
  if (after.mate) {
    // Success: a short rising chime.
    [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.12 + i * 0.09, 0.25, 0.1));
  } else if (after.check) {
    tone('sine', 1320, 1320, 0.08, 0.18, 0.08);
  }
}

/** Brilliant move: a quick upward sparkle, then a bright bell chord that twinkles out. */
export function playBrilliant() {
  if (isMuted()) return;
  tone('sine', 880, 1760, 0, 0.12, 0.05);
  [1319, 1661, 1976, 2637].forEach((f, i) => tone('sine', f, f, 0.1 + i * 0.045, 0.7 - i * 0.1, 0.07 - i * 0.012));
}

/** Wrong move: a low buzz. */
export function playWrong() {
  if (isMuted()) return;
  tone('sawtooth', 220, 160, 0, 0.18, 0.05);
}
