const fs = require('fs');
const path = require('path');

function formatAssTime(ms) {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3600000);
  const minutes = Math.floor((clamped % 3600000) / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const centis = Math.floor((clamped % 1000) / 10);
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

/**
 * Convert #RRGGBB hex to ASS &H00BBGGRR format.
 */
function hexToAssColor(hex, alphaHex = '00') {
  const clean = String(hex || '#FFFFFF').replace('#', '').trim();
  if (clean.length !== 6) return `&H${alphaHex}FFFFFF`;
  const r = clean.slice(0, 2).toUpperCase();
  const g = clean.slice(2, 4).toUpperCase();
  const b = clean.slice(4, 6).toUpperCase();
  return `&H${alphaHex}${b}${g}${r}`;
}

function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Parse YouTube json3 into word-level tokens: [{ text, startMs, endMs }]
 */
function parseJson3Words(filePath, clipStartMs, clipEndMs) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const events = Array.isArray(raw.events) ? raw.events : [];
  const words = [];

  for (const ev of events) {
    if (!Array.isArray(ev.segs) || typeof ev.tStartMs !== 'number') continue;
    const evStart = ev.tStartMs;
    const evDur = ev.dDurationMs || 2500;
    const evEnd = evStart + evDur;

    if (evEnd < clipStartMs || evStart > clipEndMs) continue;

    for (let i = 0; i < ev.segs.length; i++) {
      const seg = ev.segs[i];
      const text = (seg.utf8 || '').replace(/\s+/g, ' ').trim();
      if (!text || text === '\n') continue;

      const startMs = evStart + (seg.tOffsetMs || 0);
      const nextSeg = ev.segs[i + 1];
      const endMs = nextSeg && typeof nextSeg.tOffsetMs === 'number'
        ? evStart + nextSeg.tOffsetMs
        : evEnd;

      if (endMs <= clipStartMs || startMs >= clipEndMs) continue;

      // Split multi-word segments evenly if needed
      const tokens = text.split(' ').filter(Boolean);
      const segSpan = Math.max(120, endMs - startMs);
      const perWord = segSpan / tokens.length;

      tokens.forEach((tok, idx) => {
        const wStart = Math.max(clipStartMs, startMs + idx * perWord) - clipStartMs;
        const wEnd = Math.min(clipEndMs, startMs + (idx + 1) * perWord) - clipStartMs;
        if (wEnd > wStart + 20) {
          words.push({ text: tok, startMs: wStart, endMs: wEnd });
        }
      });
    }
  }

  return words;
}

function parseVttTimestamp(ts) {
  const parts = ts.trim().split(':');
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return (parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseFloat(s)) * 1000;
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return (parseInt(m, 10) * 60 + parseFloat(s)) * 1000;
  }
  return 0;
}

/**
 * Fallback parser for WebVTT subtitles.
 */
function parseVttWords(filePath, clipStartMs, clipEndMs) {
  const content = fs.readFileSync(filePath, 'utf8');
  const blocks = content.split(/\r?\n\r?\n/);
  const words = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const startMs = parseVttTimestamp(startRaw);
    const endMs = parseVttTimestamp(endRaw);
    if (endMs <= clipStartMs || startMs >= clipEndMs) continue;

    const rawText = lines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!rawText) continue;
    const tokens = rawText.split(' ').filter(Boolean);
    const span = Math.max(200, endMs - startMs);
    const perWord = span / tokens.length;

    tokens.forEach((tok, idx) => {
      const wStart = Math.max(clipStartMs, startMs + idx * perWord) - clipStartMs;
      const wEnd = Math.min(clipEndMs, startMs + (idx + 1) * perWord) - clipStartMs;
      if (wEnd > wStart + 20) {
        words.push({ text: tok, startMs: wStart, endMs: wEnd });
      }
    });
  }

  return words;
}

/**
 * Normalize word timings so words are strictly chronological and never overlap.
 */
