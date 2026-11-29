import React from 'react';
import { Composition } from 'remotion';
import { AutoClipPromo } from './AutoClipPromo';
import { AutoClipTutorial, TUTORIAL_TOTAL_FRAMES } from './tutorial/AutoClipTutorial';
import { TOTAL_FRAMES, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AutoClipPromo"
        component={AutoClipPromo}
        durationInFrames={TOTAL_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="AutoClipTutorial"
        component={AutoClipTutorial}
        durationInFrames={TUTORIAL_TOTAL_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
    </>
  );
};
