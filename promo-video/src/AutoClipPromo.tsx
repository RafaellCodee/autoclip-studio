import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { COLORS, FONT_FACE_CSS, FONTS, SCENES, TOTAL_FRAMES } from './theme';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Solution } from './scenes/Scene2Solution';
import { Scene3SourceClip } from './scenes/Scene3SourceClip';
import { Scene4Layouts } from './scenes/Scene4Layouts';
import { Scene5SubsBrandAI } from './scenes/Scene5SubsBrandAI';
import { Scene6SetupGuide } from './scenes/Scene6SetupGuide';
import { Scene7Workflow } from './scenes/Scene7Workflow';
import { Scene8CTA } from './scenes/Scene8CTA';

export const AutoClipPromo: React.FC = () => {
  const frame = useCurrentFrame();
  const progressPct = Math.min(100, (frame / TOTAL_FRAMES) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      <style>{FONT_FACE_CSS}</style>
      {/* Ducked upbeat BGM so Indonesian neural voiceover stays crystal clear */}
      <Audio src={staticFile('bgm-promo.wav')} volume={0.14} />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration}>
        <Scene1Hook />
        <Audio src={staticFile('vo/vo-1.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.solution.from} durationInFrames={SCENES.solution.duration}>
        <Scene2Solution />
        <Audio src={staticFile('vo/vo-2.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.source.from} durationInFrames={SCENES.source.duration}>
        <Scene3SourceClip />
        <Audio src={staticFile('vo/vo-3.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.layouts.from} durationInFrames={SCENES.layouts.duration}>
        <Scene4Layouts />
        <Audio src={staticFile('vo/vo-4.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.subsAi.from} durationInFrames={SCENES.subsAi.duration}>
        <Scene5SubsBrandAI />
        <Audio src={staticFile('vo/vo-5.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.setup.from} durationInFrames={SCENES.setup.duration}>
        <Scene6SetupGuide />
        <Audio src={staticFile('vo/vo-6.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.workflow.from} durationInFrames={SCENES.workflow.duration}>
        <Scene7Workflow />
        <Audio src={staticFile('vo/vo-7.mp3')} volume={1} />
      </Sequence>

      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration}>
        <Scene8CTA />
        <Audio src={staticFile('vo/vo-8.mp3')} volume={1} />
      </Sequence>

      {/* Persistent Neobrutalist Top Progress Bar (matches AutoClip Studio signature feature!) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 10,
          backgroundColor: 'rgba(17, 17, 17, 0.18)',
          zIndex: 100,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressPct}%`,
            backgroundColor: COLORS.lime,
            borderRight: `3px solid ${COLORS.ink}`,
          }}
        />
      </div>

      {/* Subtle Bottom-Right GitHub Watermark Pill */}
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          right: 22,
          zIndex: 100,
          backgroundColor: COLORS.ink,
          color: COLORS.lime,
          fontFamily: FONTS.mono,
          fontSize: 16,
          fontWeight: 800,
          padding: '5px 14px',
          borderRadius: 4,
          border: `2px solid ${COLORS.panel}`,
          opacity: frame >= SCENES.cta.from ? 0 : 0.88,
        }}
      >
        github.com/RafaellCodee/autoclip-studio
      </div>
    </AbsoluteFill>
  );
};