function normalizeWords(rawWords) {
  if (!rawWords.length) return [];

  const sorted = [...rawWords].sort((a, b) => a.startMs - b.startMs);
  const cleaned = [];

  for (const w of sorted) {
    // Strip noisy YouTube sound-effect tags like [Musik], [Berdehem], [Tertawa]
    const cleanText = w.text.replace(/^\[.*\]$/, '').trim();
    if (!cleanText) continue;

    // Skip accidental duplicate word emitted at nearly the same timestamp (rolling captions)
    if (cleaned.length > 0) {
      const prev = cleaned[cleaned.length - 1];
      if (
        prev.text.toLowerCase() === cleanText.toLowerCase() &&
        Math.abs(w.startMs - prev.startMs) < 180
      ) {
        continue;
      }
    }
    cleaned.push({ ...w, text: cleanText });
  }

  // Clamp each word's endMs so it ends at or before the next word starts
  for (let i = 0; i < cleaned.length; i++) {
    const cur = cleaned[i];
    const next = cleaned[i + 1];
    // Cap overly long rolling event duration (e.g. YouTube 5s dDurationMs)
    cur.endMs = Math.min(cur.endMs, cur.startMs + 1200);
    if (next && cur.endMs > next.startMs) {
      cur.endMs = next.startMs;
    }
  }

  return cleaned.filter((w) => w.endMs > w.startMs + 20);
}

/**
 * Group word tokens into short punchy phrases (capped by both word count AND character length)
 * so long words never clip off the left/right edges of a 9:16 frame.
 */
function groupWordsIntoPhrases(words, maxWordsPerGroup = 3, maxGapMs = 650, maxChars = 22) {
  const groups = [];
  let current = [];
  let currentChars = 0;

  for (const w of words) {
    if (current.length > 0) {
      const prev = current[current.length - 1];
      const gap = w.startMs - prev.endMs;
      const nextChars = currentChars + 1 + w.text.length;
      if (current.length >= maxWordsPerGroup || nextChars > maxChars || gap > maxGapMs) {
        groups.push(current);
        current = [];
        currentChars = 0;
      }
    }
    current.push(w);
    currentChars += (current.length > 1 ? 1 : 0) + w.text.length;
  }
  if (current.length > 0) groups.push(current);

  return groups;
}

/**
 * Smart-Cut & Topic-Arc Expansion:
 * - Aligns clip start to a clean sentence/topic opening (searching up to -8s back).
 * - If the speaker is still mid-story at `endSec`, extends forward up to +35s (when allowExtend=true)
 *   until a real topic-ending pause (>= 600ms) or terminal punctuation is reached!
 */
function snapClipToSentences({
  subtitleFile,
  format,
  startSec,
  endSec,
  maxDurationSec = null,
  allowExtend = true,
}) {
  if (!subtitleFile || !fs.existsSync(subtitleFile)) {
    return { startSec, endSec, snapped: false };
  }

  const extendWindow = allowExtend ? 32 : 5;
  const winStartSec = Math.max(0, startSec - 8);
  const winEndSec = maxDurationSec
    ? Math.min(maxDurationSec, endSec + extendWindow)
    : endSec + extendWindow;
  const winStartMs = Math.round(winStartSec * 1000);
  const winEndMs = Math.round(winEndSec * 1000);

  const rawWords =
    format === 'json3'
      ? parseJson3Words(subtitleFile, winStartMs, winEndMs)
      : parseVttWords(subtitleFile, winStartMs, winEndMs);

  const words = normalizeWords(rawWords);
  if (words.length < 3) {
    return { startSec, endSec, snapped: false };
  }

  const absWords = words.map((w) => ({
    text: w.text,
    startMs: w.startMs + winStartMs,
    endMs: w.endMs + winStartMs,
  }));

  const targetStartMs = Math.round(startSec * 1000);
  const targetEndMs = Math.round(endSec * 1000);
  const punctEnd = /[.?!]$/;
  const hookStarters = /^(jadi|nah|tapi|terus|waktu|pernah|coba|sebenarnya|masalahnya|kalau|ketika)$/i;

  // 1. Find best sentence/topic start near targetStartMs [-7.0s .. +3.5s]
  let bestStartMs = targetStartMs;
  let bestStartScore = -Infinity;

  for (let i = 0; i < absWords.length; i++) {
    const w = absWords[i];
    const prev = absWords[i - 1];
    const delta = w.startMs - targetStartMs;
    if (delta < -7000 || delta > 3500) continue;

    const gapBefore = prev ? w.startMs - prev.endMs : 1000;
    const prevPunct = prev && punctEnd.test(prev.text);
    const isStarterWord = hookStarters.test(w.text.replace(/[^a-zA-Z]/g, ''));

    if (i > 0 && gapBefore < 280 && !prevPunct) continue;

    // Score boundary quality: longer pause + punctuation + starter word - distance penalty
    let score = Math.min(1200, gapBefore) * 0.6 - Math.abs(delta) * 0.12;
    if (prevPunct) score += 450;
    if (isStarterWord) score += 260;

    if (score > bestStartScore) {
      bestStartScore = score;
      bestStartMs = Math.max(0, w.startMs - 160);
    }
  }

  // 2. Find natural story/sentence completion near or after targetEndMs [-4.0s .. +extendWindow]
  let bestEndMs = targetEndMs;
  let bestEndScore = -Infinity;
  const maxEndSearchMs = targetEndMs + extendWindow * 1000;

  for (let i = 0; i < absWords.length; i++) {
    const w = absWords[i];
    const next = absWords[i + 1];
    const delta = w.endMs - targetEndMs;
    if (delta < -4000 || w.endMs > maxEndSearchMs) continue;

    // Ensure minimum 20s clip length
    if (w.endMs - bestStartMs < 20000) continue;

    const gapAfter = next ? next.startMs - w.endMs : 1200;
    const hasPunct = punctEnd.test(w.text);

    if (next && gapAfter < 320 && !hasPunct) continue;

    // Strong pause (>= 650ms) + punctuation indicates the speaker finished their point/punchline
    let score = Math.min(1500, gapAfter) * 0.75 - Math.abs(delta) * 0.06;
    if (hasPunct) score += 520;
    if (gapAfter >= 650 && hasPunct) score += 400;

    if (score > bestEndScore) {
      bestEndScore = score;
      bestEndMs = w.endMs + 280;
    }
  }

  if (maxDurationSec) {
    bestEndMs = Math.min(bestEndMs, Math.floor(maxDurationSec * 1000));
  }

  const finalStart = Number((bestStartMs / 1000).toFixed(2));
  const finalEnd = Number((bestEndMs / 1000).toFixed(2));

  if (finalEnd - finalStart < 5) {
    return { startSec, endSec, snapped: false };
  }

  const snapped = Math.abs(finalStart - startSec) >= 0.2 || Math.abs(finalEnd - endSec) >= 0.2;
  return { startSec: finalStart, endSec: finalEnd, snapped };
}

