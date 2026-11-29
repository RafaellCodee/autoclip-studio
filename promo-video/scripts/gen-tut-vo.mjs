import fs from 'fs';
import path from 'path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const VOICE = 'id-ID-GadisNeural';
const RATE = '+7%';

const TUTORIAL_VO = [
  {
    id: 'tut-1',
    text: 'Halo semuanya! Karena masih banyak yang bingung cara menjalankan AutoClip Studio, jadi di video ini saya buatkan tutorial lengkapnya dari nol sampai benar-benar jalan. Ikuti kursor di layar langkah demi langkah ya!',
  },
  {
    id: 'tut-2',
    text: 'Langkah persiapan. Kalau kamu pakai HP Android, install aplikasi Termux versi terbaru dari F-Droid, jangan dari Play Store ya, lalu jalankan termux setup storage agar hasil video bisa disimpan ke galeri. Kalau pakai PC Windows atau Linux, cukup pastikan Git, Node JS, FFmpeg, dan yt-dlp sudah terpasang.',
  },
  {
    id: 'tut-3',
    text: 'Sekarang buka terminal kamu. Kalau di Termux git belum ada, ketik pkg install git dulu. Lalu ketik git clone https titik dua garis miring dua github dot com, RafaellCodee, autoclip studio dot git. Setelah selesai, masuk ke foldernya dengan mengetik cd autoclip studio.',
  },
  {
    id: 'tut-4',
    text: 'Khusus pengguna Termux di HP, berikan izin eksekusi dengan mengetik chmod plus x setup termux dot sh, lalu jalankan titik garis miring setup termux dot sh. Skrip ini otomatis menginstall Node JS, FFmpeg, Python, yt-dlp, dan font pro. Untuk pengguna PC, kamu bisa langsung lewati langkah ini karena project ini nol dependensi NPM!',
  },
  {
    id: 'tut-5',
    text: 'Saatnya menjalankan aplikasi! Cukup ketik npm start lalu tekan Enter. Tunggu beberapa detik sampai muncul tulisan AutoClip Local Studio berjalan. Sekarang buka browser Chrome di HP atau PC kamu, klik address bar, lalu ketik localhost titik dua tiga ribu. Tampilan studio langsung terbuka!',
  },
  {
    id: 'tut-6',
    text: 'Cara pakainya gampang banget. Pertama, tempel link YouTube lalu klik Cari Momen. Kedua, pindah ke tab Layout untuk pilih gaya video, misalnya Ikuti Wajah Otomatis. Ketiga, klik tombol Buat Klip Sekarang, tunggu proses selesai, lalu simpan langsung ke galeri HP. Oh iya, kalau ada update baru nanti, kamu cukup ketik git pull saja!',
  },
  {
    id: 'tut-7',
    text: 'Gimana, gampang banget kan? Kalau video tutorial ini membantu, jangan lupa klik tombol Star atau bintang di repo GitHub RafaellCodee garis miring autoclip studio ya! Dukungan bintang dari kamu bikin kita makin semangat update fitur baru. Selamat mencoba!',
  },
];

const outDir = path.join(process.cwd(), 'public', 'vo-tut');
fs.mkdirSync(outDir, { recursive: true });

for (const item of TUTORIAL_VO) {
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
  // 96kbps = 12000 bytes/sec
  const estSec = buf.length / 12000;
  console.log(`${item.id}.mp3 -> ${(buf.length / 1024).toFixed(1)} KB (~${estSec.toFixed(2)}s)`);
}

console.log('All tutorial voiceover clips generated!');
process.exit(0);
