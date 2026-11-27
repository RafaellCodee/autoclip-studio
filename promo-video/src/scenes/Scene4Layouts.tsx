import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn, SceneHeader } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const LAYOUTS = [
  { id: 'face-track', title: 'Ikuti Wajah Otomatis', desc: 'Kamera fokus ke pembicara aktif' },
  { id: 'auto-split', title: 'Auto 1 / 2 / Banyak', desc: '1 org penuh • 2+ org bagi layar' },
  { id: 'gaming-split', title: 'Gameplay 4:3 + Cam', desc: 'Layar game luas + facecam' },
  { id: 'white-bar', title: 'Bar Putih Viral', desc: 'Kotak judul putih di atas video' },
  { id: 'split-screen', title: 'Split Podcast', desc: 'Selalu bagi 2 atas & bawah' },
  { id: 'group-stage', title: 'Grup Ramai (3+)', desc: 'Atas semua • Bawah zoom' },
  { id: 'blur-bg', title: 'Utuh + Latar Blur', desc: 'Video 16:9 tidak dipotong' },
  { id: 'center', title: 'Tengah Statis', desc: 'Potong tengah (paling cepat)' },
  { id: 'manual', title: 'Geser Manual', desc: 'Atur posisi kiri/kanan sendiri' },
];

export const Scene4Layouts: React.FC = () => {
  const frame = useCurrentFrame();

  // Cycle through first 4 showcase modes every ~105 frames
  const activeStage = Math.min(3, Math.floor(frame / 108));
  const activeId = LAYOUTS[activeStage].id;

  const faceBoxX = interpolate(Math.sin(frame / 12), [-1, 1], [24, 54]);

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div style={{ padding: '44px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <SceneHeader
          stepNum="TAB 02"
          stepColor={COLORS.yellow}
          label="FITUR UNGGULAN • MULTI-LAYOUT PINTAR"
          title="9 Mode Tampilan Video + Auto Face Tracking"
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.18fr 0.82fr',
            gap: 34,
            flex: 1,
            alignItems: 'center',
          }}
        >
          {/* Left: 9 Layout Cards Grid + Quality/Color badges */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <NeoCard bg={COLORS.panel} shadowOffset={9} borderWidth={4} style={{ padding: 24 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 18,
                }}
              >
                <span style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 900 }}>
                  Pilih Gaya Framing Video
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {['9:16 Vertikal', '2:3 Game', '1:1 Kotak'].map((r, i) => {
                    const isOn =
                      (activeId === 'gaming-split' && i === 1) ||
                      (activeId !== 'gaming-split' && i === 0);
                    return (
                      <span
                        key={r}
                        style={{
                          padding: '6px 12px',
                          border: `2.5px solid ${COLORS.ink}`,
                          borderRadius: 4,
                          fontFamily: FONTS.mono,
                          fontSize: 16,
                          fontWeight: 900,
                          backgroundColor: isOn ? COLORS.ink : COLORS.surface,
                          color: isOn ? COLORS.lime : COLORS.ink,
                        }}
                      >
                        {r}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
                {LAYOUTS.map((l, idx) => {
                  const isActive = l.id === activeId;
                  return (
                    <PopIn key={l.id} delay={idx * 5} fromY={18}>
                      <div
                        style={{
                          padding: '16px 16px',
                          borderRadius: 6,
                          border: `3px solid ${COLORS.ink}`,
                          backgroundColor: isActive ? COLORS.lime : COLORS.panel,
                          boxShadow: isActive ? `5px 5px 0 ${COLORS.ink}` : `3px 3px 0 ${COLORS.ink}`,
                          transform: isActive ? 'translate(-2px, -2px)' : 'none',
                        }}
                      >
                        <div
                          style={{
                            fontFamily: FONTS.display,
                            fontSize: 20,
                            fontWeight: 900,
                            color: COLORS.ink,
                            marginBottom: 4,
                          }}
                        >
                          {l.title}
                        </div>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            color: isActive ? COLORS.ink : COLORS.muted,
                          }}
                        >
                          {l.desc}
                        </div>
                      </div>
                    </PopIn>
                  );
                })}
              </div>
            </NeoCard>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <NeoBadge bg={COLORS.cyan} style={{ fontSize: 20 }}>
                🎨 6 Filter Color Grading (Crisp HD, Warm, Vivid, Cinema, B&amp;W)
              </NeoBadge>
              <NeoBadge bg={COLORS.purple} style={{ fontSize: 20 }}>
                🚀 720p Cepat (Termux HP) &amp; 1080p Full HD
              </NeoBadge>
            </div>
          </div>

          {/* Right: Live Animated Reference Monitor */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <NeoCard
              bg={COLORS.panel}
              shadowOffset={10}
              borderWidth={4}
              style={{ padding: 20, width: 420 }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                  borderBottom: `3px solid ${COLORS.ink}`,
                  paddingBottom: 10,
                }}
              >
                <span style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 900 }}>
                  LIVE PREVIEW
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 800,
                    backgroundColor: COLORS.yellow,
                    border: `2px solid ${COLORS.ink}`,
                    padding: '3px 10px',
                    borderRadius: 4,
                  }}
                >
                  {LAYOUTS[activeStage].title}
                </span>
              </div>

              {/* Phone Screen Preview */}
              <div
                style={{
                  width: '100%',
                  height: 620,
                  backgroundColor: '#121614',
                  border: `4px solid ${COLORS.ink}`,
                  borderRadius: 6,
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Top Progress Bar */}
                <div style={{ height: 8, width: '100%', backgroundColor: '#2A2F2C' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${((frame % 108) / 108) * 100}%`,
                      backgroundColor: COLORS.lime,
                    }}
                  />
                </div>

                {activeId === 'face-track' && (
                  <div
                    style={{
                      flex: 1,
                      position: 'relative',
                      background: 'linear-gradient(160deg, #1E293B 0%, #0F172A 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* Speaker silhouette + live green tracking box */}
                    <div
                      style={{
                        position: 'absolute',
                        left: `${faceBoxX}%`,
                        top: '22%',
                        width: 150,
                        height: 180,
                        border: `4px solid ${COLORS.lime}`,
                        borderRadius: 8,
                        boxShadow: '0 0 24px rgba(200,255,0,0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div style={{ fontSize: 72 }}>🎙️</div>
                      <span
                        style={{
                          position: 'absolute',
                          top: -30,
                          left: 0,
                          backgroundColor: COLORS.lime,
                          color: COLORS.ink,
                          fontFamily: FONTS.mono,
                          fontSize: 13,
                          fontWeight: 900,
                          padding: '2px 8px',
                        }}
                      >
                        FACE LOCK 10FPS
                      </span>
                    </div>
                  </div>
                )}

                {activeId === 'auto-split' && (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div
                      style={{
                        flex: 1,
                        background: 'linear-gradient(135deg, #312E81, #1E1B4B)',
                        borderBottom: `4px solid ${COLORS.lime}`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 64 }}>🗣️</span>
                      <span style={{ fontFamily: FONTS.mono, color: COLORS.lime, fontWeight: 900, fontSize: 18 }}>
                        PEMBICARA A (ATAS)
                      </span>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        background: 'linear-gradient(135deg, #064E3B, #022C22)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 64 }}>🎧</span>
                      <span style={{ fontFamily: FONTS.mono, color: COLORS.cyan, fontWeight: 900, fontSize: 18 }}>
                        PEMBICARA B (BAWAH)
                      </span>
                    </div>
                  </div>
                )}

                {activeId === 'gaming-split' && (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div
                      style={{
                        height: '38%',
                        background: 'linear-gradient(135deg, #701A75, #3B0764)',
                        borderBottom: `4px solid ${COLORS.yellow}`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span style={{ fontSize: 54 }}>😎</span>
                      <span style={{ fontFamily: FONTS.mono, color: COLORS.yellow, fontWeight: 900, fontSize: 16 }}>
                        AUTO FACECAM STREAMER
                      </span>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        background: 'linear-gradient(135deg, #0F172A, #1E3A8A)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10,
                      }}
                    >
                      <span style={{ fontSize: 72 }}>🎮</span>
                      <span style={{ fontFamily: FONTS.mono, color: COLORS.lime, fontWeight: 900, fontSize: 19 }}>
                        GAMEPLAY 4:3 LUAS
                      </span>
                    </div>
                  </div>
                )}

                {activeId === 'white-bar' && (
                  <div
                    style={{
                      flex: 1,
                      backgroundColor: '#000',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#F5F6F8',
                        padding: '22px 16px',
                        textAlign: 'center',
                        fontFamily: FONTS.impact,
                        fontSize: 28,
                        fontWeight: 900,
                        color: COLORS.ink,
                        borderTop: `3px solid ${COLORS.ink}`,
                        borderBottom: `3px solid ${COLORS.ink}`,
                      }}
                    >
                      MOMEN PALING PECAH DI PODCAST INI!
                    </div>
                    <div
                      style={{
                        height: 240,
                        background: 'linear-gradient(135deg, #1F2937, #111827)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 64,
                      }}
                    >
                      🎬
                    </div>
                  </div>
                )}
              </div>
            </NeoCard>
          </div>
        </div>
      </div>
    </DotGridCanvas>
  );
};
