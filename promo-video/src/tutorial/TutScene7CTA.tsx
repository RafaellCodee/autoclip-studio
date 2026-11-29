import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONTS } from '../theme';
import {
  CYBER,
  CyberBackdrop,
  FadeSlide,
  GlassCard,
  GuidedCursor,
  TutorialStepper,
} from './CyberPrimitives';

const STAR_SPARKS = [
  { angle: -150, dist: 150, color: CYBER.amber },
  { angle: -105, dist: 165, color: CYBER.cyan },
  { angle: -55, dist: 155, color: CYBER.emerald },
  { angle: -10, dist: 145, color: CYBER.violet },
  { angle: 40, dist: 140, color: CYBER.amber },
  { angle: 140, dist: 150, color: CYBER.cyan },
];

export const TutScene7CTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cursorX = interpolate(frame, [70, 175], [1560, 1345], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [70, 175], [840, 565], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isClick = frame >= 180 && frame <= 194;
  const clickAge = frame >= 180 && frame <= 205 ? frame - 180 : -1;
  const starred = frame >= 186;

  const burst = spring({
    frame: Math.max(0, frame - 186),
    fps,
    config: { damping: 12, stiffness: 170 },
  });

  return (
    <CyberBackdrop>
      <div style={{ padding: '38px 72px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <TutorialStepper activeStep={6} />

        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 32,
          }}
        >
          <FadeSlide delay={10}>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 22,
                fontWeight: 800,
                color: CYBER.emerald,
                padding: '8px 22px',
                borderRadius: 999,
                backgroundColor: 'rgba(52, 211, 153, 0.14)',
                border: `1.5px solid ${CYBER.emerald}`,
              }}
            >
              ✓ SELESAI! SEKARANG KAMU SUDAH SIAP CLIPPING
            </div>
          </FadeSlide>

          <FadeSlide delay={28}>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 66,
                fontWeight: 900,
                textAlign: 'center',
                lineHeight: 1.1,
                maxWidth: 1380,
              }}
            >
              Tutorial Ini Membantu?{' '}
              <span style={{ color: CYBER.amber }}>Kasih ⭐ Star di GitHub!</span>
            </div>
          </FadeSlide>

          {/* Sleek Dark GitHub Repo Card */}
          <FadeSlide delay={55}>
            <GlassCard
              glowColor={starred ? CYBER.amber : CYBER.cyan}
              style={{
                padding: '34px 48px',
                minWidth: 1180,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 44,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: CYBER.cyan, fontWeight: 800 }}>
                  OPEN SOURCE • 100% GRATIS
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 44, fontWeight: 900 }}>
                  RafaellCodee / <span style={{ color: CYBER.emerald }}>autoclip-studio</span>
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 22, color: CYBER.muted }}>
                  https://github.com/RafaellCodee/autoclip-studio
                </div>
              </div>

              {/* Animated Star Button */}
              <div style={{ position: 'relative' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '18px 34px',
                    borderRadius: 14,
                    backgroundColor: starred ? 'rgba(251, 191, 36, 0.22)' : 'rgba(30, 41, 59, 0.9)',
                    border: `2.5px solid ${starred ? CYBER.amber : CYBER.border}`,
                    color: starred ? CYBER.amber : '#FFFFFF',
                    fontFamily: FONTS.display,
                    fontSize: 34,
                    fontWeight: 900,
                    transform: isClick
                      ? 'scale(0.92)'
                      : starred
                      ? `scale(${interpolate(burst, [0, 0.5, 1], [1, 1.12, 1])})`
                      : 'none',
                    boxShadow: starred ? '0 0 36px rgba(251, 191, 36, 0.35)' : 'none',
                  }}
                >
                  <span style={{ fontSize: 38 }}>{starred ? '⭐' : '☆'}</span>
                  <span>{starred ? 'Starred!' : 'Star'}</span>
                </div>

                {starred &&
                  STAR_SPARKS.map((s, idx) => {
                    const rad = (s.angle * Math.PI) / 180;
                    const px = Math.cos(rad) * s.dist * burst;
                    const py = Math.sin(rad) * s.dist * burst;
                    const op = interpolate(frame, [186, 250, 290], [1, 1, 0], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    });
                    return (
                      <div
                        key={idx}
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          transform: `translate(${px}px, ${py}px) scale(${burst})`,
                          opacity: op,
                          color: s.color,
                          fontSize: 34,
                          fontWeight: 900,
                          pointerEvents: 'none',
                        }}
                      >
                        ★
                      </div>
                    );
                  })}
              </div>
            </GlassCard>
          </FadeSlide>

          <FadeSlide delay={195}>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#CBD5E1', textAlign: 'center' }}>
              Dukungan ⭐ Star dari kamu bikin kami makin semangat update fitur baru. Selamat mencoba!
            </div>
          </FadeSlide>
        </div>
      </div>

      {frame >= 70 && frame <= 260 && (
        <GuidedCursor
          x={cursorX}
          y={cursorY}
          clicking={isClick}
          clickAge={clickAge}
          label={starred ? 'Terima kasih! ⭐' : 'Klik Star di sini!'}
        />
      )}
    </CyberBackdrop>
  );
};
