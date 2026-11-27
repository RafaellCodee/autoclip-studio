import fs from 'fs';
import path from 'path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const VOICE = 'id-ID-ArdiNeural';
const RATE = '+10%';

const SCENES_VO = [
  {
    id: 'vo-1',
    maxSec: 10.6,
    text: 'Kamu ingin jadi clipper, tapi nggak jago ngedit? Capek potong video satu jam manual, ngetik subtitle satu per satu, atau HP kamu RAM-nya mepet? Tinggalkan cara lama!',
  },
  {
    id: 'vo-2',
    maxSec: 9.6,
    text: 'Kenalin, AutoClip Studio solusinya! Tools editing video otomatis yang seratus persen lokal, gratis, tanpa dependensi berat, dan bisa jalan langsung di HP Termux maupun PC!',
  },
  {
    id: 'vo-3',
    maxSec: 14.5,
    text: 'Cara pakainya super gampang. Cukup tempel link YouTube atau upload video dari HP, lalu klik Cari Momen. AutoClip langsung membaca grafik Most Replayed untuk menemukan momen paling viral, lengkap dengan Smart Cut pas di kalimat dan batch render hingga lima belas klip sekaligus!',
  },
  {
    id: 'vo-4',
    maxSec: 14.5,
    text: 'Di tab Layout, kamu bebas pilih sembilan mode tampilan pintar. Mulai dari Ikuti Wajah Otomatis, Split Screen Podcast, Gameplay empat banding tiga plus Facecam, sampai Bar Putih Viral. Lengkap juga dengan enam filter warna dan pilihan cepat atau Full HD!',
  },
  {
    id: 'vo-5',
    maxSec: 14.5,
    text: 'Nggak cuma itu! Subtitle karaoke estetik hadir otomatis dalam tujuh belas bahasa dan bisa diedit langsung di browser. Kamu juga bisa pasang judul viral, watermark logo PNG, musik latar MP3, plus asisten AI Gemini atau Ollama untuk bikin hook dan caption!',
  },
  {
    id: 'vo-6',
    maxSec: 17.5,
    text: 'Cara menjalankannya cuma butuh satu menit! Ketik git clone dari repo GitHub, masuk ke folder autoclip studio, jalankan skrip setup kalau pakai Termux di HP, lalu ketik npm start. Buka localhost tiga ribu di browser, dan studio langsung siap dipakai!',
  },
  {
    id: 'vo-7',
    maxSec: 7.6,
    text: 'Cuma tiga langkah: tempel link, pilih gaya, klik buat klip, dan langsung simpan ke galeri HP dengan satu klik!',
  },
  {
    id: 'vo-8',
    maxSec: 7.6,
    text: 'Gratis, lokal, dan open source! Yuk coba sekarang dan kasih bintang di GitHub RafaellCodee garis miring autoclip studio!',
  },
];

const outDir = path.join(process.cwd(), 'public', 'vo');
fs.mkdirSync(outDir, { recursive: true });

async function generateOne(item) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(item.text, { rate: RATE });
  const chunks = [];
  await new Promise((resolve, reject) => {
    audioStream.on('data', (c) => chunks.push(c));
    audioStream.on('end', resolve);
    audioStream.on('error', reject);
  });
  const buf = Buffer.concat(chunks);
  const outPath = path.join(outDir, `${item.id}.mp3`);
  fs.writeFileSync(outPath, buf);
  // 96 kbps = 12000 bytes/sec
  const estSec = buf.length / 12000;
  console.log(`${item.id}.mp3 -> ${(buf.length / 1024).toFixed(1)} KB (~${estSec.toFixed(1)}s / budget ${item.maxSec}s)`);
}

for (const item of SCENES_VO) {
  await generateOne(item);
}
console.log('All Indonesian voiceover clips generated!');
process.exit(0);
