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

echo "=== Mengonfigurasi Termux Background Launcher (untuk APK AutoClip) ==="
PROJECT_DIR="$(pwd)"
mkdir -p "$HOME/.termux"
TERMUX_PROPS="$HOME/.termux/termux.properties"
touch "$TERMUX_PROPS"
if grep -qE "^#?\s*allow-external-apps" "$TERMUX_PROPS"; then
  sed -i 's/^#\?\s*allow-external-apps.*/allow-external-apps = true/' "$TERMUX_PROPS"
else
  echo "allow-external-apps = true" >> "$TERMUX_PROPS"
fi

cat > "$HOME/.termux/autoclip-start.sh" <<EOF
#!/data/data/com.termux/files/usr/bin/bash
export HOME="/data/data/com.termux/files/home"
export PATH="/data/data/com.termux/files/usr/bin:\$PATH"
if curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
  exit 0
fi
termux-wake-lock >/dev/null 2>&1 || true
cd "$PROJECT_DIR" || exit 1
exec /data/data/com.termux/files/usr/bin/node server.js > "\$HOME/.termux/autoclip-server.log" 2>&1 < /dev/null
EOF

cat > "$HOME/.termux/autoclip-stop.sh" <<EOF
#!/data/data/com.termux/files/usr/bin/bash
export PATH="/data/data/com.termux/files/usr/bin:\$PATH"
pkill -f "node server.js" >/dev/null 2>&1 || true
termux-wake-unlock >/dev/null 2>&1 || true
EOF

chmod +x "$HOME/.termux/autoclip-start.sh" "$HOME/.termux/autoclip-stop.sh"
termux-reload-settings >/dev/null 2>&1 || true

echo ""
echo "Setup selesai! Untuk menjalankan aplikasi:"
echo "  - Lewat APK AutoClip Launcher: langsung buka aplikasinya (Termux otomatis jalan di background)"
echo "  - Atau manual di Termux: npm start -> buka http://localhost:3000"
echo ""
echo "Tips: jalankan 'termux-setup-storage' jika ingin menyalin hasil MP4 ke galeri HP."
