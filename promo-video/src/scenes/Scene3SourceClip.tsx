import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import {
  DotGridCanvas,
  NeoBadge,
  NeoCard,
  PointerCursor,
  PopIn,
  SceneHeader,
} from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const SAMPLE_URL = 'https://youtu.be/podcast-seru-1jam';

const HEATMAP_BARS = [
  18, 22, 16, 28, 35, 55, 86, 95, 78, 45, 30, 24, 20, 32, 48, 72, 92, 85, 60,
  36, 25, 19, 28, 42, 64, 88, 70, 44, 30, 22,
];

const CLIPS = [
  { num: '#1', dur: '42s', cat: '#VIRAL PEAK', star: '★ 9', active: true, delay: 170 },
  { num: '#2', dur: '58s', cat: '#STORY ARC', star: '★ 9', active: true, delay: 195 },
  { num: '#3', dur: '35s', cat: '#CONTROVERSIAL', star: '★ 8', active: true, delay: 220 },
  { num: '#4', dur: '49s', cat: '#HIGHLIGHT', star: '★ 8', active: false, delay: 245 },
];

export const Scene3SourceClip: React.FC = () => {
  const frame = useCurrentFrame();

  // Typing URL from frame 25 to 95
  const typedChars = Math.floor(
    interpolate(frame, [25, 95], [0, SAMPLE_URL.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const typedUrl = SAMPLE_URL.slice(0, typedChars);

  // Cursor moves to "Cari Momen" button around frame 100-130 and clicks at 132
  const cursorX = interpolate(frame, [95, 128, 280, 330], [720, 1085, 1085, 520], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [95, 128, 280, 330], [520, 345, 345, 740], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const isClicking = (frame >= 130 && frame <= 142) || (frame >= 332 && frame <= 344);
  const searched = frame >= 145;

  // Heatmap selection window slides smoothly to peak
  const selLeftPct = interpolate(frame, [155, 210, 335, 375], [8, 17, 17, 48], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div style={{ padding: '44px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <SceneHeader
          stepNum="TAB 01"
          stepColor={COLORS.lime}
          label="CARA PENGGUNAAN • LANGKAH 1"
          title="Tempel Link YouTube & Cari Momen Viral Otomatis"
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.35fr 0.65fr',
            gap: 32,
            flex: 1,
            alignItems: 'stretch',
            position: 'relative',
          }}
        >
          {/* Left: Mockup AutoClip Studio Tab 01 */}
          <NeoCard
            bg={COLORS.panel}
            shadowOffset={10}
            borderWidth={4}
            style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            {/* Mini Tab Bar */}
            <div style={{ display: 'flex', gap: 10 }}>
              {[
                { n: '01', t: 'Sumber & Klip', active: true },
                { n: '02', t: 'Layout & Video', active: false },
                { n: '03', t: 'Subtitle', active: false },
                { n: '04', t: 'Brand', active: false },
                { n: '05', t: 'Audio & AI', active: false },
                { n: '06', t: 'Hasil', active: false },
              ].map((tab) => (
                <div
                  key={tab.n}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 5,
                    border: `3px solid ${COLORS.ink}`,
                    backgroundColor: tab.active ? COLORS.lime : COLORS.panel,
                    boxShadow: tab.active ? `4px 4px 0 ${COLORS.ink}` : `2px 2px 0 ${COLORS.ink}`,
                    fontFamily: FONTS.display,
                    fontSize: 17,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      backgroundColor: COLORS.ink,
                      color: tab.active ? COLORS.lime : COLORS.panel,
                      fontFamily: FONTS.mono,
                      fontSize: 13,
                      padding: '1px 5px',
                      borderRadius: 2,
                    }}
                  >
                    {tab.n}
                  </span>
                  {tab.t}
                </div>
              ))}
            </div>

            {/* URL Input + Button */}
            <div style={{ display: 'flex', gap: 14 }}>
              <div
                style={{
                  flex: 1,
                  padding: '16px 20px',
                  border: `3.5px solid ${COLORS.ink}`,
                  borderRadius: 6,
                  backgroundColor: '#FFFDE7',
                  boxShadow: `4px 4px 0 ${COLORS.ink}`,
                  fontFamily: FONTS.mono,
                  fontSize: 23,
                  fontWeight: 700,
                  color: COLORS.ink,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {typedUrl || 'Tempel link YouTube di sini...'}
                {frame < 120 && frame % 16 < 8 && (
                  <span style={{ color: COLORS.ink, marginLeft: 2 }}>|</span>
                )}
              </div>
              <div
                style={{
                  padding: '16px 28px',
                  border: `3.5px solid ${COLORS.ink}`,
                  borderRadius: 6,
                  backgroundColor: isClicking ? COLORS.yellow : COLORS.lime,
                  boxShadow: isClicking ? `1px 1px 0 ${COLORS.ink}` : `5px 5px 0 ${COLORS.ink}`,
                  transform: isClicking ? 'translate(3px, 3px)' : 'none',
                  fontFamily: FONTS.display,
                  fontSize: 24,
                  fontWeight: 900,
                  whiteSpace: 'nowrap',
                }}
              >
                Cari Momen
              </div>
            </div>

            {/* Filmstrip Cards (Appear after click) */}
            <div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 20,
                  fontWeight: 900,
                  marginBottom: 12,
                  color: COLORS.ink,
                }}
              >
                {searched
                  ? '✓ Rekomendasi Momen Menarik (Heatmap Hill-Climbing):'
                  : 'Menunggu link YouTube atau Upload Video dari HP...'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
                {searched &&
                  CLIPS.map((c) => (
                    <PopIn key={c.num} delay={c.delay} fromY={25}>
                      <div
                        style={{
                          padding: '14px 16px',
                          border: `3px solid ${COLORS.ink}`,
                          borderRadius: 6,
                          backgroundColor: c.active ? COLORS.lime : COLORS.panel,
                          boxShadow: `4px 4px 0 ${COLORS.ink}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontFamily: FONTS.mono,
                            fontWeight: 900,
                            fontSize: 18,
                          }}
                        >
                          <span>{c.num}</span>
                          <span
                            style={{
                              backgroundColor: COLORS.ink,
                              color: COLORS.panel,
                              padding: '1px 7px',
                              borderRadius: 3,
                            }}
                          >
                            {c.dur}
                          </span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontFamily: FONTS.mono,
                            fontWeight: 800,
                            fontSize: 14,
                          }}
                        >
                          <span>{c.cat}</span>
                          <span>{c.star}</span>
                        </div>
                      </div>
                    </PopIn>
                  ))}
              </div>
            </div>

            {/* Interactive Heatmap Timeline */}
            <div
              style={{
                marginTop: 'auto',
                backgroundColor: COLORS.surface,
                border: `3px solid ${COLORS.ink}`,
                borderRadius: 6,
                padding: 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 10,
                  fontFamily: FONTS.display,
                  fontSize: 19,
                  fontWeight: 900,
                }}
              >
                <span>Grafik Most Replayed YouTube (Geser untuk atur titik potong)</span>
                <span style={{ fontFamily: FONTS.mono }}>15s • 30s • 45s • 60s</span>
              </div>

              <div
                style={{
                  height: 110,
                  backgroundColor: COLORS.ink,
                  border: `3px solid ${COLORS.ink}`,
                  borderRadius: 4,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'flex-end',
                  padding: '0 8px',
                  gap: 6,
                  overflow: 'hidden',
                }}
              >
                {HEATMAP_BARS.map((h, idx) => {
                  const barScale = searched
                    ? interpolate(frame, [150 + idx * 1.5, 165 + idx * 1.5], [0.1, 1], {
                        extrapolateLeft: 'clamp',
                        extrapolateRight: 'clamp',
                      })
                    : 0.15;
                  return (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        height: `${h * barScale}%`,
                        backgroundColor: 'rgba(200, 255, 0, 0.55)',
                        borderRadius: '2px 2px 0 0',
                      }}
                    />
                  );
                })}

                {/* Active Crop Window */}
                {searched && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${selLeftPct}%`,
                      width: '22%',
                      top: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(200, 255, 0, 0.22)',
                      borderLeft: `6px solid ${COLORS.lime}`,
                      borderRight: `6px solid ${COLORS.lime}`,
                      borderTop: `3px solid ${COLORS.lime}`,
                      borderBottom: `3px solid ${COLORS.lime}`,
                    }}
                  />
                )}
              </div>
            </div>
          </NeoCard>

          {/* Right: Feature Callouts */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <PopIn delay={60}>
              <NeoCard bg={COLORS.yellow} shadowOffset={7} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
                  🔥 Auto-Detect Momen Viral
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, color: COLORS.ink, lineHeight: 1.35 }}>
                  Membaca grafik Most Replayed YouTube &amp; otomatis memilih bagian paling ramai ditonton.
                </div>
              </NeoCard>
            </PopIn>

            <PopIn delay={150}>
              <NeoCard bg={COLORS.cyan} shadowOffset={7} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
                  ✂️ Smart Cut Pas Kalimat
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, color: COLORS.ink, lineHeight: 1.35 }}>
                  Potongan otomatis pas di awal &amp; akhir kalimat — tidak terpotong di tengah kata!
                </div>
              </NeoCard>
            </PopIn>

            <PopIn delay={230}>
              <NeoCard bg={COLORS.lime} shadowOffset={7} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
                  ⚡ Batch Hingga 15 Klip
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, color: COLORS.ink, lineHeight: 1.35 }}>
                  Bisa render banyak klip sekaligus + hemat kuota lewat Partial Download &amp; Cache lokal.
                </div>
              </NeoCard>
            </PopIn>

            <PopIn delay={310}>
              <NeoBadge bg={COLORS.panel} style={{ fontSize: 21, justifyContent: 'center', width: '100%' }}>
                📱 Juga dukung Upload Video MP4 dari Galeri HP!
              </NeoBadge>
            </PopIn>
          </div>
        </div>
      </div>

      {frame >= 95 && frame <= 360 && (
        <PointerCursor x={cursorX} y={cursorY} clicking={isClicking} />
      )}
    </DotGridCanvas>
  );
};
