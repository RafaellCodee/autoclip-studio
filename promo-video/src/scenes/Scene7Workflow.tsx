import React from 'react';
import { DotGridCanvas, NeoBadge, NeoCard, PopIn, SceneHeader } from '../components/NeoPrimitives';
import { COLORS, FONTS } from '../theme';

const OUTPUT_CLIPS = [
  { name: 'clip_01_viral_peak.mp4', size: '6.4 MB', dur: '00:42', tag: '#VIRAL PEAK', color: COLORS.lime, delay: 45 },
  { name: 'clip_02_story_arc.mp4', size: '8.1 MB', dur: '00:58', tag: '#STORY ARC', color: COLORS.yellow, delay: 75 },
  { name: 'clip_03_highlight.mp4', size: '5.2 MB', dur: '00:35', tag: '#HIGHLIGHT', color: COLORS.cyan, delay: 105 },
];

export const Scene7Workflow: React.FC = () => {
  return (
    <DotGridCanvas bg={COLORS.bg}>
      <div style={{ padding: '44px 72px', height: '100%', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <SceneHeader
          stepNum="TAB 06"
          stepColor={COLORS.lime}
          label="RINGKASAN WORKFLOW • CEPAT & PRAKTIS"
          title="Cuma 3 Langkah → Langsung Simpan ke Galeri HP!"
        />

        {/* 3 Step Banner */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 22 }}>
          {[
            { n: '01', t: 'Tempel Link / Upload HP', d: 'YouTube atau file MP4 lokal', bg: COLORS.yellow, delay: 10 },
            { n: '02', t: 'Pilih Layout & Subtitle', d: 'Semua rapi dalam 6 tab tanpa scroll jauh', bg: COLORS.cyan, delay: 25 },
            { n: '03', t: 'Klik Buat Klip & Simpan', d: 'Render 1 atau 15 klip → Movies/AutoClip', bg: COLORS.lime, delay: 40 },
          ].map((s) => (
            <PopIn key={s.n} delay={s.delay}>
              <NeoCard bg={s.bg} shadowOffset={7} borderWidth={4} style={{ padding: '20px 24px' }}>
                <div style={{ fontFamily: FONTS.mono, fontSize: 20, fontWeight: 900, marginBottom: 4 }}>
                  LANGKAH {s.n}
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
                  {s.t}
                </div>
                <div style={{ fontSize: 19, fontWeight: 700 }}>{s.d}</div>
              </NeoCard>
            </PopIn>
          ))}
        </div>

        {/* Outputs Gallery Mockup */}
        <NeoCard bg={COLORS.panel} shadowOffset={10} borderWidth={4} style={{ padding: 26, flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 900 }}>
                Hasil Video Kamu (Siap Upload TikTok / Reels / Shorts)
              </span>
              <NeoBadge bg={COLORS.lime} style={{ fontSize: 20, padding: '4px 14px' }}>
                3 SELESAI ✓
              </NeoBadge>
            </div>
            <NeoBadge bg={COLORS.pink} style={{ fontSize: 18, padding: '6px 14px' }}>
              📱 Simpan ke Galeri HP (1 Klik)
            </NeoBadge>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 22, flex: 1 }}>
            {OUTPUT_CLIPS.map((clip) => (
              <PopIn key={clip.name} delay={clip.delay} fromY={30}>
                <NeoCard
                  bg={COLORS.surface}
                  shadowOffset={6}
                  borderWidth={3.5}
                  style={{ padding: 16, height: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div
                    style={{
                      flex: 1,
                      background: 'linear-gradient(155deg, #1E293B 0%, #0F172A 100%)',
                      border: `3px solid ${COLORS.ink}`,
                      borderRadius: 4,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                      position: 'relative',
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        backgroundColor: clip.color,
                        color: COLORS.ink,
                        fontFamily: FONTS.mono,
                        fontWeight: 900,
                        fontSize: 14,
                        padding: '3px 8px',
                        border: `2px solid ${COLORS.ink}`,
                      }}
                    >
                      {clip.tag}
                    </span>
                    <div
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: '50%',
                        backgroundColor: clip.color,
                        border: `3.5px solid ${COLORS.ink}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 30,
                        color: COLORS.ink,
                        fontWeight: 900,
                      }}
                    >
                      ▶
                    </div>
                    <span style={{ fontFamily: FONTS.mono, color: '#FFFFFF', fontSize: 18, fontWeight: 800 }}>
                      {clip.dur} • 9:16 HD
                    </span>
                  </div>

                  <div style={{ fontFamily: FONTS.mono, fontSize: 16, fontWeight: 800 }}>
                    {clip.name} ({clip.size})
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <span
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        backgroundColor: COLORS.lime,
                        border: `2.5px solid ${COLORS.ink}`,
                        borderRadius: 4,
                        padding: '6px 8px',
                        fontFamily: FONTS.display,
                        fontSize: 16,
                        fontWeight: 900,
                      }}
                    >
                      Simpan ke Galeri HP
                    </span>
                    <span
                      style={{
                        backgroundColor: COLORS.panel,
                        border: `2.5px solid ${COLORS.ink}`,
                        borderRadius: 4,
                        padding: '6px 12px',
                        fontFamily: FONTS.display,
                        fontSize: 16,
                        fontWeight: 900,
                      }}
                    >
                      Unduh MP4
                    </span>
                  </div>
                </NeoCard>
              </PopIn>
            ))}
          </div>
        </NeoCard>
      </div>
    </DotGridCanvas>
  );
};
