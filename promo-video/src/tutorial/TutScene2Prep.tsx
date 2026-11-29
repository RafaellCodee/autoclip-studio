import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FONTS } from '../theme';
import {
  CYBER,
  CyberBackdrop,
  FadeSlide,
  GlassCard,
  GuidedCursor,
  TutorialStepper,
} from './CyberPrimitives';

export const TutScene2Prep: React.FC = () => {
  const frame = useCurrentFrame();

  // Cursor moves: 1) F-Droid Termux card (60..240), 2) termux-setup-storage (250..420), 3) PC Tools (440..720)
  const cursorX = interpolate(frame, [30, 90, 240, 290, 440, 510, 680], [960, 460, 460, 520, 520, 1410, 1410], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [30, 90, 240, 290, 440, 510, 680], [900, 440, 440, 745, 745, 530, 530], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const click1 = frame >= 95 && frame <= 108;
  const click2 = frame >= 295 && frame <= 308;
  const click3 = frame >= 515 && frame <= 528;

  const clickAge =
    frame >= 95 && frame <= 120
      ? frame - 95
      : frame >= 295 && frame <= 320
      ? frame - 295
      : frame >= 515 && frame <= 540
      ? frame - 515
      : -1;

  const focusTermux = frame < 460;
  const cursorLabel =
    frame < 250
      ? 'Install Termux dari F-Droid!'
      : frame < 460
      ? 'Beri izin akses Galeri HP'
      : 'Cek alat di PC / Laptop';

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={1} />

        <FadeSlide delay={5}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.cyan, fontWeight: 800 }}>
              LANGKAH 01 • PERSIAPAN ALAT
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 46, fontWeight: 900 }}>
              Pilih Perangkat Kamu: HP Android (Termux) atau PC
            </div>
          </div>
        </FadeSlide>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 34, flex: 1 }}>
          {/* Left Card: Android Termux */}
          <FadeSlide delay={18}>
            <GlassCard
              glowColor={focusTermux ? CYBER.emerald : undefined}
              style={{
                padding: 32,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                opacity: focusTermux ? 1 : 0.78,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: FONTS.display, fontSize: 34, fontWeight: 900, color: CYBER.emerald }}>
                  📱 HP Android (Termux)
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 800,
                    padding: '6px 14px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(52, 211, 153, 0.16)',
                    border: `1.5px solid ${CYBER.emerald}`,
                    color: CYBER.emerald,
                  }}
                >
                  POPULER
                </span>
              </div>

              <div
                style={{
                  padding: '18px 22px',
                  borderRadius: 12,
                  backgroundColor: 'rgba(52, 211, 153, 0.12)',
                  border: `1.5px solid ${CYBER.emerald}`,
                }}
              >
                <div style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 900, marginBottom: 6 }}>
                  1. Unduh Termux dari F-Droid (Gratis)
                </div>
                <div style={{ fontSize: 20, color: '#CBD5E1', lineHeight: 1.4 }}>
                  Buka <b>f-droid.org</b> lalu cari &amp; install aplikasi <b>Termux</b>.
                </div>
              </div>

              <div
                style={{
                  padding: '16px 22px',
                  borderRadius: 12,
                  backgroundColor: 'rgba(251, 113, 133, 0.14)',
                  border: `1.5px solid ${CYBER.rose}`,
                  color: '#FECDD3',
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                ⚠️ PENTING: Jangan pakai Termux versi Play Store karena sudah lama tidak di-update dan sering error saat install paket!
              </div>

              <div
                style={{
                  marginTop: 'auto',
                  padding: '18px 22px',
                  borderRadius: 12,
                  backgroundColor: CYBER.terminal,
                  border: `1.5px solid ${frame >= 260 ? CYBER.cyan : CYBER.border}`,
                }}
              >
                <div style={{ fontFamily: FONTS.display, fontSize: 21, fontWeight: 800, marginBottom: 8 }}>
                  2. Aktifkan Izin Galeri HP (Ketik sekali saja):
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 24, color: CYBER.emerald, fontWeight: 800 }}>
                  $ termux-setup-storage
                </div>
              </div>
            </GlassCard>
          </FadeSlide>

          {/* Right Card: PC / Laptop */}
          <FadeSlide delay={34}>
            <GlassCard
              glowColor={!focusTermux ? CYBER.cyan : undefined}
              style={{
                padding: 32,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                opacity: !focusTermux ? 1 : 0.78,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: FONTS.display, fontSize: 34, fontWeight: 900, color: CYBER.cyan }}>
                  💻 PC / Laptop (Win / Linux / Mac)
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 800,
                    padding: '6px 14px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(56, 189, 248, 0.16)',
                    border: `1.5px solid ${CYBER.cyan}`,
                    color: CYBER.cyan,
                  }}
                >
                  SUPER CEPAT
                </span>
              </div>

              <div style={{ fontSize: 22, color: '#CBD5E1', lineHeight: 1.4 }}>
                Pastikan 4 tools gratis ini sudah terpasang di sistem kamu:
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { name: 'Git', desc: 'Untuk clone & pull repo', color: CYBER.amber },
                  { name: 'Node.js v18+', desc: 'Menjalankan server lokal', color: CYBER.emerald },
                  { name: 'FFmpeg', desc: 'Render & potong video', color: CYBER.cyan },
                  { name: 'yt-dlp', desc: 'Unduh video YouTube', color: CYBER.violet },
                ].map((tool) => (
                  <div
                    key={tool.name}
                    style={{
                      padding: '18px 20px',
                      borderRadius: 12,
                      backgroundColor: 'rgba(30, 41, 59, 0.72)',
                      border: `1.5px solid ${tool.color}66`,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 900, color: tool.color }}>
                      ✓ {tool.name}
                    </div>
                    <div style={{ fontSize: 18, color: CYBER.muted, marginTop: 4 }}>{tool.desc}</div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  marginTop: 'auto',
                  padding: '16px 20px',
                  borderRadius: 12,
                  backgroundColor: 'rgba(167, 139, 250, 0.12)',
                  border: `1.5px solid ${CYBER.violet}`,
                  fontSize: 20,
                  color: '#E9D5FF',
                  fontWeight: 700,
                }}
              >
                ✨ Tanpa `npm install`! AutoClip-Studio punya <b>0 dependensi npm</b>, jadi langsung ringan!
              </div>
            </GlassCard>
          </FadeSlide>
        </div>
      </div>

      <GuidedCursor
        x={cursorX}
        y={cursorY}
        clicking={click1 || click2 || click3}
        clickAge={clickAge}
        label={cursorLabel}
      />
    </CyberBackdrop>
  );
};
