import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const PILLARS = [
  {
    icon: '⚡',
    title: '100% LOKAL & GRATIS',
    desc: 'Tanpa langganan bulanan, tanpa watermark paksa, jalan di perangkat sendiri.',
    bg: COLORS.lime,
    delay: 85,
  },
  {
    icon: '📦',
    title: '0 DEPENDENSI NPM',
    desc: 'Super ringan berbasis Node.js murni + FFmpeg + yt-dlp. Cepat & stabil!',
    bg: COLORS.yellow,
    delay: 110,
  },
  {
    icon: '📱',
    title: 'HP TERMUX & PC',
    desc: 'Bisa dijalankan langsung di HP Android (Termux) maupun Windows / Linux / Mac.',
    bg: COLORS.cyan,
    delay: 135,
  },
  {
    icon: '⭐',
    title: 'OPEN SOURCE GITHUB',
    desc: 'Tinggal git clone & langsung pakai. UI Neobrutalism modern berbasis tab!',
    bg: COLORS.purple,
    delay: 160,
  },
];

export const Scene2Solution: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({
    frame,
    fps,
    config: { damping: 11, stiffness: 160, mass: 0.8 },
  });

  const subtitleOpacity = interpolate(frame, [30, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: '64px 96px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 34,
        }}
      >
        <PopIn delay={6} fromY={-25}>
          <NeoBadge bg={COLORS.ink} color={COLORS.lime} style={{ fontSize: 26 }}>
            ✦ PERKENALKAN TOOLS CLIPPING OTOMATIS ✦
          </NeoBadge>
        </PopIn>

        {/* Brand Slam */}
        <div
          style={{
            transform: `scale(${interpolate(logoSpring, [0, 1], [0.55, 1])})`,
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <NeoCard
            bg={COLORS.yellow}
            shadowOffset={14}
            borderWidth={6}
            style={{
              padding: '24px 54px',
              display: 'flex',
              alignItems: 'center',
              gap: 24,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 108,
                fontWeight: 900,
                letterSpacing: '-0.03em',
                color: COLORS.ink,
                lineHeight: 1,
              }}
            >
              AUTOCLIP
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 46,
                fontWeight: 900,
                backgroundColor: COLORS.ink,
                color: COLORS.lime,
                padding: '12px 24px',
                borderRadius: 6,
              }}
            >
              STUDIO
            </span>
          </NeoCard>
        </div>

        {/* Tagline */}
        <div
          style={{
            opacity: subtitleOpacity,
            fontFamily: FONTS.display,
            fontSize: 48,
            fontWeight: 900,
            color: COLORS.ink,
            textAlign: 'center',
          }}
        >
          SOLUSINYA! Dari Link YouTube / Video HP →{' '}
          <span
            style={{
              backgroundColor: COLORS.lime,
              padding: '2px 14px',
              border: `3px solid ${COLORS.ink}`,
            }}
          >
            Klip Viral Siap Upload
          </span>
        </div>

        {/* 4 Value Pillars */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 24,
            width: '100%',
            marginTop: 14,
          }}
        >
          {PILLARS.map((p, i) => (
            <PopIn key={i} delay={p.delay} fromY={45}>
              <NeoCard
                bg={COLORS.panel}
                shadowOffset={8}
                borderWidth={4}
                style={{
                  padding: '24px 22px',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div
                  style={{
                    width: 64,
                    height: 64,
                    backgroundColor: p.bg,
                    border: `3.5px solid ${COLORS.ink}`,
                    boxShadow: `4px 4px 0 ${COLORS.ink}`,
                    borderRadius: 6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 34,
                  }}
                >
                  {p.icon}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 24,
                    fontWeight: 900,
                    color: COLORS.ink,
                    lineHeight: 1.15,
                  }}
                >
                  {p.title}
                </div>
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    color: COLORS.muted,
                    lineHeight: 1.35,
                  }}
                >
                  {p.desc}
                </div>
              </NeoCard>
            </PopIn>
          ))}
        </div>
      </div>
    </DotGridCanvas>
  );
};
