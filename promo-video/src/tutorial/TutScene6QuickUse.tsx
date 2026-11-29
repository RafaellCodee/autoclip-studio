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

export const TutScene6QuickUse: React.FC = () => {
  const frame = useCurrentFrame();

  // Stage 0 (0..220): Paste link & Click Cari Momen
  // Stage 1 (220..440): Click Tab 02 Layout & Select Ikuti Wajah
  // Stage 2 (440..680): Click Buat 1 Klip Sekarang -> Progress 100% -> Simpan Galeri
  // Stage 3 (680..855): Show git pull update tip
  const activeTab = frame < 240 ? 0 : frame < 590 ? 1 : 5;
  const renderPct = Math.round(
    interpolate(frame, [470, 585], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  const cursorX = interpolate(
    frame,
    [20, 110, 210, 255, 345, 430, 465, 595, 635, 700, 745],
    [400, 990, 990, 355, 440, 440, 1465, 1465, 520, 520, 960],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const cursorY = interpolate(
    frame,
    [20, 110, 210, 255, 345, 430, 465, 595, 635, 700, 745],
    [820, 470, 470, 340, 535, 535, 705, 705, 625, 625, 905],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const clickFrames = [112, 255, 348, 465, 635];
  let isClick = false;
  let clickAge = -1;
  for (const cf of clickFrames) {
    if (frame >= cf && frame <= cf + 10) isClick = true;
    if (frame >= cf && frame <= cf + 22) clickAge = frame - cf;
  }

  const cursorLabel =
    frame < 220
      ? 'Klik Cari Momen!'
      : frame < 320
      ? 'Pindah ke Tab 02 Layout'
      : frame < 440
      ? 'Pilih Ikuti Wajah Otomatis'
      : frame < 590
      ? 'Klik Buat 1 Klip Sekarang!'
      : frame < 700
      ? 'Klik Simpan ke Galeri HP!'
      : 'Update kapan saja: git pull';

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={5} />

        <FadeSlide delay={5}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.emerald, fontWeight: 800 }}>
              LANGKAH 05 • DEMO CEPAT PAKAI STUDIO
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 44, fontWeight: 900 }}>
              3 Klik Langsung Jadi Video Viral + Cara Update (<span style={{ color: CYBER.cyan }}>git pull</span>)
            </div>
          </div>
        </FadeSlide>

        {/* Interactive Browser Frame */}
        <GlassCard glowColor={CYBER.cyan} style={{ padding: 26, flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Tab bar inside browser */}
          <div style={{ display: 'flex', gap: 12 }}>
            {[
              { id: 0, label: '01 Sumber & Klip' },
              { id: 1, label: '02 Layout & Video' },
              { id: 2, label: '03 Subtitle' },
              { id: 3, label: '04 Judul & Brand' },
              { id: 4, label: '05 Audio & AI' },
              { id: 5, label: '06 Hasil (1)' },
            ].map((t) => {
              const isOn = activeTab === t.id;
              return (
                <div
                  key={t.id}
                  style={{
                    padding: '10px 18px',
                    borderRadius: 10,
                    backgroundColor: isOn ? CYBER.cyan : 'rgba(30, 41, 59, 0.75)',
                    color: isOn ? '#070B14' : '#CBD5E1',
                    fontFamily: FONTS.display,
                    fontSize: 19,
                    fontWeight: 900,
                    border: `1.5px solid ${isOn ? CYBER.cyan : CYBER.border}`,
                  }}
                >
                  {t.label}
                </div>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.65fr', gap: 26, flex: 1 }}>
            {/* Left Tab Content */}
            <div
              style={{
                backgroundColor: CYBER.terminal,
                borderRadius: 14,
                border: `1.5px solid ${CYBER.border}`,
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              {activeTab === 0 && (
                <>
                  <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900, color: CYBER.cyan }}>
                    1. Tempel Link YouTube &amp; Klik Cari Momen
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div
                      style={{
                        flex: 1,
                        padding: '14px 18px',
                        borderRadius: 10,
                        backgroundColor: 'rgba(30, 41, 59, 0.9)',
                        border: `1.5px solid ${CYBER.cyan}`,
                        fontFamily: FONTS.mono,
                        fontSize: 20,
                      }}
                    >
                      https://youtu.be/podcast-terbaru
                    </div>
                    <div
                      style={{
                        padding: '14px 26px',
                        borderRadius: 10,
                        backgroundColor: frame >= 112 ? CYBER.emerald : CYBER.cyan,
                        color: '#070B14',
                        fontFamily: FONTS.display,
                        fontSize: 20,
                        fontWeight: 900,
                      }}
                    >
                      {frame >= 112 ? '✓ Momen Ditemukan' : 'Cari Momen'}
                    </div>
                  </div>
                  {frame >= 125 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginTop: 10 }}>
                      {['#1 42s ★ 9', '#2 55s ★ 9', '#3 38s ★ 8'].map((c) => (
                        <div
                          key={c}
                          style={{
                            padding: 16,
                            borderRadius: 10,
                            backgroundColor: 'rgba(52, 211, 153, 0.14)',
                            border: `1.5px solid ${CYBER.emerald}`,
                            fontFamily: FONTS.mono,
                            fontSize: 20,
                            fontWeight: 800,
                            color: CYBER.emerald,
                            textAlign: 'center',
                          }}
                        >
                          {c}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === 1 && (
                <>
                  <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900, color: CYBER.amber }}>
                    2. Pilih Gaya Tampilan Video (9 Mode)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
                    {[
                      'Ikuti Wajah Otomatis',
                      'Auto 1 / 2 / Banyak',
                      'Gameplay 4:3 + Cam',
                      'Bar Putih Viral',
                      'Split Podcast',
                      'Utuh + Latar Blur',
                    ].map((name, idx) => {
                      const selected = idx === 0 && frame >= 348;
                      return (
                        <div
                          key={name}
                          style={{
                            padding: '18px 16px',
                            borderRadius: 10,
                            backgroundColor: selected ? 'rgba(52, 211, 153, 0.2)' : 'rgba(30, 41, 59, 0.7)',
                            border: `2px solid ${selected ? CYBER.emerald : CYBER.border}`,
                            fontFamily: FONTS.display,
                            fontSize: 19,
                            fontWeight: 800,
                            color: selected ? CYBER.emerald : '#E2E8F0',
                          }}
                        >
                          {selected ? '✓ ' : ''}
                          {name}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 5 && (
                <>
                  <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900, color: CYBER.emerald }}>
                    ✓ Video Selesai! Langsung Simpan ke Galeri HP
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 20,
                      borderRadius: 12,
                      backgroundColor: 'rgba(52, 211, 153, 0.14)',
                      border: `1.5px solid ${CYBER.emerald}`,
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: FONTS.mono, fontSize: 21, fontWeight: 800 }}>
                        clip_01_viral_peak.mp4 (6.2 MB)
                      </div>
                      <div style={{ fontSize: 18, color: CYBER.muted, marginTop: 4 }}>
                        {frame >= 640
                          ? '✓ Tersimpan di Movies/AutoClip!'
                          : 'Siap upload ke TikTok / Reels / Shorts'}
                      </div>
                    </div>
                    <div
                      style={{
                        padding: '12px 22px',
                        borderRadius: 10,
                        backgroundColor: CYBER.emerald,
                        color: '#070B14',
                        fontFamily: FONTS.display,
                        fontSize: 19,
                        fontWeight: 900,
                      }}
                    >
                      {frame >= 640 ? '✓ Tersimpan!' : 'Simpan ke Galeri HP'}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Right Sticky Preview + Render Action */}
            <div
              style={{
                backgroundColor: CYBER.terminal,
                borderRadius: 14,
                border: `1.5px solid ${CYBER.border}`,
                padding: 22,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ fontFamily: FONTS.mono, fontSize: 16, color: CYBER.cyan, fontWeight: 800 }}>
                LIVE MONITOR • 9:16
              </div>

              <div
                style={{
                  flex: 1,
                  borderRadius: 10,
                  background: 'linear-gradient(160deg, #1E293B, #0F172A)',
                  border: `1.5px solid ${CYBER.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 58 }}>🎬</span>
                <span style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.emerald, fontWeight: 800 }}>
                  {renderPct > 0 && renderPct < 100
                    ? `Rendering ${renderPct}%...`
                    : renderPct >= 100
                    ? '✓ RENDER SELESAI 100%'
                    : 'SIAP RENDER'}
                </span>
                {renderPct > 0 && (
                  <div style={{ width: '80%', height: 10, borderRadius: 999, backgroundColor: '#1E293B', overflow: 'hidden' }}>
                    <div style={{ width: `${renderPct}%`, height: '100%', backgroundColor: CYBER.emerald }} />
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '16px 20px',
                  borderRadius: 12,
                  textAlign: 'center',
                  backgroundColor: frame >= 465 ? CYBER.emerald : CYBER.amber,
                  color: '#070B14',
                  fontFamily: FONTS.display,
                  fontSize: 22,
                  fontWeight: 900,
                }}
              >
                {renderPct > 0 && renderPct < 100
                  ? `Memproses ${renderPct}%...`
                  : 'Buat 1 Klip Sekarang'}
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Bottom Update Tip Banner */}
        <FadeSlide delay={690} fromY={18} style={{ marginTop: 18 }}>
          <GlassCard
            glowColor={CYBER.violet}
            style={{
              padding: '14px 28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontFamily: FONTS.display, fontSize: 23, fontWeight: 800 }}>
              🔄 Tips Update Fitur Baru: Cukup masuk ke folder project lalu ketik:
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 23,
                fontWeight: 900,
                color: CYBER.emerald,
                backgroundColor: CYBER.terminal,
                padding: '6px 18px',
                borderRadius: 8,
                border: `1.5px solid ${CYBER.emerald}`,
              }}
            >
              $ git pull
            </span>
          </GlassCard>
        </FadeSlide>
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
