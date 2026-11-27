# AutoClip NLE — Local Vertical Video Studio (Node.js + Termux)

Sistem editing otomatis **100% lokal** berbasis **Node.js (0 dependensi npm eksternal)** yang dirancang khusus agar ringan, stabil, dan cepat di **Termux (Android ARM64)** maupun **Windows / Linux / macOS**.

---

## Ringkasan Lengkap Fitur

### 1. Sumber Media & Downloader Pintar ([src/ytdlp.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/ytdlp.js))
- **Partial Section Download (`--download-sections`)**: Hanya mengunduh rentang detik yang akan di-clip saja (mis. 45 detik = ~7 MB, bukan video penuh 1 jam = 800 MB), hemat kuota & memori HP.
- **Smart Local Cache (Full & Partial)**: Otomatis mendeteksi ID video dari berbagai format link YouTube (`youtu.be`, `watch?v=`, `shorts`, `live`). Jika potongan atau video penuh sudah ada di `workspace/cache`, proses download langsung dilewati.
- **Input Video Lokal (Upload dari Galeri HP)**: Mendukung upload file `.mp4` langsung dari perangkat dengan *direct disk streaming* (hemat RAM Termux).
- **Interactive Timeline & Heatmap Scrubber**: Visualisasi grafik *Most Replayed* (heatmap) YouTube di atas timeline yang bisa digeser langsung untuk mengatur titik `IN` dan `OUT`.

### 2. Auto-Detect Klip & Batch Multi-Clip ([src/ytdlp.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/ytdlp.js), [src/jobManager.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/jobManager.js))
- **3 Mode Pemotongan**: `Auto`, `Manual`, dan `Manual + AI`.
- **Heatmap Hill-Climbing (Durasi Dinamis 28s–110s)**: Menelusuri lebar bukit *Most Replayed* YouTube sehingga durasi tiap highlight bervariasi alami mengikuti panjang momen menarik (tidak dipukul rata 45 detik).
- **Smart Story Boundary (`snapClipToSentences`)**: Menggeser titik mulai ke awal kalimat/pertanyaan dan otomatis memperpanjang durasi akhir hingga pembicara menyelesaikan cerita/kalimatnya (jeda panjang + tanda baca).
- **Filmstrip Kartu Klip + Skor Viral**: Menampilkan nomor klip (`#1`), durasi (`38s`), tag kategori (`#VIRAL PEAK`, `#CONTROVERSIAL`, `#STORY ARC`), dan skor bintang (`★ 9`).
- **Batch Multi-Clip Render (Hingga 15 Klip Sekaligus)**: Render banyak klip secara berurutan (aman untuk suhu & RAM HP), lengkap dengan **input judul khusus per-klip** dan tombol **Abort/Cancel Job**.

### 3. Multi-Format & 9 Mode Layout Pintar ([src/faceTracker.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/faceTracker.js), [src/ffmpeg.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/ffmpeg.js))
- **Multi-Format Aspect Ratio**: Mendukung **`Portrait 9:16`** (`720×1280` / `1080×1920`) dan **`Square 1:1`** (`720×720` / `1080×1080`).
- **9 Pilihan Layout & Framing**:
  1. **Smart Face Track (`face-track`)**: Pelacak pembicara aktif `10 FPS` dengan *Shot-Level Background Subtraction* (kebal dinding kayu/logo neon), *Tripod Lock* (diam saat pembicara tidak berpindah), dan *instant snap* saat kamera berpindah sudut.
  2. **Smart Multi 1/2/3+ Orang (`auto-split`)**: Otomatis mendeteksi jumlah orang per potongan adegan:
     - **1 Orang** → Full 9:16 mengikuti pembicara.
     - **2 Orang** → Split-Screen Atas–Bawah.
     - **3+ Orang** → Panel atas *Full Group Wide* + panel bawah *Close-Up Zoom* ke pembicara aktif.
  3. **Gameplay 4:3 Wide (`gaming-split`)**: Layar game luas rasio **`4:3`** (atau `16:9` / `Fill`) agar tampilan gameplay tidak banyak terpotong, dipadukan dengan kotak **Facecam Streamer** (Kanan/Kiri Bawah/Atas, Custom X/Y, atau Tanpa Facecam) + latar blur untuk area subtitle.
  4. **Group + Zoom 3+ Orang (`group-stage`)**: Mengunci tampilan atas grup lebar 16:9 + tampilan bawah zoom pembicara aktif.
  5. **Podcast Split 2P (`split-screen`)**: Selalu Split Atas–Bawah (Kiri di atas, Kanan di bawah).
  6. **White Header Bar (`white-bar`)**: Template viral berlatar hitam dengan bar putih penuh di atas video + teks hitam tebal ber-outline putih.
  7. **Portrait + Blur (`blur-bg`)**: Video 16:9 utuh di tengah dengan latar belakang blur.
  8. **Center Lock (`center`)**: Crop tengah statis paling cepat.
  9. **Manual Pan (`manual`)**: Geser posisi horizontal crop (`0%–100%`) secara manual.

