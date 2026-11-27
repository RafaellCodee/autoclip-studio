import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn, SceneHeader } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const KARAOKE_PHRASES = [
  { normal: 'semua ', highlight: 'otomatis.' },
  { normal: 'subtitle ', highlight: 'karaoke!' },
  { normal: 'langsung ', highlight: 'viral!' },
  { normal: 'cuma 1 ', highlight: 'klik.' },
];

export const Scene5SubsBrandAI: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phraseIdx = Math.floor(frame / 90) % KARAOKE_PHRASES.length;
  const localFrame = frame % 90;
  const popScale = spring({
    frame: localFrame,
    fps,
    config: { damping: 10, stiffness: 220 },
  });

  const phrase = KARAOKE_PHRASES[phraseIdx];
  const highlightColors = [COLORS.lime, COLORS.yellow, COLORS.cyan, COLORS.pink];
  const activeColor = highlightColors[phraseIdx];

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div style={{ padding: '44px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <SceneHeader
          stepNum="TAB 03–05"
          stepColor={COLORS.cyan}
          label="SUBTITLE KARAOKE • BRANDING • AUDIO & AI"
          title="Subtitle Estetik, Watermark Logo & Asisten AI"
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '0.78fr 1.22fr',
            gap: 34,
            flex: 1,
            alignItems: 'center',
          }}
        >
          {/* Left: Live Karaoke + Title Card + Watermark Phone Preview */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <NeoCard bg={COLORS.panel} shadowOffset={10} borderWidth={4} style={{ padding: 18, width: 410 }}>
              <div
                style={{
                  width: '100%',
                  height: 640,
                  background: 'linear-gradient(180deg, #171D1A 0%, #0A0D0B 100%)',
                  border: `4px solid ${COLORS.ink}`,
                  borderRadius: 6,
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: '28px 22px',
                }}
              >
                {/* Top Acid-Tag Title Card */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span
                    style={{
                      alignSelf: 'flex-start',
                      backgroundColor: activeColor,
                      color: COLORS.ink,
                      fontFamily: FONTS.mono,
                      fontSize: 16,
                      fontWeight: 900,
                      padding: '4px 12px',
                      borderRadius: 4,
                    }}
                  >
                    #VIRAL PEAK ★ 9
                  </span>
                  <div
                    style={{
                      fontFamily: FONTS.impact,
                      fontSize: 30,
                      fontWeight: 900,
                      color: '#FFFFFF',
                      lineHeight: 1.15,
                      textShadow: '0 4px 12px rgba(0,0,0,0.9)',
                    }}
                  >
                    RAHASIA CLIPPER BIKIN{' '}
                    <span style={{ color: activeColor }}>10 KLIP / HARI</span>
                  </div>
                </div>

                {/* Center Karaoke Subtitle Animation */}
                <div
                  style={{
                    textAlign: 'center',
                    transform: `scale(${interpolate(popScale, [0, 1], [0.85, 1.05])})`,
                    marginTop: 120,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONTS.impact,
                      fontSize: 44,
                      fontWeight: 900,
                      color: '#FFFFFF',
                      textShadow: '3px 3px 0 #000, -2px -2px 0 #000',
                    }}
                  >
                    {phrase.normal}
                  </span>
                  <span
                    style={{
                      fontFamily: FONTS.serifItalic,
                      fontStyle: 'italic',
                      fontSize: 52,
                      fontWeight: 700,
                      color: activeColor,
                      textShadow: '3px 3px 0 #000, -2px -2px 0 #000',
                    }}
                  >
                    {phrase.highlight}
                  </span>
                </div>

                {/* Bottom Watermark */}
                <div style={{ textAlign: 'center', opacity: 0.9 }}>
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 20,
                      fontWeight: 900,
                      color: '#FFFFFF',
                    }}
                  >
                    @channel_kamu
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#CBD5E1' }}>
                    Jangan lupa follow &amp; share
                  </div>
                </div>
              </div>
            </NeoCard>
          </div>

          {/* Right: 3 Feature Cards (Subtitle, Brand, Audio & AI) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <PopIn delay={20}>
              <NeoCard bg={COLORS.cyan} shadowOffset={8} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 900 }}>
                    03 • Mesin Subtitle Karaoke (.ass)
                  </span>
                  <NeoBadge bg={COLORS.panel} style={{ fontSize: 16, padding: '4px 12px' }}>
                    17 BAHASA + AUTO
                  </NeoBadge>
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.38 }}>
                  Tipografi <b>Montserrat ExtraBold + Playfair Italic</b> otomatis per kata, kontrol ukuran &amp; posisi, efek animasi pop, plus <b>Edit Transkrip Manual</b> langsung di browser!
                </div>
              </NeoCard>
            </PopIn>

            <PopIn delay={110}>
              <NeoCard bg={COLORS.pink} shadowOffset={8} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 900 }}>
                    04 • Judul Viral &amp; Watermark Logo PNG
                  </span>
                  <NeoBadge bg={COLORS.panel} style={{ fontSize: 16, padding: '4px 12px' }}>
                    5 GAYA JUDUL
                  </NeoBadge>
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.38 }}>
                  Tambahkan judul hook otomatis (fade-out 3.5s / 5s), garis progres atas, bayangan vignette, serta <b>Logo PNG Transparan + 2 baris watermark</b> dengan atur opacity &amp; posisi.
                </div>
              </NeoCard>
            </PopIn>

            <PopIn delay={200}>
              <NeoCard bg={COLORS.purple} shadowOffset={8} borderWidth={4} style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 900 }}>
                    05 • Audio Mastering, BGM &amp; Asisten AI
                  </span>
                  <NeoBadge bg={COLORS.panel} style={{ fontSize: 16, padding: '4px 12px' }}>
                    GEMINI / OLLAMA
                  </NeoBadge>
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.38 }}>
                  Perjelas vokal otomatis (Compressor + Loudnorm), mix lagu <b>BGM MP3</b> dari HP, dan generate <b>Judul, Hook Pembuka &amp; Caption Hashtag</b> pakai Google Gemini (Gratis) atau Ollama Lokal!
                </div>
              </NeoCard>
            </PopIn>
          </div>
        </div>
      </div>
    </DotGridCanvas>
  );
};
