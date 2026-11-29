import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONTS } from '../theme';

export const CYBER = {
  bg: '#070B14',
  surface: 'rgba(15, 23, 42, 0.86)',
  surfaceLight: 'rgba(30, 41, 59, 0.78)',
  border: 'rgba(148, 163, 184, 0.24)',
  text: '#F8FAFC',
  muted: '#94A3B8',
  cyan: '#38BDF8',
  emerald: '#34D399',
  violet: '#A78BFA',
  amber: '#FBBF24',
  rose: '#FB7185',
  terminal: '#0B1120',
};

export const STEPPER_LABELS = [
  'Persiapan',
  'Git Clone',
  'Setup',
  'Jalankan',
  'Cara Pakai',
  'Beri Star',
];

export const CyberBackdrop: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 45) * 30;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: CYBER.bg,
        backgroundImage:
          'linear-gradient(rgba(56, 189, 248, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.05) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
        fontFamily: FONTS.body,
        color: CYBER.text,
      }}
    >
      {/* Ambient glowing orbs */}
      <div
        style={{
          position: 'absolute',
          top: -180 + drift,
          left: -140,
          width: 680,
          height: 680,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56,189,248,0.18) 0%, rgba(56,189,248,0) 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -220 - drift,
          right: -120,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(52,211,153,0.16) 0%, rgba(52,211,153,0) 70%)',
          pointerEvents: 'none',
        }}
      />
      {children}
    </div>
  );
};

export const GlassCard: React.FC<{
  children: React.ReactNode;
  glowColor?: string;
  style?: React.CSSProperties;
}> = ({ children, glowColor, style }) => (
  <div
    style={{
      backgroundColor: CYBER.surface,
      border: `1.5px solid ${glowColor ? `${glowColor}88` : CYBER.border}`,
      borderRadius: 18,
      boxShadow: glowColor
        ? `0 20px 50px rgba(0, 0, 0, 0.45), 0 0 28px ${glowColor}22`
        : '0 20px 50px rgba(0, 0, 0, 0.45)',
      ...style,
    }}
  >
    {children}
  </div>
);

export const FadeSlide: React.FC<{
  delay?: number;
  fromY?: number;
  fromX?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ delay = 0, fromY = 28, fromX = 0, style, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 18, stiffness: 140 },
  });
  const opacity = interpolate(frame - delay, [0, 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        opacity,
        transform: `translate(${interpolate(p, [0, 1], [fromX, 0])}px, ${interpolate(
          p,
          [0, 1],
          [fromY, 0]
        )}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const TutorialStepper: React.FC<{ activeStep: number }> = ({ activeStep }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 28px',
      borderRadius: 16,
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      border: `1.5px solid ${CYBER.border}`,
      marginBottom: 26,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div
        style={{
          width: 14,
          height: 14,
          borderRadius: '50%',
          backgroundColor: CYBER.emerald,
          boxShadow: `0 0 12px ${CYBER.emerald}`,
        }}
      />
      <span
        style={{
          fontFamily: FONTS.display,
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: '0.02em',
        }}
      >
        AUTOCLIP-STUDIO <span style={{ color: CYBER.cyan }}>TUTORIAL</span>
      </span>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {STEPPER_LABELS.map((label, idx) => {
        const stepNum = idx + 1;
        const isDone = activeStep > stepNum;
        const isActive = activeStep === stepNum;
        return (
          <div
            key={label}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: isActive
                ? 'rgba(56, 189, 248, 0.18)'
                : isDone
                ? 'rgba(52, 211, 153, 0.14)'
                : 'rgba(30, 41, 59, 0.5)',
              border: `1.5px solid ${
                isActive ? CYBER.cyan : isDone ? CYBER.emerald : 'rgba(148, 163, 184, 0.2)'
              }`,
              color: isActive ? CYBER.cyan : isDone ? CYBER.emerald : CYBER.muted,
              fontFamily: FONTS.mono,
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            <span>{isDone ? '✓' : `0${stepNum}`}</span>
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  </div>
);

export const GuidedCursor: React.FC<{
  x: number;
  y: number;
  clicking?: boolean;
  clickAge?: number; // frames since click started (0..20) for ripple ring
  label?: string;
}> = ({ x, y, clicking = false, clickAge = -1, label }) => {
  const rippleScale =
    clickAge >= 0 && clickAge <= 20
      ? interpolate(clickAge, [0, 20], [0.4, 2.4], { extrapolateRight: 'clamp' })
      : 0;
  const rippleOpacity =
    clickAge >= 0 && clickAge <= 20
      ? interpolate(clickAge, [0, 20], [0.95, 0], { extrapolateRight: 'clamp' })
      : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        zIndex: 90,
        pointerEvents: 'none',
      }}
    >
      {/* Click Ripple Ring */}
      {rippleOpacity > 0 && (
        <div
          style={{
            position: 'absolute',
            left: -20,
            top: -20,
            width: 48,
            height: 48,
            borderRadius: '50%',
            border: `3.5px solid ${CYBER.cyan}`,
            backgroundColor: 'rgba(56, 189, 248, 0.22)',
            transform: `scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      )}

      {/* Sleek Glowing Pointer */}
      <svg
        width="44"
        height="44"
        viewBox="0 0 36 36"
        fill="none"
        style={{
          transform: `scale(${clicking ? 0.84 : 1})`,
          filter: 'drop-shadow(0 6px 14px rgba(56, 189, 248, 0.55))',
        }}
      >
        <path
          d="M5 3L31 15.5L18.5 19.5L14.5 32L5 3Z"
          fill={clicking ? CYBER.emerald : '#FFFFFF'}
          stroke="#0F172A"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </svg>

      {/* Floating Guidance Pill next to Cursor */}
      {label && (
        <div
          style={{
            position: 'absolute',
            left: 34,
            top: 26,
            whiteSpace: 'nowrap',
            backgroundColor: clicking ? CYBER.emerald : CYBER.cyan,
            color: '#070B14',
            fontFamily: FONTS.display,
            fontSize: 17,
            fontWeight: 900,
            padding: '6px 14px',
            borderRadius: 999,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export const GlassTerminal: React.FC<{
  title: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ title, children, style }) => (
  <GlassCard
    glowColor={CYBER.cyan}
    style={{
      backgroundColor: CYBER.terminal,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      ...style,
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px',
        backgroundColor: 'rgba(30, 41, 59, 0.85)',
        borderBottom: `1px solid ${CYBER.border}`,
      }}
    >
      <div style={{ display: 'flex', gap: 9 }}>
        <div style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#EF4444' }} />
        <div style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
        <div style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#10B981' }} />
      </div>
      <span style={{ fontFamily: FONTS.mono, fontSize: 16, fontWeight: 700, color: CYBER.muted }}>
        {title}
      </span>
      <span style={{ fontFamily: FONTS.mono, fontSize: 14, color: CYBER.cyan, fontWeight: 700 }}>
        bash
      </span>
    </div>
    <div
      style={{
        padding: '26px 30px',
        fontFamily: FONTS.mono,
        fontSize: 22,
        lineHeight: 1.6,
        color: '#E2E8F0',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      {children}
    </div>
  </GlassCard>
);