### 4. Mesin Caption Karaoke `.ass` & Multibahasa ([src/subtitles.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/subtitles.js))
- **Tipografi Mixed Sans + Italic Serif Highlight**: Menggabungkan font **Montserrat ExtraBold** (kata biasa) dengan **Playfair Display Bold Italic** (kata aktif yang sedang diucapkan).
- **17 Pilihan Bahasa + `Auto-detect`**: Mendukung Auto-detect, Indonesia, Melayu, English, Arab, Mandarin, Hindi, Japanese, Korean, Thai, Vietnamese, Tagalog, Portuguese, Spanish, French, German, Italian, dan Russian.
- **Kontrol Tipografi Lengkap**:
  - Format huruf: **`aa` (lowercase)**, **`AA` (UPPERCASE)**, **`Aa` (Title Case)**.
  - Jumlah kata per baris: **`1W`**, **`2W`**, **`3W`**, **`4W`**.
  - Gaya tepi/latar: `Clean Stroke + Shadow`, `Dark Box Pill`, `Soft Neon Glow`.
  - Preset posisi cepat (`Top`, `Middle`, `Bottom`) + slider ukuran font (`44px–82px`) & posisi vertikal (`MarginV`).
  - **Strict Non-Overlap Pass**: Menjamin subtitle tidak pernah saling bertumpuk.
- **Transcript Cue Editor**: Muat dan edit teks subtitle langsung di browser sebelum di-burn ke video.

### 5. AI Copywriter, Title Cards, Watermark & Audio Mastering ([src/aiHelper.js](file:///c:/Users/LENOVO/Downloads/PRJ/src/aiHelper.js), [public/app.js](file:///c:/Users/LENOVO/Downloads/PRJ/public/app.js))
- **AI Title, Hook & Deskripsi (Gemini API / Ollama Lokal)**: Menghasilkan *Tag Kategori & Skor Viral* (`#CONTROVERSIAL ★ 9`), *Judul di Video*, *Hook Kalimat Pembuka*, serta *Deskripsi & Hashtag*.
- **5 Gaya Title Card di Video + Auto Fade-Out**: *Acid Lime Badge + Headline*, *Editorial Italic Serif*, *Modern Accent Pill*, *Minimal Top Line*, dan *Dark Glass Box* (bisa disetel tampil `3.5s`, `5.0s`, atau sepanjang video).
- **Watermark Pro (Logo PNG + Multi-Baris Teks)**: Upload gambar **Logo PNG/WebP transparan** + 2 baris teks watermark dengan pengaturan posisi, ukuran (`40%–180%`), dan transparansi (*opacity* `%`) terpisah.
- **6 Preset Color Grading & Ketajaman**: *Crisp Mastering*, *Warm Broadcast Studio*, *Punchy High Saturation*, *Cinema Neutral Teal*, *Documentary Monochrome B&W*, dan *Original*.
- **Audio Mastering & BGM Mix**: Rantai pemrosesan vokal (`75Hz Highpass` + `2.5:1 Compressor` + `Dynamic Loudnorm`) + upload & mix lagu *Background Music (BGM)* `.mp3`/`.wav`.
- **Export ke Galeri HP & Purge Cache**: Simpan hasil MP4 langsung ke `Movies/AutoClip` di Android dan bersihkan cache dengan 1 klik.

---

## Cara Menjalankan di Termux (Android)

```bash
chmod +x setup-termux.sh
./setup-termux.sh
npm start
```
Lalu buka Chrome di HP ke `http://localhost:3000`.
