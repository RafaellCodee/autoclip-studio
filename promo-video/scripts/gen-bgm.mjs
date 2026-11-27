import fs from 'fs';
import path from 'path';

// Generate a clean, upbeat 100-second 120-BPM synth-pop / neobrutalist promo BGM (.wav)
const SAMPLE_RATE = 44100;
const DURATION_SEC = 100;
const TOTAL_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const BPM = 120;
const BEAT_SEC = 60 / BPM; // 0.5s per beat
const STEP_SEC = BEAT_SEC / 4; // 16th note = 0.125s

// Upbeat progression: Cmaj7 - Am7 - Fmaj7 - G6 (frequencies in Hz)
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
];
const BASS_ROOTS = [65.41, 55.0, 43.65, 49.0]; // C2, A1, F1, G1

const pcm = new Int16Array(TOTAL_SAMPLES);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const barFloat = t / (BEAT_SEC * 4);
  const chordIdx = Math.floor(barFloat) % CHORDS.length;
  const chord = CHORDS[chordIdx];
  const bassFreq = BASS_ROOTS[chordIdx];

  const beatPos = (t % BEAT_SEC) / BEAT_SEC; // 0..1 within quarter note
  const stepIdx = Math.floor(t / STEP_SEC) % 16;
  const stepPos = (t % STEP_SEC) / STEP_SEC;

  // 1. Punchy soft kick on every beat (4-on-the-floor)
  let kick = 0;
  if (beatPos < 0.28) {
    const kEnv = Math.exp(-beatPos * 18);
    const kFreq = 130 * Math.exp(-beatPos * 22) + 42;
    kick = Math.sin(2 * Math.PI * kFreq * beatPos * BEAT_SEC) * kEnv * 0.42;
  }

  // 2. Crisp hi-hat on off-beat 8ths
  let hat = 0;
  if (stepIdx % 4 === 2 && stepPos < 0.35) {
    const noise = Math.sin(i * 12.9898) * 43758.5453;
    const white = (noise - Math.floor(noise)) * 2 - 1;
    hat = white * Math.exp(-stepPos * 26) * 0.09;
  }

  // 3. Groovy warm bassline
  const bassEnv = stepIdx % 2 === 0 ? Math.exp(-stepPos * 5.5) : Math.exp(-stepPos * 8) * 0.5;
  const bass =
    (Math.sin(2 * Math.PI * bassFreq * t) * 0.7 +
      Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.3) *
    bassEnv *
    0.26;

  // 4. Bright plucky arpeggio synth
  const arpNote = chord[stepIdx % chord.length] * (stepIdx % 8 >= 4 ? 2 : 1);
  const arpEnv = Math.exp(-stepPos * 9.5);
  const arp =
    (Math.sin(2 * Math.PI * arpNote * t) * 0.65 +
      Math.sin(2 * Math.PI * arpNote * 2 * t) * 0.15) *
    arpEnv *
    0.16;

  // 5. Warm pad
  let pad = 0;
  for (let n = 0; n < chord.length; n++) {
    pad += Math.sin(2 * Math.PI * chord[n] * t) * 0.032;
  }

  // Smooth fade-in (1.5s) and fade-out (3s)
  let masterEnv = 1;
  if (t < 1.5) masterEnv = t / 1.5;
  else if (t > DURATION_SEC - 3) masterEnv = Math.max(0, (DURATION_SEC - t) / 3);

  const mix = (kick + hat + bass + arp + pad) * masterEnv * 0.85;
  const clamped = Math.max(-1, Math.min(1, mix));
  pcm[i] = Math.round(clamped * 32767);
}

// Write WAV header + PCM
const byteRate = SAMPLE_RATE * 2;
const dataSize = TOTAL_SAMPLES * 2;
const buffer = Buffer.alloc(44 + dataSize);
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(1, 22); // Mono
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  buffer.writeInt16LE(pcm[i], 44 + i * 2);
}

const outPath = path.join(process.cwd(), 'public', 'bgm-promo.wav');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, buffer);
console.log(`Generated BGM: ${outPath} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`);
