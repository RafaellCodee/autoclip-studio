import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS } from '../theme';

export const DotGridCanvas: React.FC<{
  bg?: string;
  children: React.ReactNode;
}> = ({ bg = COLORS.bg, children }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: bg,
        backgroundImage:
          bg === COLORS.dark
            ? 'radial-gradient(rgba(200, 255, 0, 0.16) 1.5px, transparent 1.5px)'
            : 'radial-gradient(rgba(17, 17, 17, 0.16) 1.5px, transparent 1.5px)',
        backgroundSize: '26px 26px',
        fontFamily: FONTS.body,
        color: bg === COLORS.dark ? COLORS.panel : COLORS.ink,
      }}
    >
      {children}
    </div>
  );
};

export const NeoCard: React.FC<{
  children: React.ReactNode;
  bg?: string;
  shadowOffset?: number;
  borderWidth?: number;
  style?: React.CSSProperties;
}> = ({
  children,
  bg = COLORS.panel,
  shadowOffset = 8,
  borderWidth = 4,
  style,
}) => (
  <div
    style={{
      backgroundColor: bg,
      border: `${borderWidth}px solid ${COLORS.ink}`,
      borderRadius: 6,
      boxShadow: `${shadowOffset}px ${shadowOffset}px 0 ${COLORS.ink}`,
      ...style,
    }}
  >
    {children}
  </div>
);

export const NeoBadge: React.FC<{
  children: React.ReactNode;
  bg?: string;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, bg = COLORS.lime, color = COLORS.ink, style }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      backgroundColor: bg,
      color,
      border: `3px solid ${COLORS.ink}`,
      borderRadius: 4,
      boxShadow: `4px 4px 0 ${COLORS.ink}`,
      padding: '8px 18px',
      fontFamily: FONTS.display,
      fontWeight: 900,
      fontSize: 24,
      letterSpacing: '0.02em',
      ...style,
    }}
  >
    {children}
  </span>
);

export const PopIn: React.FC<{
  delay?: number;
  fromY?: number;
  fromScale?: number;
  rotate?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({
  delay = 0,
  fromY = 40,
  fromScale = 0.88,
  rotate = 0,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 14, stiffness: 180, mass: 0.7 },
  });

  const opacity = interpolate(frame - delay, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const y = interpolate(progress, [0, 1], [fromY, 0]);
  const scale = interpolate(progress, [0, 1], [fromScale, 1]);

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${y}px) scale(${scale}) rotate(${rotate}deg)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const SceneHeader: React.FC<{
  stepNum: string;
  stepColor: string;
  label: string;
  title: string;
}> = ({ stepNum, stepColor, label, title }) => (
  <PopIn delay={0} fromY={-25} fromScale={0.96}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 26,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            backgroundColor: stepColor,
            color: COLORS.ink,
            border: `4px solid ${COLORS.ink}`,
            boxShadow: `5px 5px 0 ${COLORS.ink}`,
            borderRadius: 6,
            padding: '8px 18px',
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 900,
          }}
        >
          {stepNum}
        </div>
        <div>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 18,
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: COLORS.muted,
            }}
          >
            {label}
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 44,
              fontWeight: 900,
              letterSpacing: '-0.02em',
              lineHeight: 1.1,
              color: COLORS.ink,
            }}
          >
            {title}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          backgroundColor: COLORS.yellow,
          border: `3px solid ${COLORS.ink}`,
          boxShadow: `4px 4px 0 ${COLORS.ink}`,
          borderRadius: 6,
          padding: '8px 16px',
        }}
      >
        <span
          style={{
            fontFamily: FONTS.display,
            fontWeight: 900,
            fontSize: 22,
            color: COLORS.ink,
          }}
        >
          AUTOCLIP
        </span>
        <span
          style={{
            fontFamily: FONTS.mono,
            fontWeight: 800,
            fontSize: 16,
            backgroundColor: COLORS.ink,
            color: COLORS.lime,
            padding: '2px 8px',
            borderRadius: 3,
          }}
        >
          STUDIO
        </span>
      </div>
    </div>
  </PopIn>
);

export const PointerCursor: React.FC<{
  x: number;
  y: number;
  clicking?: boolean;
}> = ({ x, y, clicking = false }) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      zIndex: 50,
      pointerEvents: 'none',
      transform: `scale(${clicking ? 0.84 : 1})`,
    }}
  >
    <svg width="42" height="42" viewBox="0 0 36 36" fill="none">
      <path
        d="M5 4L30 16L18 20L14 32L5 4Z"
        fill={clicking ? COLORS.lime : COLORS.yellow}
        stroke={COLORS.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);
