import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn, SceneHeader } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const STEPS = [
  {
    cmd: 'git clone https://github.com/RafaellCodee/autoclip-studio.git',
    out: "Cloning into 'autoclip-studio'... done.",
    startFrame: 20,
    typeDuration: 75,
    label: '1. Clone Repository GitHub',
    note: 'Ambil source code resmi langsung dari GitHub',
  },
  {
    cmd: 'cd autoclip-studio',
    out: '',
    startFrame: 115,
    typeDuration: 30,
    label: '2. Masuk ke Folder Project',
    note: 'Arahkan terminal ke direktori autoclip-studio',
  },
  {
    cmd: 'chmod +x setup-termux.sh && ./setup-termux.sh',
    out: '✓ Node.js, FFmpeg, yt-dlp & Font Pro siap!',
    startFrame: 165,
    typeDuration: 75,
    label: '3. Install Dependensi (Khusus Termux HP)',
    note: 'Di PC: cukup pastikan Node.js, FFmpeg & yt-dlp terpasang',
  },
  {
    cmd: 'npm start',
    out: 'AutoClip Local Studio berjalan!\nBuka di browser: http://localhost:3000',
    startFrame: 270,
    typeDuration: 35,
    label: '4. Jalankan Server & Buka Browser',
    note: 'Akses http://localhost:3000 di Chrome HP / PC!',
  },
];

export const Scene6SetupGuide: React.FC = () => {
  const frame = useCurrentFrame();

  const serverReady = frame >= 335;

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div style={{ padding: '44px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <SceneHeader
          stepNum="SETUP"
          stepColor={COLORS.lime}
          label="INSTALASI SUPER MUDAH • 0 DEPENDENSI NPM"
          title="Dari git clone Sampai Running Dalam 1 Menit!"
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.25fr 0.75fr',
            gap: 32,
            flex: 1,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Neobrutalist Terminal Window */}
          <NeoCard
            bg={COLORS.dark}
            shadowOffset={10}
            borderWidth={4}
            style={{
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Terminal Title Bar */}
            <div
              style={{
                backgroundColor: COLORS.yellow,
                borderBottom: `4px solid ${COLORS.ink}`,
                padding: '12px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ width: 18, height: 18, borderRadius: '50%', backgroundColor: COLORS.danger, border: `2.5px solid ${COLORS.ink}` }} />
                <div style={{ width: 18, height: 18, borderRadius: '50%', backgroundColor: COLORS.lime, border: `2.5px solid ${COLORS.ink}` }} />
                <div style={{ width: 18, height: 18, borderRadius: '50%', backgroundColor: COLORS.cyan, border: `2.5px solid ${COLORS.ink}` }} />
              </div>
              <span style={{ fontFamily: FONTS.mono, fontSize: 18, fontWeight: 900, color: COLORS.ink }}>
                TERMINAL — TERMUX / WINDOWS / LINUX
              </span>
              <span style={{ fontFamily: FONTS.mono, fontSize: 15, fontWeight: 800, color: COLORS.ink }}>
                bash
              </span>
            </div>

            {/* Terminal Body */}
            <div
              style={{
                padding: '28px 30px',
                fontFamily: FONTS.mono,
                fontSize: 23,
                lineHeight: 1.55,
                color: '#F1F5F2',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                flex: 1,
              }}
            >
              {STEPS.map((s, idx) => {
                if (frame < s.startFrame) return null;
                const chars = Math.floor(
                  interpolate(frame, [s.startFrame, s.startFrame + s.typeDuration], [0, s.cmd.length], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  })
                );
                const doneTyping = frame >= s.startFrame + s.typeDuration + 10;
                const isLastTyping =
                  frame >= s.startFrame &&
                  (idx === STEPS.length - 1 || frame < STEPS[idx + 1].startFrame);

                return (
                  <div key={idx}>
                    <div>
                      <span style={{ color: COLORS.lime, fontWeight: 900 }}>$ </span>
                      <span style={{ color: '#FFFFFF', fontWeight: 700 }}>
                        {s.cmd.slice(0, chars)}
                      </span>
                      {isLastTyping && !doneTyping && frame % 14 < 7 && (
                        <span style={{ backgroundColor: COLORS.lime, color: COLORS.ink, marginLeft: 3 }}>
                          &nbsp;
                        </span>
                      )}
                    </div>
                    {doneTyping && s.out && (
                      <div
                        style={{
                          marginTop: 6,
                          color: idx === 3 ? COLORS.lime : COLORS.cyan,
                          fontSize: 20,
                          whiteSpace: 'pre-line',
                          paddingLeft: 20,
                          borderLeft: idx === 3 ? `4px solid ${COLORS.lime}` : 'none',
                        }}
                      >
                        {s.out}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Browser Ready Banner */}
              {serverReady && (
                <PopIn delay={335} fromY={20} style={{ marginTop: 'auto' }}>
                  <div
                    style={{
                      backgroundColor: COLORS.lime,
                      color: COLORS.ink,
                      border: `3.5px solid ${COLORS.panel}`,
                      borderRadius: 6,
                      padding: '16px 22px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: FONTS.mono, fontSize: 16, fontWeight: 900 }}>
                        🌐 BUKA DI BROWSER HP / PC:
                      </div>
                      <div style={{ fontFamily: FONTS.mono, fontSize: 28, fontWeight: 900 }}>
                        http://localhost:3000
                      </div>
                    </div>
                    <NeoBadge bg={COLORS.ink} color={COLORS.lime} style={{ fontSize: 20 }}>
                      ONLINE ✓
                    </NeoBadge>
                  </div>
                </PopIn>
              )}
            </div>
          </NeoCard>

          {/* Right: Live Step Checklist */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {STEPS.map((s, idx) => {
              const active = frame >= s.startFrame;
              const completed = frame >= s.startFrame + s.typeDuration + 10;
              return (
                <NeoCard
                  key={idx}
                  bg={completed ? COLORS.lime : active ? COLORS.yellow : COLORS.panel}
                  shadowOffset={active ? 7 : 4}
                  borderWidth={3.5}
                  style={{
                    padding: '20px 22px',
                    opacity: active ? 1 : 0.65,
                    transition: 'background-color 0.2s',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 900 }}>
                      {s.label}
                    </span>
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 18,
                        fontWeight: 900,
                        backgroundColor: COLORS.ink,
                        color: completed ? COLORS.lime : COLORS.panel,
                        padding: '2px 10px',
                        borderRadius: 4,
                      }}
                    >
                      {completed ? '✓ OK' : active ? '...' : 'WAIT'}
                    </span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: COLORS.ink }}>{s.note}</div>
                </NeoCard>
              );
            })}

            <PopIn delay={380}>
              <NeoCard bg={COLORS.cyan} shadowOffset={6} borderWidth={3.5} style={{ padding: '16px 20px' }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 21, fontWeight: 900 }}>
                  💡 Mau update versi terbaru? Cukup ketik <code style={{ fontFamily: FONTS.mono }}>git pull</code>!
                </div>
              </NeoCard>
            </PopIn>
          </div>
        </div>
      </div>
    </DotGridCanvas>
  );
};
