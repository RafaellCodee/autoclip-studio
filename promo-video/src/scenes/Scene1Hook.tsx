import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const PAIN_POINTS = [
  { text: 'Capek potong video 1 jam manual', bg: COLORS.yellow, rot: -2, delay: 115 },
  { text: 'Ngetik subtitle karaoke satu-satu', bg: COLORS.cyan, rot: 1.8, delay: 140 },
  { text: 'Laptop kentang / RAM HP mepet', bg: COLORS.purple, rot: -1.5, delay: 165 },
  { text: 'Aplikasi edit mahal & penuh watermark', bg: COLORS.pink, rot: 2.2, delay: 190 },
];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const q1Scale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 170 },
  });

  const q2Progress = spring({
    frame: Math.max(0, frame - 55),
    fps,
    config: { damping: 12, stiffness: 190 },
  });

  const strikeWidth = interpolate(frame, [235, 270], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const exitFlash = interpolate(frame, [308, 324, 330], [0, 1, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '60px 90px',
          gap: 30,
        }}
      >
        <PopIn delay={4} fromY={-30}>
          <NeoBadge bg={COLORS.yellow} style={{ fontSize: 26, padding: '10px 26px' }}>
            ⚡ UNTUK KONTEN KREATOR &amp; CLIPPER
          </NeoBadge>
        </PopIn>

        {/* Pertanyaan 1 */}
        <div
          style={{
            transform: `scale(${interpolate(q1Scale, [0, 1], [0.7, 1])})`,
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' }),
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 102,
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: '-0.03em',
              color: COLORS.ink,
            }}
          >
            KAMU INGIN JADI{' '}
            <span
              style={{
                backgroundColor: COLORS.lime,
                padding: '4px 24px',
                border: `5px solid ${COLORS.ink}`,
                boxShadow: `8px 8px 0 ${COLORS.ink}`,
                display: 'inline-block',
                transform: 'rotate(-1.5deg)',
              }}
            >
              CLIPPER?
            </span>
          </div>
        </div>

        {/* Pertanyaan 2 */}
        <div
          style={{
            opacity: interpolate(frame, [52, 64], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
            transform: `translateY(${interpolate(q2Progress, [0, 1], [50, 0])}px) scale(${interpolate(
              q2Progress,
              [0, 1],
              [0.85, 1]
            )})`,
            textAlign: 'center',
          }}
        >
          <NeoCard
            bg={COLORS.pink}
            shadowOffset={10}
            borderWidth={5}
            style={{
              padding: '18px 46px',
              display: 'inline-block',
              transform: 'rotate(1deg)',
            }}
          >
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 78,
                fontWeight: 900,
                color: COLORS.ink,
                letterSpacing: '-0.02em',
              }}
            >
              TAPI GA JAGO NGEDIT?! 😭
            </span>
          </NeoCard>
        </div>

        {/* Pain Points Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 24,
            width: '100%',
            maxWidth: 1380,
            marginTop: 18,
            position: 'relative',
          }}
        >
          {PAIN_POINTS.map((item, idx) => (
            <PopIn key={idx} delay={item.delay} rotate={item.rot}>
              <NeoCard
                bg={COLORS.panel}
                shadowOffset={7}
                borderWidth={4}
                style={{
                  padding: '22px 28px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 6,
                    backgroundColor: item.bg,
                    border: `3px solid ${COLORS.ink}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONTS.mono,
                    fontWeight: 900,
                    fontSize: 26,
                    flexShrink: 0,
                  }}
                >
                  ✕
                </div>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 30,
                    fontWeight: 800,
                    color: COLORS.ink,
                  }}
                >
                  {item.text}
                </span>

                {/* Red strike-through right before solution */}
                {strikeWidth > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: '50%',
                      width: `${strikeWidth}%`,
                      height: 8,
                      backgroundColor: COLORS.danger,
                      transform: 'translateY(-50%) rotate(-1.2deg)',
                    }}
                  />
                )}
              </NeoCard>
            </PopIn>
          ))}
        </div>

        <PopIn delay={265} fromY={25}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 36,
              fontWeight: 900,
              backgroundColor: COLORS.ink,
              color: COLORS.lime,
              padding: '12px 32px',
              borderRadius: 6,
              border: `3px solid ${COLORS.ink}`,
              boxShadow: `6px 6px 0 ${COLORS.yellow}`,
            }}
          >
            TINGGALKAN CARA LAMA! →
          </div>
        </PopIn>
      </div>

      {/* Transition Curtain */}
      {exitFlash > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: COLORS.ink,
            opacity: exitFlash,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 96,
              fontWeight: 900,
              color: COLORS.lime,
            }}
          >
            SOLUSINYA...
          </span>
        </div>
      )}
    </DotGridCanvas>
  );
};
