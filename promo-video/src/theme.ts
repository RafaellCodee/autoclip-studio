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
  hook: { from: 0, duration: 345 },        // 0:00 - 0:11.5 (11.5s)
  solution: { from: 345, duration: 345 },  // 0:11.5 - 0:23 (11.5s)
  source: { from: 690, duration: 465 },    // 0:23 - 0:38.5 (15.5s)
  layouts: { from: 1155, duration: 480 },  // 0:38.5 - 0:54.5 (16.0s)
  subsAi: { from: 1635, duration: 495 },   // 0:54.5 - 1:11 (16.5s)
  setup: { from: 2130, duration: 540 },    // 1:11 - 1:29 (18.0s)
  workflow: { from: 2670, duration: 240 }, // 1:29 - 1:37 (8.0s)
  cta: { from: 2910, duration: 270 },      // 1:37 - 1:46 (9.0s)
} as const;

export const TOTAL_FRAMES = 3180; // 106 seconds = 1:46 @ 30fps
