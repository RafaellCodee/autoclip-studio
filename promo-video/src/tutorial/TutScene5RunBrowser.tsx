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

const CMD_START = 'npm start';
const URL_TEXT = 'http://localhost:3000';

export const TutScene5RunBrowser: React.FC = () => {
  const frame = useCurrentFrame();

  const cmdChars = Math.floor(
    interpolate(frame, [45, 115], [0, CMD_START.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const serverRunning = frame >= 150;

  const urlChars = Math.floor(
    interpolate(frame, [355, 470], [0, URL_TEXT.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const pageLoaded = frame >= 500;

  // Guided cursor: 1) Terminal npm start (30..180), 2) Browser address bar (270..360), 3) Loaded Dashboard (510..650)
  const cursorX = interpolate(frame, [20, 60, 260, 345, 495, 575], [400, 260, 260, 1280, 1280, 1340], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [20, 60, 260, 345, 495, 575], [820, 390, 390, 348, 348, 560], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isClick =
    (frame >= 58 && frame <= 68) ||
    (frame >= 342 && frame <= 354) ||
    (frame >= 492 && frame <= 502);
  const clickAge =
    frame >= 58 && frame <= 80
      ? frame - 58
      : frame >= 342 && frame <= 365
      ? frame - 342
      : frame >= 492 && frame <= 515
      ? frame - 492
      : -1;

  const cursorLabel =
    frame < 250
      ? '1. Ketik npm start lalu Enter'
      : frame < 495
      ? '2. Ketik localhost:3000 di Chrome'
      : '✓ Dashboard Studio Siap Pakai!';

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={4} />

        <FadeSlide delay={5}>
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.cyan, fontWeight: 800 }}>
              LANGKAH 04 • JALANKAN SERVER LOKAL
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 46, fontWeight: 900 }}>
              Jalankan <span style={{ color: CYBER.emerald }}>npm start</span> &amp; Buka di Browser
            </div>
          </div>
        </FadeSlide>

        <div style={{ display: 'grid', gridTemplateColumns: '0.92fr 1.08fr', gap: 30, flex: 1 }}>
          {/* Left: Terminal */}
          <GlassTerminal title="~/autoclip-studio — Server">
            <div>
              <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
              <span style={{ color: '#FFFFFF', fontWeight: 800 }}>{CMD_START.slice(0, cmdChars)}</span>
            </div>

            {serverRunning && (
              <FadeSlide delay={150} fromY={14}>
                <div
                  style={{
                    marginTop: 12,
                    padding: '20px 22px',
                    borderRadius: 12,
                    backgroundColor: 'rgba(52, 211, 153, 0.14)',
                    border: `1.5px solid ${CYBER.emerald}`,
                    color: CYBER.emerald,
                    fontSize: 20,
                    lineHeight: 1.65,
                  }}
                >
                  ====================================<br />
                  &nbsp;&nbsp;AutoClip Local Studio berjalan!<br />
                  &nbsp;&nbsp;Buka di browser: <b style={{ color: '#FFFFFF' }}>http://localhost:3000</b><br />
                  ====================================
                </div>
              </FadeSlide>
            )}

            {serverRunning && (
              <div style={{ marginTop: 'auto', fontSize: 18, color: CYBER.muted, lineHeight: 1.5 }}>
                💡 Biarkan terminal ini tetap terbuka selama kamu menggunakan aplikasi di browser.
              </div>
            )}
          </GlassTerminal>

          {/* Right: Chrome Browser Window */}
          <GlassCard
            glowColor={pageLoaded ? CYBER.emerald : frame >= 300 ? CYBER.cyan : undefined}
            style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
          >
            {/* Browser Top Chrome */}
            <div
              style={{
                padding: '14px 20px',
                backgroundColor: 'rgba(30, 41, 59, 0.92)',
                borderBottom: `1px solid ${CYBER.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#EF4444' }} />
                <div style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
                <div style={{ width: 13, height: 13, borderRadius: '50%', backgroundColor: '#10B981' }} />
              </div>

              {/* Address Bar */}
              <div
                style={{
                  flex: 1,
                  padding: '10px 18px',
                  borderRadius: 999,
                  backgroundColor: CYBER.terminal,
                  border: `1.5px solid ${frame >= 330 ? CYBER.cyan : CYBER.border}`,
                  fontFamily: FONTS.mono,
                  fontSize: 20,
                  color: pageLoaded ? CYBER.emerald : '#FFFFFF',
                  fontWeight: 700,
                }}
              >
                🔒 {urlChars > 0 ? URL_TEXT.slice(0, urlChars) : 'Cari atau ketik URL...'}
              </div>
            </div>

            {/* Browser Viewport */}
            <div
              style={{
                flex: 1,
                backgroundColor: pageLoaded ? '#F4F0E6' : '#0F172A',
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: pageLoaded ? 'flex-start' : 'center',
                alignItems: pageLoaded ? 'stretch' : 'center',
                gap: 16,
              }}
            >
              {!pageLoaded ? (
                <div style={{ textAlign: 'center', color: CYBER.muted, fontSize: 24, fontWeight: 700 }}>
                  {frame >= 355 ? 'Memuat http://localhost:3000...' : 'Buka Chrome di HP / PC kamu'}
                </div>
              ) : (
                <FadeSlide delay={500} fromY={16}>
                  {/* Miniature Authentic AutoClip Neobrutalism UI Preview */}
                  <div
                    style={{
                      backgroundColor: '#FFE600',
                      border: '3px solid #111111',
                      borderRadius: 6,
                      padding: '10px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 14,
                    }}
                  >
                    <span style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 900, color: '#111111' }}>
                      AUTOCLIP <span style={{ backgroundColor: '#111', color: '#C8FF00', padding: '2px 8px', fontSize: 15 }}>STUDIO</span>
                    </span>
                    <span style={{ fontFamily: FONTS.mono, fontSize: 14, fontWeight: 800, color: '#111' }}>
                      CACHE 0.0 MB
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                    {['01 Klip', '02 Layout', '03 Subtitle', '04 Brand', '05 Audio', '06 Hasil'].map((t, i) => (
                      <span
                        key={t}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 4,
                          border: '2.5px solid #111',
                          backgroundColor: i === 0 ? '#C8FF00' : '#FFFFFF',
                          color: '#111',
                          fontFamily: FONTS.display,
                          fontSize: 15,
                          fontWeight: 900,
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      border: '3px solid #111',
                      boxShadow: '5px 5px 0 #111',
                      borderRadius: 6,
                      padding: 20,
                      color: '#111',
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 900, marginBottom: 12 }}>
                      ✓ Berhasil Terhubung ke AutoClip-Studio!
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={{ flex: 1, border: '2px solid #111', padding: '10px 12px', fontFamily: FONTS.mono, fontSize: 16 }}>
                        Tempel link YouTube di sini...
                      </div>
                      <div style={{ backgroundColor: '#C8FF00', border: '2px solid #111', padding: '10px 18px', fontFamily: FONTS.display, fontWeight: 900, fontSize: 16 }}>
                        Cari Momen
                      </div>
                    </div>
                  </div>
                </FadeSlide>
              )}
            </div>
          </GlassCard>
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
