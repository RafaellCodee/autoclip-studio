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

const CMD1 = 'pkg install git -y';
const CMD2 = 'git clone https://github.com/RafaellCodee/autoclip-studio.git';
const CMD3 = 'cd autoclip-studio';

export const TutScene3Clone: React.FC = () => {
  const frame = useCurrentFrame();

  const t1 = Math.floor(interpolate(frame, [75, 135], [0, CMD1.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const t2 = Math.floor(interpolate(frame, [205, 360], [0, CMD2.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const t3 = Math.floor(interpolate(frame, [450, 520], [0, CMD3.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  const cursorX = interpolate(frame, [20, 70, 195, 210, 435, 460], [1500, 320, 320, 1480, 1480, 340], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [20, 70, 195, 210, 435, 460], [840, 395, 395, 535, 535, 690], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isClick = (frame >= 70 && frame <= 80) || (frame >= 205 && frame <= 216) || (frame >= 455 && frame <= 466);
  const clickAge =
    frame >= 70 && frame <= 95
      ? frame - 70
      : frame >= 205 && frame <= 230
      ? frame - 205
      : frame >= 455 && frame <= 480
      ? frame - 455
      : -1;

  const cursorLabel =
    frame < 195
      ? '1. Install Git (jika di Termux belum ada)'
      : frame < 435
      ? '2. Paste perintah git clone ini!'
      : '3. Masuk ke folder autoclip-studio';

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={2} />

        <FadeSlide delay={5}>
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.cyan, fontWeight: 800 }}>
              LANGKAH 02 • AMBIL SOURCE CODE DARI GITHUB
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 46, fontWeight: 900 }}>
              Clone Repository &amp; Masuk ke Folder Project
            </div>
          </div>
        </FadeSlide>

        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.65fr', gap: 30, flex: 1 }}>
          <GlassTerminal title="Termux / Command Prompt / Bash">
            {/* Step 1: pkg install git */}
            <div>
              <div style={{ color: CYBER.muted, fontSize: 17, marginBottom: 4 }}>
                # Khusus Termux (lewati jika git sudah terpasang):
              </div>
              <div>
                <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
                <span style={{ color: '#FFFFFF', fontWeight: 700 }}>{CMD1.slice(0, t1)}</span>
              </div>
              {frame >= 150 && (
                <div style={{ color: CYBER.emerald, fontSize: 18, marginTop: 4 }}>
                  ✓ git is ready (version 2.x)
                </div>
              )}
            </div>

            {/* Step 2: git clone */}
            {frame >= 195 && (
              <div>
                <div style={{ color: CYBER.muted, fontSize: 17, marginBottom: 4 }}>
                  # Unduh project AutoClip-Studio dari GitHub:
                </div>
                <div>
                  <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
                  <span style={{ color: CYBER.cyan, fontWeight: 800 }}>{CMD2.slice(0, t2)}</span>
                </div>
                {frame >= 380 && (
                  <div style={{ color: '#CBD5E1', fontSize: 18, marginTop: 6, paddingLeft: 18, borderLeft: `3px solid ${CYBER.cyan}` }}>
                    Cloning into &apos;autoclip-studio&apos;...<br />
                    Receiving objects: 100% (done).
                  </div>
                )}
              </div>
            )}

            {/* Step 3: cd autoclip-studio */}
            {frame >= 445 && (
              <div>
                <div style={{ color: CYBER.muted, fontSize: 17, marginBottom: 4 }}>
                  # Masuk ke dalam folder hasil clone:
                </div>
                <div>
                  <span style={{ color: CYBER.emerald, fontWeight: 900 }}>$ </span>
                  <span style={{ color: CYBER.amber, fontWeight: 800 }}>{CMD3.slice(0, t3)}</span>
                </div>
                {frame >= 540 && (
                  <div style={{ color: CYBER.emerald, fontSize: 19, marginTop: 6 }}>
                    ~/autoclip-studio $ ✓ Siap ke langkah Setup!
                  </div>
                )}
              </div>
            )}
          </GlassTerminal>

          {/* Right: Quick Copy Cheatsheet */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <GlassCard glowColor={frame >= 195 && frame < 445 ? CYBER.cyan : undefined} style={{ padding: 24 }}>
              <div style={{ fontFamily: FONTS.mono, fontSize: 16, color: CYBER.cyan, fontWeight: 800, marginBottom: 8 }}>
                LINK REPOSITORY RESMI
              </div>
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 18,
                  color: '#FFFFFF',
                  backgroundColor: CYBER.terminal,
                  padding: '14px 16px',
                  borderRadius: 10,
                  border: `1px solid ${CYBER.border}`,
                  wordBreak: 'break-all',
                }}
              >
                https://github.com/RafaellCodee/autoclip-studio.git
              </div>
            </GlassCard>

            <GlassCard style={{ padding: 24 }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 900, marginBottom: 10, color: CYBER.emerald }}>
                📁 Isi Folder Setelah Clone
              </div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: '#CBD5E1', lineHeight: 1.7 }}>
                • <span style={{ color: CYBER.cyan }}>server.js</span> (Server utama)<br />
                • <span style={{ color: CYBER.emerald }}>setup-termux.sh</span> (Auto-setup HP)<br />
                • <span style={{ color: CYBER.amber }}>public/</span> (UI Neobrutalism)<br />
                • <span style={{ color: CYBER.violet }}>src/</span> (Engine FFmpeg &amp; AI)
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
