import { staticFile } from 'remotion';

export const COLORS = {
  bg: '#F4F0E6',
  panel: '#FFFFFF',
  surface: '#FBF8F1',
  ink: '#111111',
  muted: '#4B4B4B',
  lime: '#C8FF00',
  yellow: '#FFE600',
  cyan: '#67E8F9',
  pink: '#FF6B9D',
  purple: '#C4B5FD',
  danger: '#FF4D4D',
  dark: '#0E1110',
};

export const FONTS = {
  display: '"Space Grotesk", "Montserrat ExtraBold", system-ui, sans-serif',
  body: '"Plus Jakarta Sans", "Space Grotesk", system-ui, sans-serif',
  serifItalic: '"Playfair Display", Georgia, serif',
  impact: '"Montserrat ExtraBold", "Space Grotesk", sans-serif',
  mono: '"JetBrains Mono", "Cascadia Code", Consolas, ui-monospace, monospace',
};

export const FONT_FACE_CSS = `
@font-face {
  font-family: "Space Grotesk";
  src: url("${staticFile('fonts/SpaceGrotesk-Bold.ttf')}") format("truetype");
  font-weight: 700 900;
  font-display: block;
}
@font-face {
  font-family: "Montserrat ExtraBold";
  src: url("${staticFile('fonts/Montserrat-ExtraBold.ttf')}") format("truetype");
  font-weight: 800 900;
  font-display: block;
}
@font-face {
  font-family: "Plus Jakarta Sans";
  src: url("${staticFile('fonts/PlusJakartaSans-ExtraBold.ttf')}") format("truetype");
  font-weight: 700 900;
  font-display: block;
}
@font-face {
  font-family: "Playfair Display";
  src: url("${staticFile('fonts/PlayfairDisplay-BoldItalic.ttf')}") format("truetype");
  font-weight: 700;
  font-style: italic;
  font-display: block;
}
`;

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;

export const SCENES = {
  hook: { from: 0, duration: 330 },        // 0:00 - 0:11 (11s)
  solution: { from: 330, duration: 300 },  // 0:11 - 0:21 (10s)
  source: { from: 630, duration: 450 },    // 0:21 - 0:36 (15s)
  layouts: { from: 1080, duration: 450 },  // 0:36 - 0:51 (15s)
  subsAi: { from: 1530, duration: 450 },   // 0:51 - 1:06 (15s)
  setup: { from: 1980, duration: 540 },    // 1:06 - 1:24 (18s)
  workflow: { from: 2520, duration: 240 }, // 1:24 - 1:32 (8s)
  cta: { from: 2760, duration: 240 },      // 1:32 - 1:40 (8s)
} as const;

export const TOTAL_FRAMES = 3000; // 100 seconds = 1:40 @ 30fps
