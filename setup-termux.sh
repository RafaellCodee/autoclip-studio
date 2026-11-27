#!/data/data/com.termux/files/usr/bin/bash
set -e

echo "=== Setup AutoClip Local Studio untuk Termux ==="
pkg update -y
pkg upgrade -y
pkg install -y nodejs ffmpeg python

echo "=== Menginstal yt-dlp ==="
pip install -U yt-dlp

echo "=== Mengunduh Font Pro (Montserrat ExtraBold & Playfair Italic Serif) ==="
mkdir -p fonts
if [ ! -f fonts/Montserrat-ExtraBold.ttf ]; then
  curl -L -sS "https://github.com/JulietaUla/Montserrat/raw/master/fonts/ttf/Montserrat-ExtraBold.ttf" -o fonts/Montserrat-ExtraBold.ttf || true
fi
if [ ! -f fonts/PlayfairDisplay-BoldItalic.ttf ]; then
  curl -L -sS "https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay-Italic%5Bwght%5D.ttf" -o fonts/PlayfairDisplay-BoldItalic.ttf || true
fi

echo ""
echo "Setup selesai! Untuk menjalankan aplikasi:"
echo "  npm start"
echo ""
echo "Lalu buka Chrome di HP Anda ke:"
echo "  http://localhost:3000"
echo ""
echo "Tips: jalankan 'termux-setup-storage' jika ingin menyalin hasil MP4 ke galeri HP."
