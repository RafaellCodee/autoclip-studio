import fs from 'fs';
import path from 'path';

// Chill modern tech-tutorial lo-fi synth BGM (96 BPM, warm Rhodes-like keys + subtle pulse)
const SAMPLE_RATE = 44100;
const DURATION_SEC = 170;
const TOTAL_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const BPM = 96;
const BEAT_SEC = 60 / BPM;
const STEP_SEC = BEAT_SEC / 4;

// Chill progression: Dm9 - G13 - Cmaj9 - Am9
const CHORDS = [
  [293.66, 349.23, 440.0, 523.25],
  [246.94, 329.63, 392.0, 493.88],
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
];
const BASS = [73.42, 98.0, 65.41, 55.0];

const pcm = new Int16Array(TOTAL_SAMPLES);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const barFloat = t / (BEAT_SEC * 4);
  const chordIdx = Math.floor(barFloat) % CHORDS.length;
  const chord = CHORDS[chordIdx];
  const bassFreq = BASS[chordIdx];

  const beatIdx = Math.floor(t / BEAT_SEC) % 4;
  const beatPos = (t % BEAT_SEC) / BEAT_SEC;
  const stepIdx = Math.floor(t / STEP_SEC) % 16;
  const stepPos = (t % STEP_SEC) / STEP_SEC;

  // Soft lo-fi kick on beat 0 and 2
  let kick = 0;
  if ((beatIdx === 0 || beatIdx === 2) && beatPos < 0.25) {
    const env = Math.exp(-beatPos * 16);
    const freq = 95 * Math.exp(-beatPos * 18) + 40;
    kick = Math.sin(2 * Math.PI * freq * beatPos * BEAT_SEC) * env * 0.3;
  }

  // Gentle brush shaker on 8th notes
  let shaker = 0;
  if (stepIdx % 2 === 0 && stepPos < 0.25) {
    const r = Math.sin(i * 12.9898) * 43758.5453;
    const white = (r - Math.floor(r)) * 2 - 1;
    shaker = white * Math.exp(-stepPos * 30) * 0.045;
  }

  // Warm electric piano chord swell per bar
  const barPos = barFloat - Math.floor(barFloat);
  const chordEnv = Math.min(1, barPos * 14) * Math.exp(-barPos * 1.4);
  let keys = 0;
  for (let n = 0; n < chord.length; n++) {
    keys += Math.sin(2 * Math.PI * chord[n] * t) * 0.075;
    keys += Math.sin(2 * Math.PI * chord[n] * 2 * t) * 0.015;
  }
  keys *= chordEnv;

  // Soft sub bass
  const bass = Math.sin(2 * Math.PI * bassFreq * t) * chordEnv * 0.22;

  // Gentle bell pluck on steps 0, 6, 10, 14
  let bell = 0;
  if (stepIdx === 0 || stepIdx === 6 || stepIdx === 10 || stepIdx === 14) {
    const note = chord[(stepIdx / 2) % chord.length] * 2;
    bell = Math.sin(2 * Math.PI * note * t) * Math.exp(-stepPos * 8) * 0.08;
  }

  let env = 1;
  if (t < 1.5) env = t / 1.5;
  else if (t > DURATION_SEC - 3) env = Math.max(0, (DURATION_SEC - t) / 3);

  const mix = (kick + shaker + keys + bass + bell) * env * 0.85;
  pcm[i] = Math.round(Math.max(-1, Math.min(1, mix)) * 32767);
}

const byteRate = SAMPLE_RATE * 2;
const dataSize = TOTAL_SAMPLES * 2;
const buffer = Buffer.alloc(44 + dataSize);
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(1, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  buffer.writeInt16LE(pcm[i], 44 + i * 2);
}

const outPath = path.join(process.cwd(), 'public', 'bgm-tutorial.wav');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, buffer);
console.log(`Generated tutorial BGM: ${outPath} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`);