/**
 * Extract editable phrase cues, word-level tokens + plain transcript text for a clip range
 * (for UI word-by-word caption editor & AI hook).
 */
function extractEditableCues({
  subtitleFile,
  format,
  clipStartSec,
  clipEndSec,
  wordsPerLine = 3,
  timeOffsetMs = 0,
}) {
  if (!subtitleFile || !fs.existsSync(subtitleFile)) {
    return { cues: [], words: [], transcript: '' };
  }
  const clipStartMs = Math.round(clipStartSec * 1000);
  const clipEndMs = Math.round(clipEndSec * 1000);
  const offset = Math.max(-2000, Math.min(2000, Number(timeOffsetMs) || 0));

  const rawWords =
    format === 'json3'
      ? parseJson3Words(subtitleFile, clipStartMs, clipEndMs)
      : parseVttWords(subtitleFile, clipStartMs, clipEndMs);

  const words = normalizeWords(rawWords).map((w) => ({
    text: w.text,
    startMs: Math.max(0, Math.round(w.startMs + offset)),
    endMs: Math.max(20, Math.round(w.endMs + offset)),
  }));
  if (!words.length) return { cues: [], words: [], transcript: '' };

  const groups = groupWordsIntoPhrases(words, Math.max(1, Math.min(5, Number(wordsPerLine) || 3)));
  const cues = groups.map((g) => ({
    startMs: Math.round(g[0].startMs),
    endMs: Math.round(g[g.length - 1].endMs),
    text: g.map((w) => w.text).join(' '),
  }));

  const transcript = words.map((w) => w.text).join(' ');
  return { cues, words, transcript };
}

/**
 * Normalize user-edited word tokens [{ text, startMs, endMs, fontSize?, fontName?, color? }]
 * preserving per-word styling overrides from the interactive Word-by-Word Caption Editor.
 */
