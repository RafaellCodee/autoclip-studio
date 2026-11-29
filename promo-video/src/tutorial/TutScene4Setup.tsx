import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FONTS } from '../theme';
import {
  CYBER,
  CyberBackdrop,
  FadeSlide,
  GlassCard,
  GlassTerminal,
  GuidedCursor,
  TutorialStepper,
} from './CyberPrimitives';

const CMD_CHMOD = 'chmod +x setup-termux.sh';
const CMD_RUN = './setup-termux.sh';

const PACKAGES = [
  { name: 'nodejs', start: 230, end: 295 },
  { name: 'ffmpeg', start: 300, end: 375 },
  { name: 'python + yt-dlp', start: 380, end: 460 },
  { name: 'Montserrat & Playfair Pro Fonts', start: 465, end: 525 },
];

export const TutScene4Setup: React.FC = () => {
  const frame = useCurrentFrame();

  const t1 = Math.floor(interpolate(frame, [45, 115], [0, CMD_CHMOD.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const t2 = Math.floor(interpolate(frame, [145, 200], [0, CMD_RUN.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  const cursorX = interpolate(frame, [20, 50, 140, 160, 540, 610], [900, 360, 360, 320, 320, 1420], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [20, 50, 140, 160, 540, 610], [850, 385, 385, 465, 465, 620], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isClick = (frame >= 48 && frame <= 58) || (frame >= 158 && frame <= 168) || (frame >= 612 && frame <= 624);
  const clickAge =
    frame >= 48 && frame <= 70
      ? frame - 48
      : frame >= 158 && frame <= 180
      ? frame - 158
      : frame >= 612 && frame <= 635
      ? frame - 612
      : -1;

  const cursorLabel =
    frame < 140
      ? '1. Beri izin eksekusi skrip'
      : frame < 540
      ? '2. Jalankan auto-installer Termux!'
      : 'Pengguna PC? Lewati & lanjut npm start!';

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={3} />

        <FadeSlide delay={5}>
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.emerald, fontWeight: 800 }}>
              LANGKAH 03 • INSTALASI OTOMATIS (KHUSUS TERMUX HP)
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 46, fontWeight: 900 }}>
              Jalankan <span style={{ color: CYBER.emerald }}>setup-termux.sh</span> — Semua Terpasang Otomatis!
            </div>
          </div>
        </FadeSlide>

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: 30, flex: 1 }}>
          <GlassTerminal title="~/autoclip-studio — Termux Auto Setup">
            <div>
              <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
              <span style={{ color: '#FFFFFF', fontWeight: 700 }}>{CMD_CHMOD.slice(0, t1)}</span>
            </div>

            {frame >= 140 && (
              <div>
                <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
                <span style={{ color: CYBER.cyan, fontWeight: 800 }}>{CMD_RUN.slice(0, t2)}</span>
              </div>
            )}

            {frame >= 220 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
                <div style={{ color: CYBER.amber, fontSize: 19, fontWeight: 800 }}>
                  === Setup AutoClip Local Studio untuk Termux ===
                </div>
                {PACKAGES.map((pkg) => {
                  const pct = Math.round(
                    interpolate(frame, [pkg.start, pkg.end], [0, 100], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    })
                  );
                  const done = pct >= 100;
                  return (
                    <div key={pkg.name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}>
                        <span style={{ color: done ? CYBER.emerald : '#E2E8F0', fontWeight: 700 }}>
                          {done ? '✓' : '⏳'} Installing {pkg.name}
                        </span>
                        <span style={{ color: done ? CYBER.emerald : CYBER.cyan }}>{pct}%</span>
                      </div>
                      <div
                        style={{
                          height: 10,
                          borderRadius: 999,
                          backgroundColor: 'rgba(148, 163, 184, 0.2)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: done
                              ? CYBER.emerald
                              : `linear-gradient(90deg, ${CYBER.cyan}, ${CYBER.violet})`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {frame >= 535 && (
              <div
                style={{
                  marginTop: 'auto',
                  padding: '14px 18px',
                  borderRadius: 10,
                  backgroundColor: 'rgba(52, 211, 153, 0.16)',
                  border: `1.5px solid ${CYBER.emerald}`,
                  color: CYBER.emerald,
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                ✓ Setup selesai! Sekarang ketik: npm start
              </div>
            )}
          </GlassTerminal>

          {/* Right: Info for PC users */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <GlassCard style={{ padding: 26 }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900, color: CYBER.emerald, marginBottom: 10 }}>
                📱 Kenapa Pakai setup-termux.sh?
              </div>
              <div style={{ fontSize: 20, color: '#CBD5E1', lineHeight: 1.5 }}>
                Kamu tidak perlu ketik satu per satu. Sekali jalan, Termux langsung menyiapkan <b>Node.js, FFmpeg, yt-dlp, dan Font Pro</b>!
              </div>
            </GlassCard>

            <GlassCard glowColor={frame >= 550 ? CYBER.violet : undefined} style={{ padding: 26, flex: 1 }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900, color: CYBER.violet, marginBottom: 10 }}>
                💻 Pengguna PC / Laptop?
              </div>
              <div style={{ fontSize: 20, color: '#E2E8F0', lineHeight: 1.5 }}>
                Langsung <b>lewati</b> langkah <code style={{ color: CYBER.cyan }}>setup-termux.sh</code> ini!
                <br /><br />
                Karena AutoClip-Studio punya <b>0 dependensi npm</b>, kamu bahkan <b>tidak perlu menjalankan npm install</b>. Langsung lanjut ke <code style={{ color: CYBER.emerald }}>npm start</code>!
              </div>
            </GlassCard>
          </div>
        </div>
      </div>

      <GuidedCursor
        x={cursorX}
        y={cursorY}
        clicking={isClick}
        clickAge={clickAge}
        label={cursorLabel}
      />
    </CyberBackdrop>
  );
};
