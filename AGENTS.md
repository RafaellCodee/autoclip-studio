# AutoClip Studio — Workspace Rules

## 1. Git & GitHub Auto-Push Workflow
- Repository remote: `origin` -> `https://github.com/RafaellCodee/autoclip-studio.git` (branch `main`).
- Setelah selesai melakukan perubahan kode dan memverifikasi hasilnya (mis. `node --check public/app.js` atau tes terkait), **selalu** jalankan `git add`, `git commit` (dengan pesan commit ringkas dan jelas), dan `git push origin main` agar server pengguna cukup menjalankan `git pull`.
- Jangan pernah mem-force-add file yang diabaikan `.gitignore` (`node_modules/`, `outputs/`, `cache/`, `uploads/`, `bgm/`, `*.zip`, `*.mp4`, `.env`).
- **Windows PowerShell 5.1 compatibility**:
  - Jangan gunakan operator `&&` di PowerShell; gunakan `;` dengan pengecekan `$LASTEXITCODE -eq 0`.
  - Jika `git` atau `gh` belum terbaca di sesi shell, muat ulang PATH terlebih dahulu:
    `$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`

## 2. UI/UX Consistency (Neobrutalism + Tabbed Layout)
- Pertahankan gaya visual **Neobrutalism** pada `public/styles.css` (border hitam tegas `2px–3px`, hard offset shadow tanpa blur, latar dot-grid krem `#F4F0E6`, dan warna aksen kontras tinggi).
- Pertahankan struktur **tab per fitur** (`01 Sumber & Klip` hingga `06 Hasil`) di kolom kiri serta **preview monitor + tombol render sticky** di kolom kanan. Saat menambah fitur UI baru, tempatkan di dalam tab yang relevan — jangan menumpuk section vertikal panjang di luar tab.
