import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FONTS } from '../theme';
import { CYBER, CyberBackdrop, FadeSlide, GlassCard, GuidedCursor, STEPPER_LABELS } from './CyberPrimitives';

export const TutScene1Hook: React.FC = () => {
  const frame = useCurrentFrame();

  // Cursor glides across the 6 roadmap pills so viewer sees the guided cursor right away!
  const hoverIdx = Math.min(5, Math.floor(interpolate(frame, [150, 420], [0, 6], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })));

  const cursorX = interpolate(frame, [130, 175, 225, 275, 325, 375, 425], [220, 310, 565, 820, 1075, 1330, 1585], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [130, 175], [880, 745], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <CyberBackdrop>
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: '72px 100px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 34,
        }}
      >
        <FadeSlide delay={5} fromY={-20}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 26px',
              borderRadius: 999,
              backgroundColor: 'rgba(56, 189, 248, 0.14)',
              border: `1.5px solid ${CYBER.cyan}`,
              color: CYBER.cyan,
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            <span>▶ PANDUAN LENGKAP STEP-BY-STEP</span>
          </div>
        </FadeSlide>

        <FadeSlide delay={22} fromY={28}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 72,
              fontWeight: 900,
              textAlign: 'center',
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              maxWidth: 1500,
            }}
          >
            Masih Bingung Cara Menjalankan{' '}
            <span
              style={{
                background: `linear-gradient(90deg, ${CYBER.cyan}, ${CYBER.emerald})`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              AutoClip-Studio?
            </span>
          </div>
        </FadeSlide>

        <FadeSlide delay={65} fromY={24}>
          <GlassCard
            glowColor={CYBER.emerald}
            style={{ padding: '22px 42px', textAlign: 'center', maxWidth: 1240 }}
          >
            <div style={{ fontSize: 30, fontWeight: 700, color: '#E2E8F0', lineHeight: 1.45 }}>
              Tenang! Di video ini saya tunjukkan cara menjalankannya{' '}
              <span style={{ color: CYBER.emerald, fontWeight: 900 }}>dari nol sampai jalan</span> — untuk{' '}
              <span style={{ color: CYBER.cyan, fontWeight: 900 }}>HP Android (Termux)</span> maupun{' '}
              <span style={{ color: CYBER.violet, fontWeight: 900 }}>PC / Laptop</span>!
            </div>
          </GlassCard>
        </FadeSlide>

        {/* 6-Step Interactive Roadmap */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(6, 1fr)',
            gap: 18,
            width: '100%',
            marginTop: 24,
          }}
        >
          {STEPPER_LABELS.map((step, idx) => {
            const isHovered = frame >= 150 && hoverIdx === idx;
            return (
              <FadeSlide key={step} delay={100 + idx * 12} fromY={30}>
                <GlassCard
                  glowColor={isHovered ? CYBER.cyan : undefined}
                  style={{
                    padding: '22px 16px',
                    textAlign: 'center',
                    backgroundColor: isHovered ? 'rgba(56, 189, 248, 0.16)' : CYBER.surface,
                    transform: isHovered ? 'translateY(-6px)' : 'none',
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 22,
                      fontWeight: 900,
                      color: isHovered ? CYBER.emerald : CYBER.cyan,
                      marginBottom: 8,
                    }}
                  >
                    0{idx + 1}
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 24,
                      fontWeight: 800,
                      color: CYBER.text,
                    }}
                  >
                    {step}
                  </div>
                </GlassCard>
              </FadeSlide>
            );
          })}
        </div>
      </div>

      {frame >= 130 && (
        <GuidedCursor
          x={cursorX}
          y={cursorY}
          label="Ikuti kursor ini langkah demi langkah!"
        />
      )}
    </CyberBackdrop>
  );
};
