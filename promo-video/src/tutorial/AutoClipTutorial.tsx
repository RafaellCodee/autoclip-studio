import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { FONT_FACE_CSS } from '../theme';
import { CYBER } from './CyberPrimitives';
import { TutScene1Hook } from './TutScene1Hook';
import { TutScene2Prep } from './TutScene2Prep';
import { TutScene3Clone } from './TutScene3Clone';
import { TutScene4Setup } from './TutScene4Setup';
import { TutScene5RunBrowser } from './TutScene5RunBrowser';
import { TutScene6QuickUse } from './TutScene6QuickUse';
import { TutScene7CTA } from './TutScene7CTA';

export const TUTORIAL_SCENES = {
  hook: { from: 0, duration: 495 },       // 16.5s (vo: 15.82s)
  prep: { from: 495, duration: 765 },     // 25.5s (vo: 24.58s)
  clone: { from: 1260, duration: 705 },   // 23.5s (vo: 22.30s)
  setup: { from: 1965, duration: 825 },   // 27.5s (vo: 26.81s)
  run: { from: 2790, duration: 735 },     // 24.5s (vo: 23.35s)
  quickUse: { from: 3525, duration: 855 },// 28.5s (vo: 27.82s)
  cta: { from: 4380, duration: 615 },     // 20.5s (vo: 19.61s)
} as const;

export const TUTORIAL_TOTAL_FRAMES = 4995; // 166.5s = 2:46 @ 30fps

export const AutoClipTutorial: React.FC = () => {
  const frame = useCurrentFrame();
  const progressPct = Math.min(100, (frame / TUTORIAL_TOTAL_FRAMES) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: CYBER.bg }}>
      <style>{FONT_FACE_CSS}</style>

      {/* Soft chill lo-fi tutorial BGM ducked cleanly under voiceover */}
      <Audio src={staticFile('bgm-tutorial.wav')} volume={0.11} />

      <Sequence from={TUTORIAL_SCENES.hook.from} durationInFrames={TUTORIAL_SCENES.hook.duration}>
        <TutScene1Hook />
        <Audio src={staticFile('vo-tut/tut-1.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.prep.from} durationInFrames={TUTORIAL_SCENES.prep.duration}>
        <TutScene2Prep />
        <Audio src={staticFile('vo-tut/tut-2.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.clone.from} durationInFrames={TUTORIAL_SCENES.clone.duration}>
        <TutScene3Clone />
        <Audio src={staticFile('vo-tut/tut-3.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.setup.from} durationInFrames={TUTORIAL_SCENES.setup.duration}>
        <TutScene4Setup />
        <Audio src={staticFile('vo-tut/tut-4.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.run.from} durationInFrames={TUTORIAL_SCENES.run.duration}>
        <TutScene5RunBrowser />
        <Audio src={staticFile('vo-tut/tut-5.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.quickUse.from} durationInFrames={TUTORIAL_SCENES.quickUse.duration}>
        <TutScene6QuickUse />
        <Audio src={staticFile('vo-tut/tut-6.mp3')} volume={1} />
      </Sequence>

      <Sequence from={TUTORIAL_SCENES.cta.from} durationInFrames={TUTORIAL_SCENES.cta.duration}>
        <TutScene7CTA />
        <Audio src={staticFile('vo-tut/tut-7.mp3')} volume={1} />
      </Sequence>

      {/* Sleek Glowing Progress Line at Bottom */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 6,
          backgroundColor: 'rgba(148, 163, 184, 0.16)',
          zIndex: 100,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${CYBER.cyan}, ${CYBER.emerald})`,
            boxShadow: `0 0 14px ${CYBER.cyan}`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