function normalizeCustomWords(customWords) {
  const cleaned = [];
  for (const w of customWords) {
    const text = String(w.text || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const startMs = Math.max(0, Number(w.startMs) || 0);
    const endMs = Math.max(startMs + 60, Number(w.endMs) || startMs + 320);
    cleaned.push({
      text,
      startMs,
      endMs,
      fontSize: w.fontSize ? Number(w.fontSize) : null,
      fontName: w.fontName ? String(w.fontName) : null,
      color: w.color ? String(w.color) : null,
    });
  }
  cleaned.sort((a, b) => a.startMs - b.startMs);
  for (let i = 0; i < cleaned.length; i++) {
    const next = cleaned[i + 1];
    if (next && cleaned[i].endMs > next.startMs) {
      cleaned[i].endMs = Math.max(cleaned[i].startMs + 40, next.startMs);
    }
  }
  return cleaned;
}

/**
 * Convert user-edited phrase cues [{ startMs, endMs, text }] into word-level tokens
 * so karaoke highlight still works smoothly on edited text!
 */
function expandCustomCuesToWords(customCues) {
  const words = [];
  for (const cue of customCues) {
    const startMs = Math.max(0, Number(cue.startMs) || 0);
    const endMs = Math.max(startMs + 80, Number(cue.endMs) || startMs + 1000);
    const tokens = String(cue.text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean);
    if (!tokens.length) continue;

    const perWord = (endMs - startMs) / tokens.length;
    tokens.forEach((tok, idx) => {
      words.push({
        text: tok,
        startMs: startMs + idx * perWord,
        endMs: startMs + (idx + 1) * perWord,
      });
    });
  }
  return normalizeWords(words);
}

function formatWordCase(text, textCase = 'lower') {
  const s = String(text || '');
  if (textCase === 'lower') return s.toLowerCase();
  if (textCase === 'upper') return s.toUpperCase();
  if (textCase === 'title') {
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  return s;
}

/**
 * Generate an ASS subtitle file with active-word karaoke highlight (SOCL Visuals / OpusClip style),
 * supporting Mixed Sans + Italic Serif Highlight, aa/AA/Aa text case, 1W-5W grouping, and 9:16 or 1:1 aspect ratio.
 */
function generateAssSubtitle({
  subtitleFile,
  format,
  customCues = null,
  customWords = null,
  outputAssPath,
  clipStartSec,
  clipEndSec,
  fontsDir = null,
  style = {},
}) {
  const clipStartMs = Math.round(clipStartSec * 1000);
  const clipEndMs = Math.round(clipEndSec * 1000);
  const timeOffsetMs = Math.max(-2000, Math.min(2000, Number(style.timeOffsetMs) || 0));

  let words;
  if (Array.isArray(customWords) && customWords.length > 0) {
    words = normalizeCustomWords(customWords);
  } else if (Array.isArray(customCues) && customCues.length > 0) {
    words = expandCustomCuesToWords(customCues);
  } else {
    const rawWords =
      format === 'json3'
        ? parseJson3Words(subtitleFile, clipStartMs, clipEndMs)
        : parseVttWords(subtitleFile, clipStartMs, clipEndMs);
    words = normalizeWords(rawWords);
  }

  if (timeOffsetMs !== 0) {
    words = words
      .map((w) => ({
        ...w,
        startMs: Math.max(0, w.startMs + timeOffsetMs),
        endMs: Math.max(40, w.endMs + timeOffsetMs),
      }))
      .filter((w) => w.endMs > w.startMs + 20);
  }

  if (words.length === 0) {
    return { count: 0, path: null };
  }

  // Map font key / family name to exact internal OpenType Family Name recognized by FFmpeg libass
  const FONT_FAMILY_MAP = {
    'Montserrat ExtraBold': { file: 'Montserrat-ExtraBold.ttf', family: 'Montserrat ExtraBold' },
    'Poppins ExtraBold': { file: 'Poppins-ExtraBold.ttf', family: 'Poppins ExtraBold' },
    'Plus Jakarta Sans': { file: 'PlusJakartaSans-ExtraBold.ttf', family: 'Plus Jakarta Sans' },
    Anton: { file: 'Anton-Regular.ttf', family: 'Anton' },
    'Bebas Neue': { file: 'BebasNeue-Regular.ttf', family: 'Bebas Neue' },
    Oswald: { file: 'Oswald-Bold.ttf', family: 'Oswald' },
    Bangers: { file: 'Bangers-Regular.ttf', family: 'Bangers' },
    'Space Grotesk': { file: 'SpaceGrotesk-Bold.ttf', family: 'Space Grotesk' },
    'Playfair Display': { file: 'PlayfairDisplay-BoldItalic.ttf', family: 'Playfair Display' },
  };

  const resolveBundledFont = (requestedName, fallbackFamily = 'DejaVu Sans') => {
    const entry = FONT_FAMILY_MAP[requestedName];
    if (entry && fontsDir && fs.existsSync(path.join(fontsDir, entry.file))) {
      return entry.family;
    }
    if (fontsDir && fs.existsSync(path.join(fontsDir, 'Montserrat-ExtraBold.ttf'))) {
      return 'Montserrat ExtraBold';
    }
    return fallbackFamily;
  };

  const fontName = resolveBundledFont(style.fontName || 'Montserrat ExtraBold', 'DejaVu Sans');
  const serifFontName = resolveBundledFont('Playfair Display', 'DejaVu Serif');
  const highlightFontMode = style.highlightFontMode || 'serif-italic'; // 'serif-italic' | 'sans-bold' | 'bangers' | 'anton'
  const textCase = style.textCase || (style.uppercase === false ? 'lower' : 'lower'); // 'lower' (aa) | 'upper' (AA) | 'title' (Aa)

  const isSquare = style.aspectRatio === '1:1';
  const isTwoThree = style.aspectRatio === '2:3';
  const isFourFive = style.aspectRatio === '4:5';
  const isWide = style.aspectRatio === '16:9';
  const playResX = isWide ? 1920 : 1080;
  const playResY = isSquare ? 1080 : isFourFive ? 1350 : isTwoThree ? 1620 : isWide ? 1080 : 1920;

  const fontSize = Math.max(36, Math.min(92, Number(style.fontSize) || 58));
  const primaryHex = style.primaryColor || '#FFFFFF';
  const highlightHex = style.highlightColor || '#C8FF00';
  const outlineHex = style.outlineColor || '#000000';
  const rawMarginV = Math.max(100, Math.min(1400, Number(style.marginV) || 420));
  const marginV = Math.round((rawMarginV / 1920) * playResY);

  const popAnimation = style.popAnimation !== false;
  const borderMode = style.borderMode || 'outline'; // 'outline' | 'box' | 'glow' | 'plain' | 'subtract'
  const wordsPerLine = Math.max(1, Math.min(5, Number(style.wordsPerLine) || 3));

  const primaryAss = borderMode === 'subtract' ? hexToAssColor('#111111') : hexToAssColor(primaryHex);
  const highlightAss = borderMode === 'subtract' ? hexToAssColor('#000000') : hexToAssColor(highlightHex);
  const outlineAss = borderMode === 'subtract' ? hexToAssColor('#FFFFFF') : hexToAssColor(outlineHex);
  const shadowAss =
    borderMode === 'box'
      ? hexToAssColor('#000000', '50')
      : borderMode === 'subtract'
        ? hexToAssColor(highlightHex, '18')
        : borderMode === 'plain'
          ? hexToAssColor('#000000', '88')
          : hexToAssColor('#000000', '64');
  const assBorderStyle = borderMode === 'box' || borderMode === 'subtract' ? 3 : 1;
  const assOutline =
    borderMode === 'box'
      ? 14
      : borderMode === 'subtract'
        ? 12
        : borderMode === 'glow'
          ? 7
          : borderMode === 'plain'
            ? 1.5
            : 5;
  const assShadow =
    borderMode === 'box' || borderMode === 'glow' || borderMode === 'subtract'
      ? 0
      : borderMode === 'plain'
        ? 2
        : 4;

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${fontName},${fontSize},${primaryAss},${highlightAss},${borderMode === 'box' || borderMode === 'subtract' ? shadowAss : outlineAss},${shadowAss},-1,0,0,0,100,100,0,0,${assBorderStyle},${assOutline},${assShadow},2,80,80,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const groups = groupWordsIntoPhrases(words, wordsPerLine);
  const cues = [];

  for (let gIdx = 0; gIdx < groups.length; gIdx++) {
    const group = groups[gIdx];
    const nextGroup = groups[gIdx + 1];

    for (let activeIdx = 0; activeIdx < group.length; activeIdx++) {
      const activeWord = group[activeIdx];
      const nextWord = group[activeIdx + 1];
      const startMs = activeWord.startMs;

      let endMs = nextWord ? nextWord.startMs : activeWord.endMs;
      if (!nextWord && nextGroup && nextGroup[0] && endMs > nextGroup[0].startMs) {
        endMs = nextGroup[0].startMs;
      }

      if (endMs <= startMs + 20) continue;

      const linePrefix =
        popAnimation && activeIdx === 0
          ? '{\\fscx94\\fscy94\\t(0,65,\\fscx100\\fscy100)}'
          : '';

      const glowTag = borderMode === 'glow' ? '\\blur2' : '';
      let activeFontFamily = fontName;
      let useItalicTag = false;
      if (highlightFontMode === 'serif-italic') {
        activeFontFamily = serifFontName;
        useItalicTag = true;
      } else if (highlightFontMode === 'bangers') {
        activeFontFamily = resolveBundledFont('Bangers', fontName);
      } else if (highlightFontMode === 'anton') {
        activeFontFamily = resolveBundledFont('Anton', fontName);
      }
      const needsFontSwitch = activeFontFamily !== fontName || useItalicTag;
      const fontOpen = needsFontSwitch
        ? `\\fn${activeFontFamily}${useItalicTag ? '\\i1' : '\\i0'}`
        : '';
      const fontClose = needsFontSwitch ? `\\fn${fontName}\\i0` : '';
      const scaleActive = useItalicTag ? '122' : '112';
      const scaleBurst = useItalicTag ? '130' : '118';

      const rendered =
        linePrefix +
        group
          .map((w, idx) => {
            const clean = escapeAssText(formatWordCase(w.text, textCase));
            const customSizeTag = w.fontSize ? `\\fs${Math.max(24, Math.min(130, Math.round(w.fontSize)))}` : '';
            const customSizeReset = w.fontSize ? `\\fs${fontSize}` : '';
            const customFontFamily = w.fontName ? resolveBundledFont(w.fontName, fontName) : null;
            const customFontTag = customFontFamily ? `\\fn${customFontFamily}${w.fontName === 'Playfair Display' ? '\\i1' : '\\i0'}` : '';
            const customFontReset = customFontFamily ? `\\fn${fontName}\\i0` : '';
            const customColorTag = w.color ? `\\c${hexToAssColor(w.color)}` : '';

            if (idx === activeIdx) {
              const effColor = customColorTag || `\\c${highlightAss}`;
              const effFontOpen = customFontTag || fontOpen;
              const effFontClose = customFontReset || fontClose;
              if (popAnimation) {
                return `{${effColor}${effFontOpen}${customSizeTag}${glowTag}\\fscx${scaleBurst}\\fscy${scaleBurst}\\t(0,85,\\fscx${scaleActive}\\fscy${scaleActive})}${clean}{\\c${primaryAss}${effFontClose}${customSizeReset}\\blur0\\fscx100\\fscy100}`;
              }
              return `{${effColor}${effFontOpen}${customSizeTag}${glowTag}\\fscx${scaleActive}\\fscy${scaleActive}}${clean}{\\c${primaryAss}${effFontClose}${customSizeReset}\\blur0\\fscx100\\fscy100}`;
            }

            if (customSizeTag || customFontTag || customColorTag) {
              return `{${customColorTag}${customFontTag}${customSizeTag}}${clean}{\\c${primaryAss}${customFontReset}${customSizeReset}}`;
            }
            return clean;
          })
          .join(' ');

      cues.push({ startMs, endMs, text: rendered });
    }
  }

  // Final strict non-overlap pass (guarantees at most 1 Dialogue line is active at any millisecond)
  cues.sort((a, b) => a.startMs - b.startMs);
  const dialogueLines = [];
  for (let i = 0; i < cues.length; i++) {
    const cur = cues[i];
    const next = cues[i + 1];
    let endMs = cur.endMs;
    if (next && endMs > next.startMs) {
      endMs = next.startMs;
    }
    // Round to ASS centisecond precision (10ms) and ensure strictly non-overlapping
    const startCs = Math.round(cur.startMs / 10) * 10;
    let endCs = Math.round(endMs / 10) * 10;
    if (next) {
      const nextStartCs = Math.round(next.startMs / 10) * 10;
      if (endCs > nextStartCs) endCs = nextStartCs;
    }
    if (endCs <= startCs + 10) continue;

    dialogueLines.push(
      `Dialogue: 0,${formatAssTime(startCs)},${formatAssTime(endCs)},Default,,0,0,0,,${cur.text}`
    );
  }

  fs.writeFileSync(outputAssPath, [...header, ...dialogueLines].join('\n'), 'utf8');
  return { count: dialogueLines.length, path: outputAssPath };
}

module.exports = {
  generateAssSubtitle,
  snapClipToSentences,
  extractEditableCues,
};
