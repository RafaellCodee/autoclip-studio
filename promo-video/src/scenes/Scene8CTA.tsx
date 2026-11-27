import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PointerCursor, PopIn } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const PARTICLES = [
  { angle: -155, dist: 190, color: COLORS.yellow },
  { angle: -110, dist: 210, color: COLORS.lime },
  { angle: -65, dist: 200, color: COLORS.cyan },
  { angle: -25, dist: 195, color: COLORS.pink },
  { angle: 25, dist: 185, color: COLORS.purple },
  { angle: 145, dist: 180, color: COLORS.lime },
];

export const Scene8CTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cursorX = interpolate(frame, [45, 95], [1480, 1295], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cursorY = interpolate(frame, [45, 95], [760, 565], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isClicking = frame >= 98 && frame <= 110;
  const starred = frame >= 104;

  const starBurst = spring({
    frame: Math.max(0, frame - 104),
    fps,
    config: { damping: 11, stiffness: 180 },
  });

  return (
    <DotGridCanvas bg={COLORS.yellow}>
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: '64px 96px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 32,
          position: 'relative',
        }}
      >
        <PopIn delay={5} fromY={-30}>
          <NeoBadge bg={COLORS.ink} color={COLORS.lime} style={{ fontSize: 28, padding: '10px 28px' }}>
            GRATIS • LOKAL • OPEN SOURCE
          </NeoBadge>
        </PopIn>

        <PopIn delay={18}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 84,
              fontWeight: 900,
              textAlign: 'center',
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              color: COLORS.ink,
            }}
          >
            SIAP JADI CLIPPER LEBIH CEPAT?
          </div>
        </PopIn>

        {/* GitHub Repo Card with Animated Star Button */}
        <PopIn delay={35}>
          <NeoCard
            bg={COLORS.panel}
            shadowOffset={12}
            borderWidth={5}
            style={{
              padding: '32px 44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 48,
              minWidth: 1120,
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 20,
                  fontWeight: 900,
                  color: COLORS.muted,
                }}
              >
                GITHUB REPOSITORY (PUBLIC)
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 46,
                  fontWeight: 900,
                  color: COLORS.ink,
                }}
              >
                RafaellCodee /{' '}
                <span
                  style={{
                    backgroundColor: COLORS.lime,
                    padding: '2px 12px',
                    border: `3px solid ${COLORS.ink}`,
                  }}
                >
                  autoclip-studio
                </span>
              </div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 700, color: COLORS.ink }}>
                https://github.com/RafaellCodee/autoclip-studio
              </div>
            </div>

            {/* Star Button */}
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor: starred ? COLORS.lime : COLORS.surface,
                  border: `4px solid ${COLORS.ink}`,
                  borderRadius: 8,
                  padding: '18px 30px',
                  boxShadow: isClicking ? `2px 2px 0 ${COLORS.ink}` : `7px 7px 0 ${COLORS.ink}`,
                  transform: isClicking
                    ? 'translate(4px, 4px)'
                    : starred
                    ? `scale(${interpolate(starBurst, [0, 0.5, 1], [1, 1.12, 1])})`
                    : 'none',
                  fontFamily: FONTS.display,
                  fontSize: 34,
                  fontWeight: 900,
                  color: COLORS.ink,
                }}
              >
                <span style={{ fontSize: 38 }}>{starred ? '⭐' : '☆'}</span>
                <span>{starred ? 'Starred!' : 'Star'}</span>
              </div>

              {/* Star Burst Particles */}
              {starred &&
                PARTICLES.map((p, idx) => {
                  const rad = (p.angle * Math.PI) / 180;
                  const px = Math.cos(rad) * p.dist * starBurst;
                  const py = Math.sin(rad) * p.dist * starBurst;
                  const op = interpolate(frame, [104, 155, 185], [1, 1, 0], {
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
                        transform: `translate(${px}px, ${py}px) scale(${starBurst})`,
                        opacity: op,
                        backgroundColor: p.color,
                        border: `3px solid ${COLORS.ink}`,
                        borderRadius: 6,
                        padding: '4px 10px',
                        fontFamily: FONTS.display,
                        fontSize: 26,
                        fontWeight: 900,
                        pointerEvents: 'none',
                      }}
                    >
                      ★
                    </div>
                  );
                })}
            </div>
          </NeoCard>
        </PopIn>

        <PopIn delay={115}>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 38,
              fontWeight: 900,
              color: COLORS.ink,
              textAlign: 'center',
            }}
          >
            Coba sekarang &amp; kasih ⭐ Star di GitHub untuk dukung update fitur selanjutnya!
          </div>
        </PopIn>

        <PopIn delay={135}>
          <NeoCard bg={COLORS.ink} shadowOffset={6} borderWidth={4} style={{ padding: '14px 36px' }}>
            <span style={{ fontFamily: FONTS.mono, fontSize: 26, fontWeight: 900, color: COLORS.lime }}>
              git clone https://github.com/RafaellCodee/autoclip-studio.git
            </span>
          </NeoCard>
        </PopIn>
      </div>

      {frame >= 45 && frame <= 135 && (
        <PointerCursor x={cursorX} y={cursorY} clicking={isClicking} />
      )}
    </DotGridCanvas>
  );
};
