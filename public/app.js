const state = {
  sourceMode: 'youtube',
  clipMode: 'auto', // 'auto' | 'manual' | 'ai'
  clipFilter: 'all', // 'all' | 'hot' | 'selected'
  aspectRatio: '9:16', // '9:16' | '2:3' | '1:1'
  video: null,
  localVideo: null,
  thumbImg: null,
  wmLogoImg: null,
  activeStream: null,
  activeJobId: null,
  selectedClips: new Set(),
  batchClipTitles: {},
  customSubtitleCues: null,
  customSubtitleWords: null,
  selectedWordIdx: -1,
  captionEditCount: 0,
  lastOutputCount: 0,
  gallerySupported: false,
  isDraggingTimeline: false,
  editorPos: {
    titleX: 0.5,
    titleY: 0.075,
    titleScale: 1.0,
    wmX: 0.5,
    wmY: 0.88,
  },
  selectedLayer: null,
  draggingLayer: null,
  dragOffset: { dx: 0, dy: 0 },
  snapCenterX: false,
  hitBoxes: { title: null, subtitle: null, watermark: null },
};

const el = (id) => document.getElementById(id);

function showToast(msg, ms = 2800) {
  const t = el('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), ms);
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatBytes(bytes) {
  if (!bytes) return '0.0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function getTotalMediaDuration() {
  if (state.sourceMode === 'local' && state.localVideo) {
    return Math.max(10, Number(state.localVideo.duration) || 60);
  }
  if (state.video && state.video.duration) {
    return Math.max(10, Number(state.video.duration) || 60);
  }
  return Math.max(60, (Number(el('endSec').value) || 35) * 2);
}

// 1. Storage & BGM Initialization
async function loadStorage() {
  try {
    const res = await fetch('/api/storage');
    const data = await res.json();
    state.gallerySupported = Boolean(data.gallerySupported);
    el('storageText').textContent = `CACHE ${formatBytes(data.cacheBytes)}`;
  } catch {
    // Ignore
  }
}

async function loadBgmList() {
  try {
    const res = await fetch('/api/bgm');
    const data = await res.json();
    const sel = el('bgmSelect');
    const current = sel.value;
    sel.innerHTML = '<option value="">None (Voice Only)</option>';
    for (const item of data.items || []) {
      const opt = document.createElement('option');
      opt.value = item.name;
      opt.textContent = `${item.name} (${formatBytes(item.sizeBytes)})`;
      sel.appendChild(opt);
    }
    if (current) sel.value = current;
  } catch {
    // Ignore
  }
}

// 2. Interactive Timeline & Heatmap Scrubber
function renderTimeline() {
  const canvas = el('timelineCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const totalDur = getTotalMediaDuration();

  const startSec = Math.max(0, Number(el('startSec').value) || 0);
  const endSec = Math.min(totalDur, Math.max(startSec + 3, Number(el('endSec').value) || 35));

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#060807';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#161b18';
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    const gx = Math.round((w * i) / 10) + 0.5;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }

  const heatmap = state.video && Array.isArray(state.video.heatmap) ? state.video.heatmap : [];
  if (heatmap.length > 0) {
    for (const pt of heatmap) {
      const x0 = (pt.start / totalDur) * w;
      const x1 = Math.max(x0 + 2, (pt.end / totalDur) * w);
      const barH = Math.max(4, pt.value * (h - 14));
      ctx.fillStyle = 'rgba(200, 255, 0, 0.28)';
      ctx.fillRect(x0, h - barH, x1 - x0 - 1, barH);
    }
  } else {
    ctx.fillStyle = '#141916';
    const bars = 48;
    const step = w / bars;
    for (let i = 0; i < bars; i++) {
      const bh = 8 + ((Math.sin(i * 0.7) + 1) * 0.5) * 18;
      ctx.fillRect(i * step + 1, h - bh - 4, step - 2, bh);
    }
  }

  if (state.video && Array.isArray(state.video.suggestedClips)) {
    for (const idx of state.selectedClips) {
      const clip = state.video.suggestedClips[idx];
      if (!clip) continue;
      const cx0 = (clip.start / totalDur) * w;
      const cx1 = (clip.end / totalDur) * w;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(cx0, 2, Math.max(3, cx1 - cx0), 6);
    }
  }

  const inX = Math.max(0, Math.min(w - 4, (startSec / totalDur) * w));
  const outX = Math.max(inX + 4, Math.min(w, (endSec / totalDur) * w));

  ctx.fillStyle = 'rgba(200, 255, 0, 0.15)';
  ctx.fillRect(inX, 0, outX - inX, h);

  ctx.strokeStyle = '#c8ff00';
  ctx.lineWidth = 2;
  ctx.strokeRect(inX + 1, 1, Math.max(2, outX - inX - 2), h - 2);

  ctx.fillStyle = '#c8ff00';
  ctx.fillRect(inX, 0, 5, h);
  ctx.fillRect(outX - 5, 0, 5, h);

  el('timelineCursorInfo').textContent = `Mulai ${formatDuration(startSec)} — Selesai ${formatDuration(endSec)} (${Math.round(endSec - startSec)} detik)`;
}

function scrubTimelineAtEvent(ev) {
  const canvas = el('timelineCanvas');
  const rect = canvas.getBoundingClientRect();
  const relX = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
  const totalDur = getTotalMediaDuration();

  const curStart = Number(el('startSec').value) || 0;
  const curEnd = Number(el('endSec').value) || 35;
  const clipSpan = Math.max(5, curEnd - curStart);

  const newStart = Math.round(Math.max(0, Math.min(totalDur - clipSpan, relX * totalDur - clipSpan / 2)));
  const newEnd = Math.min(Math.floor(totalDur), newStart + clipSpan);

  el('startSec').value = newStart;
  el('endSec').value = newEnd;
  renderTimeline();
}

// 3. Reference Monitor & Layer Exporter (Supports 9:16 & 1:1, Gaming Split, 6 Title Styles, Logo + Multi-line Watermark)
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        current = words.slice(i).join(' ');
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function getSelectedBaseFontCss() {
  const name = el('subFontName') ? el('subFontName').value : 'Montserrat ExtraBold';
  return `"${name}", system-ui, -apple-system, sans-serif`;
}

function drawWhiteBarHeader(ctx, width, height, text) {
  const barY = Math.round(height * 0.18);
  const barH = Math.round(height * 0.095);

  const grad = ctx.createLinearGradient(0, barY, width, barY + barH);
  grad.addColorStop(0, '#cfd4dc');
  grad.addColorStop(0.22, '#f5f6f8');
  grad.addColorStop(0.78, '#f5f6f8');
  grad.addColorStop(1, '#d8cfd4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, barY, width, barH);

  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(0, barY + barH - 2, width, 2);

  const label = (text || 'JUDUL BAR PUTIH DI SINI').toUpperCase();
  const fontSize = Math.round(width * 0.064);
  const baseFont = getSelectedBaseFontCss();
  ctx.save();
  ctx.font = `900 ${fontSize}px ${baseFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const lines = wrapCanvasText(ctx, label, width * 0.88, 2);
  const lineH = fontSize * 1.15;
  const startY = barY + barH / 2 - ((lines.length - 1) * lineH) / 2;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineH;
    ctx.lineWidth = Math.max(6, Math.round(width * 0.016));
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(line, width / 2, y, width * 0.92);
    ctx.fillStyle = '#111111';
    ctx.fillText(line, width / 2, y, width * 0.92);
  });
  ctx.restore();
}

function drawStyledTitleCard(
  ctx,
  width,
  height,
  text,
  styleMode,
  accentColor,
  { recordHitBox = false } = {}
) {
  const padX = width * 0.07;
  const maxW = width - padX * 2;
  const topY = height * (state.editorPos.titleY ?? 0.075);
  const offsetX = ((state.editorPos.titleX ?? 0.5) - 0.5) * width;
  const tScale = Math.max(0.65, Math.min(1.55, Number(state.editorPos.titleScale) || 1.0));
  const baseFont = getSelectedBaseFontCss();

  if (recordHitBox) {
    const estW = Math.min(width * 0.92, maxW * tScale);
    const estH = Math.round(height * 0.13 * tScale);
    state.hitBoxes.title = {
      x: width / 2 + offsetX - estW / 2,
      y: topY - 6,
      w: estW,
      h: estH,
    };
  }

  ctx.save();
  ctx.translate(width / 2 + offsetX, topY);
  ctx.scale(tScale, tScale);
  ctx.translate(-width / 2, -topY);
  if (styleMode === 'acid-tag') {
    // SOCL Visuals signature: small acid-lime tag pill + clean bold white 2-line headline
    const cat = (el('aiScoreBadge') ? el('aiScoreBadge').textContent : '#HIGHLIGHT').split('★')[0].trim();
    const tagFont = Math.round(width * 0.028);
    ctx.font = `800 ${tagFont}px ${baseFont}`;
    const tagW = ctx.measureText(cat).width + width * 0.05;
    const tagH = Math.round(height * 0.028);
    ctx.fillStyle = accentColor;
    drawRoundedRect(ctx, padX, topY, tagW, tagH, 4);
    ctx.fill();
    ctx.fillStyle = '#090b0a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cat, padX + tagW / 2, topY + tagH / 2 + 1);

    const headFont = Math.round(width * 0.048);
    ctx.font = `800 ${headFont}px ${baseFont}`;
    ctx.textAlign = 'left';
    const lines = wrapCanvasText(ctx, text, maxW, 2);
    lines.forEach((line, idx) => {
      const y = topY + tagH + headFont * 0.8 + idx * (headFont * 1.18);
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = idx === 1 ? accentColor : '#ffffff';
      ctx.fillText(line, padX, y, maxW);
    });
  } else if (styleMode === 'editorial') {
    const headFont = Math.round(width * 0.054);
    ctx.font = `italic 700 ${headFont}px "Playfair Display", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapCanvasText(ctx, text, maxW, 2);
    lines.forEach((line, idx) => {
      const y = topY + headFont * 0.7 + idx * (headFont * 1.15);
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = idx === 0 ? '#ffffff' : accentColor;
      ctx.fillText(line, width / 2, y, maxW);
    });
  } else if (styleMode === 'minimal') {
    const headFont = Math.round(width * 0.044);
    ctx.font = `700 ${headFont}px ${baseFont}`;
    ctx.fillStyle = accentColor;
    ctx.fillRect(padX, topY, width * 0.14, 4);
    ctx.textAlign = 'left';
    const lines = wrapCanvasText(ctx, text, maxW, 2);
    lines.forEach((line, idx) => {
      const y = topY + headFont + idx * (headFont * 1.18);
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, padX, y, maxW);
    });
  } else if (styleMode === 'boxed') {
    const headFont = Math.round(width * 0.044);
    ctx.font = `800 ${headFont}px ${baseFont}`;
    const lines = wrapCanvasText(ctx, text, maxW - width * 0.08, 2);
    const boxH = lines.length * (headFont * 1.25) + height * 0.03;
    ctx.fillStyle = 'rgba(10, 12, 11, 0.82)';
    drawRoundedRect(ctx, padX, topY, maxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      const y = topY + boxH / 2 - ((lines.length - 1) * headFont * 0.6) + idx * (headFont * 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, width / 2, y, maxW - width * 0.08);
    });
  } else if (styleMode === 'black-white') {
    // Hitam di Putih (Viral high-contrast white strip with bold black ink)
    const headFont = Math.round(width * 0.048);
    ctx.font = `900 ${headFont}px ${baseFont}`;
    const lines = wrapCanvasText(ctx, text.toUpperCase(), maxW - width * 0.08, 2);
    const boxH = lines.length * (headFont * 1.24) + height * 0.026;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    drawRoundedRect(ctx, padX, topY, maxW, boxH, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      const y = topY + boxH / 2 - ((lines.length - 1) * headFont * 0.6) + idx * (headFont * 1.2);
      ctx.fillStyle = '#111111';
      ctx.fillText(line, width / 2, y, maxW - width * 0.08);
    });
  } else if (styleMode === 'yellow-hi') {
    // Kuning Stabilo highlighter block behind each headline line
    const headFont = Math.round(width * 0.048);
    ctx.font = `900 ${headFont}px ${baseFont}`;
    const lines = wrapCanvasText(ctx, text.toUpperCase(), maxW - width * 0.06, 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      const tw = Math.min(maxW, ctx.measureText(line).width + width * 0.08);
      const lh = headFont * 1.32;
      const ly = topY + idx * (lh + 8);
      ctx.fillStyle = '#ffe600';
      drawRoundedRect(ctx, (width - tw) / 2, ly, tw, lh, 5);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.fillText(line, width / 2, ly + lh / 2 + 1, maxW - width * 0.06);
    });
  } else if (styleMode === 'news-bar') {
    // Breaking News Red Tag + Bold White Headline on Dark Strip
    const badgeFont = Math.round(width * 0.028);
    ctx.font = `900 ${badgeFont}px ${baseFont}`;
    const bw = ctx.measureText('BREAKING').width + width * 0.06;
    const bh = Math.round(height * 0.028);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(padX, topY, bw, bh);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BREAKING', padX + bw / 2, topY + bh / 2 + 1);

    const headFont = Math.round(width * 0.045);
    ctx.font = `800 ${headFont}px ${baseFont}`;
    const lines = wrapCanvasText(ctx, text.toUpperCase(), maxW - width * 0.06, 2);
    const boxH = lines.length * (headFont * 1.24) + height * 0.024;
    ctx.fillStyle = 'rgba(12, 12, 14, 0.9)';
    ctx.fillRect(padX, topY + bh, maxW, boxH);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(padX, topY + bh, 6, boxH);

    ctx.textAlign = 'left';
    lines.forEach((line, idx) => {
      const y = topY + bh + boxH / 2 - ((lines.length - 1) * headFont * 0.6) + idx * (headFont * 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, padX + width * 0.04, y, maxW - width * 0.08);
    });
  } else if (styleMode === 'neon-glow') {
    const headFont = Math.round(width * 0.052);
    ctx.font = `900 ${headFont}px ${baseFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapCanvasText(ctx, text.toUpperCase(), maxW, 2);
    lines.forEach((line, idx) => {
      const y = topY + headFont * 0.75 + idx * (headFont * 1.2);
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 18;
      ctx.lineWidth = Math.max(4, width * 0.008);
      ctx.strokeStyle = '#090b0a';
      ctx.strokeText(line, width / 2, y, maxW);
      ctx.fillStyle = idx === 0 ? '#ffffff' : accentColor;
      ctx.fillText(line, width / 2, y, maxW);
    });
  } else {
    // Classic Accent Pill
    const label = text.toUpperCase();
    const fontSize = Math.round(width * 0.046);
    ctx.font = `900 ${fontSize}px ${baseFont}`;
    const textW = ctx.measureText(label).width;
    const boxW = Math.min(width * 0.86, Math.max(width * 0.36, textW + width * 0.12));
    const boxH = height * 0.056;
    const boxX = (width - boxW) / 2;

    ctx.fillStyle = accentColor;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = width * 0.025;
    drawRoundedRect(ctx, boxX, topY, boxW, boxH, boxH * 0.35);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#090b0a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, topY + boxH / 2 + 1, boxW - width * 0.08);
  }
  ctx.restore();
}

function drawWatermarkLayer(
  ctx,
  width,
  height,
  { forceDraw = false, previewBadge = false, recordHitBox = false } = {}
) {
  if (!el('enableWatermark').checked) return;

  const motion = el('wmMotion') ? el('wmMotion').value : 'static';
  if (!forceDraw && motion !== 'static') return;

  const pos = el('wmPosition').value;
  const scale = (Number(el('wmScale').value) || 100) / 100;
  const op1 = (Number(el('wmOpacity1').value) || 90) / 100;
  const op2 = (Number(el('wmOpacity2').value) || 60) / 100;
  const line1 = el('watermarkText').value.trim();
  const line2 = el('watermarkText2').value.trim();
  const sticker = el('wmSticker') ? el('wmSticker').value.trim() : '';
  const hasLogo = state.wmLogoImg && state.wmLogoImg.complete && state.wmLogoImg.naturalWidth > 0;

  if (!hasLogo && !line1 && !line2 && !sticker) return;

  let anchorX = width / 2;
  let anchorY = height * 0.90;
  let align = 'center';

  if (pos === 'custom') {
    anchorX = width * (state.editorPos.wmX ?? 0.5);
    anchorY = height * (state.editorPos.wmY ?? 0.88);
    align = 'center';
  } else if (pos === 'top-left') {
    anchorX = width * 0.07;
    anchorY = height * 0.06;
    align = 'left';
  } else if (pos === 'top-right') {
    anchorX = width * 0.93;
    anchorY = height * 0.06;
    align = 'right';
  } else if (pos === 'top-center') {
    anchorX = width / 2;
    anchorY = height * 0.06;
    align = 'center';
  } else if (pos === 'bottom-right') {
    anchorX = width * 0.93;
    anchorY = height * 0.89;
    align = 'right';
  }

  if (previewBadge && motion !== 'static') {
    anchorX = width * 0.5;
    anchorY = height * 0.14;
    align = 'center';
  }

  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  const startY = anchorY;
  let curY = anchorY;
  let maxBlockW = width * 0.24 * scale;

  if (sticker) {
    const sf = Math.round(width * 0.09 * scale);
    ctx.font = `${sf}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.globalAlpha = op1;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.fillText(sticker, anchorX, curY);
    maxBlockW = Math.max(maxBlockW, sf * 1.25);
    curY += sf * 1.05;
  }

  if (hasLogo) {
    const img = state.wmLogoImg;
    const targetH = Math.round(width * 0.075 * scale);
    const targetW = Math.round((img.naturalWidth / img.naturalHeight) * targetH);
    let drawX = anchorX - targetW / 2;
    if (align === 'left') drawX = anchorX;
    if (align === 'right') drawX = anchorX - targetW;

    ctx.globalAlpha = op1;
    ctx.drawImage(img, drawX, curY, targetW, targetH);
    maxBlockW = Math.max(maxBlockW, targetW);
    curY += targetH + 6;
  }

  if (line1) {
    const f1 = Math.round(width * 0.036 * scale);
    ctx.font = `700 ${f1}px system-ui, sans-serif`;
    ctx.globalAlpha = op1;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 6;
    ctx.fillText(line1, anchorX, curY);
    maxBlockW = Math.max(maxBlockW, ctx.measureText(line1).width + 16);
    curY += f1 * 1.2;
  }

  if (line2) {
    const f2 = Math.round(width * 0.026 * scale);
    ctx.font = `600 ${f2}px system-ui, sans-serif`;
    ctx.globalAlpha = op2;
    ctx.fillStyle = '#e2e8f0';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 5;
    ctx.fillText(line2, anchorX, curY);
    maxBlockW = Math.max(maxBlockW, ctx.measureText(line2).width + 16);
    curY += f2 * 1.25;
  }

  if (recordHitBox) {
    let bx = anchorX - maxBlockW / 2;
    if (align === 'left') bx = anchorX - 6;
    if (align === 'right') bx = anchorX - maxBlockW + 6;
    state.hitBoxes.watermark = {
      x: bx,
      y: startY - 6,
      w: maxBlockW + 12,
      h: Math.max(36, curY - startY + 12),
    };
  }

  if (previewBadge && motion !== 'static') {
    const badge = motion === 'bounce' ? 'ANTI-CR BOUNCE' : 'ANTI-CR FLOAT';
    const bf = Math.max(10, Math.round(width * 0.02));
    ctx.globalAlpha = 0.85;
    ctx.font = `800 ${bf}px monospace`;
    ctx.fillStyle = '#c8ff00';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 4;
    ctx.fillText(badge, anchorX, anchorY - bf * 1.35);
  }

  ctx.restore();
}

function exportFloatingWatermarkPng() {
  if (!el('enableWatermark').checked) return null;
  const motion = el('wmMotion') ? el('wmMotion').value : 'static';
  if (motion === 'static') return null;

  const scale = (Number(el('wmScale').value) || 100) / 100;
  const op1 = (Number(el('wmOpacity1').value) || 90) / 100;
  const op2 = (Number(el('wmOpacity2').value) || 60) / 100;
  const line1 = el('watermarkText').value.trim();
  const line2 = el('watermarkText2').value.trim();
  const sticker = el('wmSticker') ? el('wmSticker').value.trim() : '';
  const hasLogo = state.wmLogoImg && state.wmLogoImg.complete && state.wmLogoImg.naturalWidth > 0;
  if (!hasLogo && !line1 && !line2 && !sticker) return null;

  const refW = 1080;
  const c = document.createElement('canvas');
  c.width = 460;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const cx = c.width / 2;
  let curY = 14;

  if (sticker) {
    const sf = Math.round(refW * 0.095 * scale);
    ctx.font = `${sf}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.globalAlpha = op1;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(sticker, cx, curY);
    curY += sf * 1.08;
  }

  if (hasLogo) {
    const img = state.wmLogoImg;
    const targetH = Math.round(refW * 0.075 * scale);
    const targetW = Math.min(c.width - 24, Math.round((img.naturalWidth / img.naturalHeight) * targetH));
    ctx.globalAlpha = op1;
    ctx.drawImage(img, cx - targetW / 2, curY, targetW, targetH);
    curY += targetH + 8;
  }

  if (line1) {
    const f1 = Math.round(refW * 0.036 * scale);
    ctx.font = `700 ${f1}px system-ui, sans-serif`;
    ctx.globalAlpha = op1;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 8;
    ctx.fillText(line1, cx, curY, c.width - 20);
    curY += f1 * 1.25;
  }

  if (line2) {
    const f2 = Math.round(refW * 0.026 * scale);
    ctx.font = `600 ${f2}px system-ui, sans-serif`;
    ctx.globalAlpha = op2;
    ctx.fillStyle = '#e2e8f0';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText(line2, cx, curY, c.width - 20);
    curY += f2 * 1.25;
  }

  const trimH = Math.max(40, Math.min(c.height, Math.ceil(curY + 14)));
  const out = document.createElement('canvas');
  out.width = c.width;
  out.height = trimH;
  out.getContext('2d').drawImage(c, 0, 0);
  return out.toDataURL('image/png');
}

function getPreviewCssFilter() {
  const look = el('videoLook') ? el('videoLook').value : 'crisp';
  if (look === 'warm') return 'contrast(1.07) saturate(1.15) sepia(0.08)';
  if (look === 'vivid') return 'contrast(1.14) saturate(1.25)';
  if (look === 'cinema') return 'contrast(1.1) saturate(0.92)';
  if (look === 'bw') return 'grayscale(1) contrast(1.18)';
  if (look === 'crisp') return 'contrast(1.06) saturate(1.1)';
  return 'none';
}

function detectThumbFacecamCenter(img) {
  if (state._thumbCamCache && state._thumbCamCache.src === img.src) {
    return state._thumbCamCache;
  }
  try {
    const W = 120;
    const H = 68;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0, W, H);
    const data = cx.getImageData(0, 0, W, H).data;

    const score = new Float32Array(W * H);
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const p = (y * W + x) * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const isSkin =
          r > 85 &&
          g > 40 &&
          b > 24 &&
          r > g &&
          g > b &&
          maxC - minC > 14 &&
          r - g > 10 &&
          r - g < 95;
        if (!isSkin) continue;

        let s = 1.0;
        // Penalize center gameplay crosshair
        if (x >= W * 0.36 && x <= W * 0.64 && y >= H * 0.24 && y <= H * 0.56) {
          s *= 0.15;
        }
        score[y * W + x] = s;
      }
    }

    const winW = 9;
    const winH = 10;
    let best = 0;
    let bx = Math.round(W * 0.89);
    let by = Math.round(H * 0.77);
    for (let wy = 4; wy <= H - winH - 8; wy += 2) {
      for (let wx = 4; wx <= W - winW - 4; wx += 2) {
        const cxMid = wx + winW / 2;
        const normX = cxMid / W;
        // Restrict strictly to outer 22% Left or outer 22% Right facecam margin!
        if (normX > 0.22 && normX < 0.78) continue;

        let coreSkin = 0;
        for (let y = wy; y < wy + winH; y++) {
          for (let x = wx; x < wx + winW; x++) {
            coreSkin += score[y * W + x];
          }
        }
        const meanCore = coreSkin / (winW * winH);
        if (meanCore < 0.14) continue;

        // Lateral check + Clothed-Torso below head check (rejects continuous brown dirt roads)
        let outerSkin = 0;
        let outerCount = 0;
        for (let y = wy; y < wy + winH; y++) {
          for (let x = Math.max(1, wx - 7); x < Math.min(W - 1, wx + winW + 7); x++) {
            if (x >= wx && x < wx + winW) continue;
            outerSkin += score[y * W + x];
            outerCount++;
          }
        }
        let torsoSkin = 0;
        let torsoCount = 0;
        for (let y = wy + winH + 1; y < Math.min(H - 1, wy + winH + 9); y++) {
          for (let x = Math.max(1, wx - 2); x < Math.min(W - 1, wx + winW + 2); x++) {
            torsoSkin += score[y * W + x];
            torsoCount++;
          }
        }
        const meanOuter = outerCount > 0 ? outerSkin / outerCount : 0;
        const meanTorso = torsoCount > 0 ? torsoSkin / torsoCount : 0;
        if (meanTorso > 0.45 && meanTorso >= meanCore * 0.85) continue;

        const contrast = meanCore - 0.95 * meanOuter;
        if (contrast <= 0.05) continue;

        const cornerBonus = normX >= 0.82 && wy / H >= 0.52 ? 1.45 : 1.0;
        const totalScore = contrast * (1.0 - meanTorso * 0.6) * 100 * cornerBonus;
        if (totalScore > best) {
          best = totalScore;
          bx = cxMid;
          by = wy + winH / 2;
        }
      }
    }

    const res = {
      src: img.src,
      normX: best > 3 ? bx / W : 0.89,
      normY: best > 3 ? by / H : 0.77,
    };
    state._thumbCamCache = res;
    return res;
  } catch {
    return { normX: 0.84, normY: 0.78 };
  }
}

function drawPreviewBackground(ctx, width, height) {
  const mode = el('cropMode').value;
  const hasImg = state.thumbImg && state.thumbImg.complete && state.thumbImg.naturalWidth > 0;
  const lookFilter = getPreviewCssFilter();

  if (mode === 'white-bar') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    const vidY = Math.round(height * 0.275);
    const vidH = Math.round(width * 0.63);

    if (hasImg) {
      const img = state.thumbImg;
      const scale = Math.max(width / img.naturalWidth, vidH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.save();
      ctx.filter = lookFilter;
      ctx.beginPath();
      ctx.rect(0, vidY, width, vidH);
      ctx.clip();
      ctx.drawImage(img, (width - dw) / 2, vidY + (vidH - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#141916';
      ctx.fillRect(0, vidY, width, vidH);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = `600 ${Math.round(width * 0.042)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('16:9 SOURCE STAGE', width / 2, vidY + vidH / 2);
    }
    return;
  }

  if (!hasImg) {
    ctx.fillStyle = '#0e1210';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#242b26';
    ctx.lineWidth = 1;

    if (mode === 'gaming-split') {
      const corner = el('gamingCamCorner') ? el('gamingCamCorner').value : 'br';
      const gAspect = el('gamingAspect') ? el('gamingAspect').value : '4:3';
      const gameH =
        gAspect === '16:9'
          ? Math.round((width * 9) / 16)
          : gAspect === 'fill'
            ? Math.round(height * 0.64)
            : Math.round((width * 3) / 4);

      if (corner === 'none') {
        const gy = Math.round((height - gameH) / 2);
        ctx.fillStyle = '#161b18';
        ctx.fillRect(0, gy, width, gameH);
        ctx.strokeRect(0, gy, width, gameH);
        ctx.fillStyle = 'rgba(200,255,0,0.6)';
        ctx.font = `700 ${Math.round(width * 0.04)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`GAMEPLAY LUAS (${gAspect})`, width / 2, height / 2);
      } else {
        const topH = Math.round(height * 0.375);
        ctx.fillStyle = '#131715';
        ctx.fillRect(0, 0, width, topH);
        ctx.fillStyle = '#181e1b';
        ctx.fillRect(0, topH, width, gameH);
        ctx.strokeRect(0, topH, width, gameH);
        ctx.fillStyle = 'rgba(200,255,0,0.5)';
        ctx.font = `700 ${Math.round(width * 0.036)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('FACECAM STREAMER', width / 2, topH * 0.5);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText(`GAMEPLAY LUAS (${gAspect})`, width / 2, topH + gameH * 0.5);
      }
    } else if (mode === 'group-stage') {
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = `600 ${Math.round(width * 0.038)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('TOP: FULL GROUP WIDE (3+ ORG)', width / 2, height * 0.25);
      ctx.fillText('BOTTOM: ACTIVE SPEAKER ZOOM', width / 2, height * 0.75);
    } else if (mode === 'split-screen' || mode === 'auto-split') {
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = `600 ${Math.round(width * 0.04)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('CAM A (LEFT SPEAKER)', width / 2, height * 0.25);
      ctx.fillText('CAM B (RIGHT SPEAKER)', width / 2, height * 0.75);
    } else if (mode === 'blur-bg') {
      const boxH = Math.round((width * 9) / 16);
      ctx.fillStyle = '#161b18';
      ctx.fillRect(0, (height - boxH) / 2, width, boxH);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.font = `600 ${Math.round(width * 0.04)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('16:9 UNCROPPED + BLUR', width / 2, height / 2);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.font = `600 ${Math.round(width * 0.042)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${state.aspectRatio} REFERENCE MONITOR`, width / 2, height / 2);
    }
    return;
  }

  const img = state.thumbImg;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  if (mode === 'gaming-split') {
    const corner = el('gamingCamCorner') ? el('gamingCamCorner').value : 'br';
    const gAspect = el('gamingAspect') ? el('gamingAspect').value : '4:3';
    const panRatio = (Number(el('gamingPanX') ? el('gamingPanX').value : 50) || 50) / 100;

    let gameH =
      gAspect === '16:9'
        ? Math.round((width * 9) / 16)
        : gAspect === 'fill'
          ? height - Math.round(height * 0.375)
          : Math.round((width * 3) / 4);
    gameH = Math.min(height, gameH);

    // 1. Blurred dark background for the whole canvas
    ctx.save();
    ctx.filter = 'blur(16px) brightness(0.5)';
    const bgScale = Math.max(width / iw, height / ih);
    ctx.drawImage(img, (width - iw * bgScale) / 2, (height - ih * bgScale) / 2, iw * bgScale, ih * bgScale);
    ctx.restore();

    // Calculate source gameplay crop (4:3 wide -> preserves 75% of 16:9 width!)
    let srcGW = Math.min(iw, ih * (width / gameH));
    let srcGH = ih;
    if (srcGW >= iw) {
      srcGW = iw;
      srcGH = Math.min(ih, iw * (gameH / width));
    }
    const srcGX = (iw - srcGW) * panRatio;
    const srcGY = (ih - srcGH) / 2;

    if (corner === 'none') {
      const gy = Math.round((height - gameH) / 2);
      ctx.save();
      ctx.filter = lookFilter;
      ctx.drawImage(img, srcGX, srcGY, srcGW, srcGH, 0, gy, width, gameH);
      ctx.restore();
    } else {
      const topH = Math.round(height * 0.375);
      const sizePct = (Number(el('gamingCamSize').value) || 28) / 100;
      const camW = iw * sizePct;
      const camH = Math.min(ih, camW * (topH / width));
      let camX = iw - camW;
      let camY = ih - camH;
      if (corner === 'auto') {
        const det = detectThumbFacecamCenter(img);
        camX = Math.max(0, Math.min(iw - camW, det.normX * iw - camW * 0.5));
        camY = Math.max(0, Math.min(ih - camH, det.normY * ih - camH * 0.42));
      } else if (corner === 'bl') {
        camX = 0;
        camY = ih - camH;
      } else if (corner === 'tr') {
        camX = iw - camW;
        camY = 0;
      } else if (corner === 'tl') {
        camX = 0;
        camY = 0;
      } else if (corner === 'custom') {
        camX = (iw - camW) * ((Number(el('gamingCamX').value) || 75) / 100);
        camY = (ih - camH) * ((Number(el('gamingCamY').value) || 72) / 100);
      }

      ctx.save();
      ctx.filter = lookFilter;
      ctx.drawImage(img, camX, camY, camW, camH, 0, 0, width, topH);
      ctx.drawImage(img, srcGX, srcGY, srcGW, srcGH, 0, topH, width, gameH);
      ctx.restore();
    }
  } else if (mode === 'group-stage') {
    const halfH = height / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, halfH);
    ctx.clip();
    ctx.filter = 'blur(12px) brightness(0.55)';
    const bgS = Math.max(width / iw, halfH / ih);
    ctx.drawImage(img, (width - iw * bgS) / 2, (halfH - ih * bgS) / 2, iw * bgS, ih * bgS);
    ctx.filter = lookFilter;
    const fgH = Math.round((width * ih) / iw);
    ctx.drawImage(img, 0, (halfH - fgH) / 2, width, fgH);
    ctx.restore();

    ctx.save();
    ctx.filter = lookFilter;
    ctx.beginPath();
    ctx.rect(0, halfH, width, halfH);
    ctx.clip();
    const zScale = Math.max(width / (iw * 0.42), halfH / (ih * 0.6));
    const zw = iw * zScale;
    const zh = ih * zScale;
    ctx.drawImage(img, (width - zw) / 2, halfH - zh * 0.1, zw, zh);
    ctx.restore();
  } else if (mode === 'split-screen' || mode === 'auto-split') {
    const halfH = height / 2;
    const halfW = iw / 2;
    const s1 = Math.max(width / halfW, halfH / ih);
    const dw1 = halfW * s1;
    const dh1 = ih * s1;

    ctx.save();
    ctx.filter = lookFilter;
    ctx.beginPath();
    ctx.rect(0, 0, width, halfH);
    ctx.clip();
    ctx.drawImage(img, 0, 0, halfW, ih, (width - dw1) / 2, (halfH - dh1) / 2, dw1, dh1);
    ctx.restore();

    ctx.save();
    ctx.filter = lookFilter;
    ctx.beginPath();
    ctx.rect(0, halfH, width, halfH);
    ctx.clip();
    ctx.drawImage(img, halfW, 0, halfW, ih, (width - dw1) / 2, halfH + (halfH - dh1) / 2, dw1, dh1);
    ctx.restore();
  } else if (mode === 'blur-bg') {
    ctx.save();
    ctx.filter = 'blur(16px) brightness(0.6)';
    const bgScale = Math.max(width / iw, height / ih);
    const bgW = iw * bgScale;
    const bgH = ih * bgScale;
    ctx.drawImage(img, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
    ctx.restore();

    ctx.save();
    ctx.filter = lookFilter;
    const fgH = Math.round((width * ih) / iw);
    ctx.drawImage(img, 0, (height - fgH) / 2, width, fgH);
    ctx.restore();
  } else {
    ctx.save();
    ctx.filter = lookFilter;
    const scale = Math.max(width / iw, height / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetRatio = mode === 'manual' ? Number(el('manualOffsetPct').value) / 100 : 0.5;
    const dx = -(drawW - width) * offsetRatio;
    const dy = (height - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  }
}

function drawSafeZoneGuides(ctx, width, height) {
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 255, 0, 0.45)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;

  const topY = Math.round(height * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, topY);
  ctx.lineTo(width, topY);
  ctx.stroke();

  const botY = Math.round(height * 0.78);
  ctx.beginPath();
  ctx.moveTo(0, botY);
  ctx.lineTo(width, botY);
  ctx.stroke();

  const rightW = Math.round(width * 0.16);
  ctx.fillStyle = 'rgba(200, 255, 0, 0.08)';
  ctx.fillRect(width - rightW, height * 0.42, rightW, height * 0.36);
  ctx.strokeRect(width - rightW, height * 0.42, rightW, height * 0.36);
  ctx.restore();
}

function formatPreviewCase(str, mode) {
  if (mode === 'lower') return str.toLowerCase();
  if (mode === 'upper') return str.toUpperCase();
  if (mode === 'title') {
    return str
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  return str;
}

function drawOverlayLayers(
  ctx,
  width,
  height,
  {
    includePreviewBg = false,
    includePersistent = true,
    includeHookBanner = true,
    customBannerText = null,
  } = {}
) {
  ctx.clearRect(0, 0, width, height);
  const mode = el('cropMode').value;
  const isWhiteBar = mode === 'white-bar';
  const showTitle = el('enableTitleInVideo').checked;
  const rawBanner =
    customBannerText !== null ? String(customBannerText).trim() : el('bannerText').value.trim();

  if (includePreviewBg) {
    state.hitBoxes = { title: null, subtitle: null, watermark: null };
    drawPreviewBackground(ctx, width, height);
  }

  if (isWhiteBar && includePersistent) {
    const fallbackTitle =
      (state.video && state.video.title) ||
      (state.localVideo && state.localVideo.title) ||
      '';
    const displayTitle =
      rawBanner ||
      fallbackTitle ||
      (includePreviewBg ? 'KETIKA BOHONG BIAR TERLIHAT AKRAB' : 'AUTOCLIP');
    drawWhiteBarHeader(ctx, width, height, displayTitle);
  }

  if (!isWhiteBar && includePersistent && el('enableVignette').checked) {
    const grad = ctx.createLinearGradient(0, height * 0.58, 0, height);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.58, width, height * 0.42);
  }

  const bannerColor = el('bannerColor').value || '#c8ff00';
  const titleStyle = el('titleCardStyle').value || 'acid-tag';
  if (!isWhiteBar && showTitle && includeHookBanner && rawBanner) {
    drawStyledTitleCard(ctx, width, height, rawBanner, titleStyle, bannerColor, {
      recordHitBox: includePreviewBg,
    });
  }

  if (includePersistent) {
    drawWatermarkLayer(ctx, width, height, {
      forceDraw: includePreviewBg,
      previewBadge: includePreviewBg,
      recordHitBox: includePreviewBg,
    });
  }

  if (includePreviewBg && el('enableProgressBar').checked) {
    const barH = Math.max(4, Math.round(height * 0.006));
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillStyle = bannerColor;
    ctx.fillRect(0, 0, width * 0.45, barH);
  }

  // Live Caption Preview (supports Plain White, Outline, Glow, Subtract, Box & Word-Editor live word!)
  if (includePreviewBg && el('enableSubs').checked) {
    const primary = el('subPrimaryColor').value || '#ffffff';
    const highlight = el('subHighlightColor').value || '#c8ff00';
    const borderMode = el('subBorderMode').value;
    const textCase = el('subTextCase').value || 'lower';
    const hlMode = el('subHighlightFontMode').value || 'serif-italic';
    const baseFontCss = getSelectedBaseFontCss();
    const isPlayfairBase = el('subFontName') && el('subFontName').value === 'Playfair Display';
    const rawFontSize = Number(el('subFontSize').value) || 60;
    const rawMarginV = isWhiteBar ? 760 : Number(el('subMarginV').value) || 440;

    const y = height - (rawMarginV / 1920) * height;
    const fontSize = Math.round((rawFontSize / 1080) * width);

    ctx.save();
    ctx.textBaseline = 'middle';

    const selWord =
      Array.isArray(state.customSubtitleWords) &&
      state.selectedWordIdx >= 0 &&
      state.customSubtitleWords[state.selectedWordIdx]
        ? state.customSubtitleWords[state.selectedWordIdx]
        : null;
    const prevWord =
      selWord && state.selectedWordIdx > 0
        ? state.customSubtitleWords[state.selectedWordIdx - 1]
        : null;

    const sample1 = formatPreviewCase(prevWord ? `${prevWord.text} ` : 'semua ', textCase);
    const sample2 = formatPreviewCase(selWord ? selWord.text : 'tokeniz.', textCase);

    const font1 = `${isPlayfairBase ? 'italic 700' : '800'} ${fontSize}px ${baseFontCss}`;
    const word2Size = selWord && selWord.fontSize ? Math.round((selWord.fontSize / 1080) * width) : Math.round(fontSize * 1.14);
    let font2 = `900 ${word2Size}px ${baseFontCss}`;
    if (selWord && selWord.fontName) {
      font2 = `${selWord.fontName === 'Playfair Display' ? 'italic 700' : '800'} ${word2Size}px "${selWord.fontName}", sans-serif`;
    } else if (hlMode === 'serif-italic') {
      font2 = `italic 700 ${Math.round(word2Size * 1.04)}px "Playfair Display", Georgia, serif`;
    } else if (hlMode === 'bangers') {
      font2 = `700 ${word2Size}px "Bangers", ${baseFontCss}`;
    } else if (hlMode === 'anton') {
      font2 = `700 ${word2Size}px "Anton", ${baseFontCss}`;
    }

    ctx.font = font1;
    const w1 = ctx.measureText(sample1).width;
    ctx.font = font2;
    const w2 = ctx.measureText(sample2).width;
    const totalW = w1 + w2;
    const startX = width / 2 - totalW / 2;

    if (borderMode === 'box') {
      ctx.fillStyle = 'rgba(0,0,0,0.74)';
      drawRoundedRect(ctx, startX - 12, y - fontSize * 0.7, totalW + 24, fontSize * 1.4, 7);
      ctx.fill();
    } else if (borderMode === 'subtract') {
      ctx.fillStyle = highlight;
      drawRoundedRect(ctx, startX - 12, y - fontSize * 0.72, totalW + 24, fontSize * 1.44, 6);
      ctx.fill();
    } else if (borderMode === 'glow') {
      ctx.shadowColor = highlight;
      ctx.shadowBlur = 14;
    } else if (borderMode === 'plain') {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 6;
    }

    const useStroke = borderMode === 'outline' || borderMode === 'glow';
    ctx.lineWidth = useStroke ? Math.max(4, width * 0.011) : borderMode === 'plain' ? 1.5 : 0;
    ctx.strokeStyle = '#000000';
    ctx.textAlign = 'left';

    const fill1 = borderMode === 'subtract' ? '#111111' : primary;
    const fill2 =
      selWord && selWord.color
        ? selWord.color
        : borderMode === 'subtract'
          ? '#000000'
          : highlight;

    ctx.font = font1;
    if (useStroke || borderMode === 'plain') ctx.strokeText(sample1, startX, y);
    ctx.fillStyle = fill1;
    ctx.fillText(sample1, startX, y);

    ctx.font = font2;
    if (useStroke || borderMode === 'plain') ctx.strokeText(sample2, startX + w1, y);
    ctx.fillStyle = fill2;
    ctx.fillText(sample2, startX + w1, y);
    ctx.restore();

    state.hitBoxes.subtitle = {
      x: startX - 18,
      y: y - fontSize * 0.85,
      w: totalW + 36,
      h: fontSize * 1.7,
    };
  }

  if (includePreviewBg && el('showSafeZones').checked) {
    drawSafeZoneGuides(ctx, width, height);
  }

  // Interactive Selection Box & Center Snap Guide (Preview ONLY, never exported!)
  if (includePreviewBg) {
    if (state.snapCenterX && state.draggingLayer) {
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();
      ctx.restore();
    }

    const selBox = state.selectedLayer ? state.hitBoxes[state.selectedLayer] : null;
    if (selBox) {
      const labelMap = { title: 'JUDUL', subtitle: 'SUBTITLE', watermark: 'WATERMARK' };
      ctx.save();
      ctx.strokeStyle = '#c8ff00';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 4]);
      ctx.strokeRect(selBox.x, selBox.y, selBox.w, selBox.h);
      ctx.setLineDash([]);

      const tag = labelMap[state.selectedLayer] || 'LAYER';
      const tf = Math.max(11, Math.round(width * 0.022));
      ctx.font = `900 ${tf}px monospace`;
      const tw = ctx.measureText(tag).width + 12;
      const th = tf + 8;
      const ty = Math.max(4, selBox.y - th - 2);
      ctx.fillStyle = '#c8ff00';
      ctx.fillRect(selBox.x, ty, tw, th);
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, selBox.x + 6, ty + th / 2 + 1);
      ctx.restore();
    }
  }
}

function getCanvasTargetHeight(baseWidth = 540) {
  if (state.aspectRatio === '1:1') return baseWidth;
  if (state.aspectRatio === '4:5') return Math.round((baseWidth * 5) / 4);
  if (state.aspectRatio === '2:3') return Math.round((baseWidth * 3) / 2);
  if (state.aspectRatio === '16:9') return Math.round((baseWidth * 9) / 16);
  return Math.round((baseWidth * 16) / 9);
}

function renderPreviewCanvas() {
  const canvas = el('previewCanvas');
  const targetH = getCanvasTargetHeight(canvas.width);
  if (canvas.height !== targetH) {
    canvas.height = targetH;
  }
  drawOverlayLayers(canvas.getContext('2d'), canvas.width, canvas.height, {
    includePreviewBg: true,
  });
}

function exportTransparentOverlayPng(customBannerText = null) {
  const isWhiteBar = el('cropMode').value === 'white-bar';
  const isStaticWm = !el('wmMotion') || el('wmMotion').value === 'static';
  const hasWm =
    el('enableWatermark').checked &&
    isStaticWm &&
    (Boolean(state.wmLogoImg) ||
      (el('wmSticker') && el('wmSticker').value.trim().length > 0) ||
      el('watermarkText').value.trim().length > 0 ||
      el('watermarkText2').value.trim().length > 0);
  const hasPersistent = isWhiteBar || el('enableVignette').checked || hasWm;
  if (!hasPersistent) return null;

  const offscreen = document.createElement('canvas');
  offscreen.width = 1080;
  offscreen.height = getCanvasTargetHeight(1080);
  drawOverlayLayers(offscreen.getContext('2d'), offscreen.width, offscreen.height, {
    includePreviewBg: false,
    includePersistent: true,
    includeHookBanner: false,
    customBannerText,
  });
  return offscreen.toDataURL('image/png');
}

function exportHookBannerPng(customBannerText = null) {
  if (el('cropMode').value === 'white-bar') return null;
  if (!el('enableTitleInVideo').checked) return null;
  const text =
    customBannerText !== null ? String(customBannerText).trim() : el('bannerText').value.trim();
  if (!text) return null;

  const offscreen = document.createElement('canvas');
  offscreen.width = 1080;
  offscreen.height = getCanvasTargetHeight(1080);
  drawOverlayLayers(offscreen.getContext('2d'), offscreen.width, offscreen.height, {
    includePreviewBg: false,
    includePersistent: false,
    includeHookBanner: true,
    customBannerText: text,
  });
  return offscreen.toDataURL('image/png');
}

// 4. Per-Clip Batch Title Editor & Filmstrip Cards
function renderBatchClipsEditor() {
  const container = el('batchClipsEditor');
  if (!container) return;
  container.innerHTML = '';

  if (!state.video || !Array.isArray(state.video.suggestedClips) || state.selectedClips.size === 0) {
    return;
  }

  const sorted = [...state.selectedClips].sort((a, b) => a - b);
  sorted.forEach((idx, order) => {
    const clip = state.video.suggestedClips[idx];
    if (!clip) return;

    const row = document.createElement('div');
    row.className = 'batch-clip-row';

    const tag = document.createElement('span');
    tag.className = 'batch-clip-tag';
    tag.textContent = `#${String(order + 1).padStart(2, '0')} ${formatDuration(clip.start)}–${formatDuration(clip.end)}`;

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Judul khusus klip ini (opsional, kosongkan = ikut judul utama)';
    input.value = state.batchClipTitles[idx] || '';
    input.addEventListener('input', () => {
      state.batchClipTitles[idx] = input.value;
    });

    row.append(tag, input);
    container.appendChild(row);
  });
}

function updateClipStatsSummary() {
  const pill = el('clipStatsSummary');
  if (!pill) return;
  const list = state.video && Array.isArray(state.video.suggestedClips) ? state.video.suggestedClips : [];
  const hotCount = list.filter((c) => Number(c.stars || 0) >= 8).length;
  pill.textContent = `${list.length} ditemukan • ${hotCount} hot • ${state.selectedClips.size} dipilih`;
}

function applyClipFilter() {
  const cards = el('suggestedList') ? el('suggestedList').querySelectorAll('.film-card') : [];
  const list = state.video && Array.isArray(state.video.suggestedClips) ? state.video.suggestedClips : [];
  cards.forEach((card) => {
    const idx = Number(card.dataset.idx);
    const clip = list[idx];
    let show = true;
    if (state.clipFilter === 'hot') {
      show = Boolean(clip && Number(clip.stars || 0) >= 8);
    } else if (state.clipFilter === 'selected') {
      show = state.selectedClips.has(idx);
    }
    card.classList.toggle('hidden', !show);
  });
  updateClipStatsSummary();
}

function updateFontLivePreview() {
  const stage = el('fontLivePreview');
  if (!stage) return;
  const fontName = el('subFontName') ? el('subFontName').value : 'Montserrat ExtraBold';
  const borderMode = el('subBorderMode') ? el('subBorderMode').value : 'outline';
  const highlight = el('subHighlightColor') ? el('subHighlightColor').value : '#c8ff00';
  const textCase = el('subTextCase') ? el('subTextCase').value : 'lower';

  stage.style.fontFamily = `"${fontName}", sans-serif`;
  stage.style.fontStyle = fontName === 'Playfair Display' ? 'italic' : 'normal';
  stage.textContent = formatPreviewCase('Contoh Caption Viral', textCase);

  if (borderMode === 'subtract') {
    stage.style.background = highlight;
    stage.style.color = '#111111';
    stage.style.textShadow = 'none';
  } else if (borderMode === 'glow') {
    stage.style.background = '#111111';
    stage.style.color = '#ffffff';
    stage.style.textShadow = `0 0 14px ${highlight}, 0 0 4px #000000`;
  } else if (borderMode === 'plain') {
    stage.style.background = '#111111';
    stage.style.color = '#ffffff';
    stage.style.textShadow = '0 2px 6px rgba(0,0,0,0.8)';
  } else {
    stage.style.background = '#111111';
    stage.style.color = '#ffffff';
    stage.style.textShadow = '2px 2px 0 #000000, -1px -1px 0 #000000';
  }

  document.querySelectorAll('#fontCardsGrid .font-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.font === fontName);
  });
  document.querySelectorAll('#captionStylePills .preset-pill').forEach((p) => {
    p.classList.toggle('active', p.dataset.bmode === borderMode);
  });
}

function updateBatchButtonLabel() {
  const btn = el('renderBatchBtn');
  if (!btn || btn.disabled) return;
  const selectedCount = state.sourceMode === 'youtube' ? state.selectedClips.size : 0;
  const autoCount = Math.max(2, Math.min(15, Number(el('batchCount').value) || 3));
  btn.textContent =
    selectedCount > 0
      ? `Buat ${selectedCount} Klip Terpilih`
      : `Buat ${autoCount} Klip Otomatis`;
}

function setRenderButtonsBusy(busy, label = 'Sedang Memproses...') {
  const singleBtn = el('renderBtn');
  const batchBtn = el('renderBatchBtn');
  singleBtn.disabled = busy;
  batchBtn.disabled = busy;
  if (busy) {
    singleBtn.textContent = label;
    batchBtn.textContent = label;
  } else {
    singleBtn.textContent = 'Buat 1 Klip Sekarang';
    updateBatchButtonLabel();
  }
}

// 5. Inspect YouTube URL & Render Filmstrip Cards
async function handleInspect() {
  const url = el('ytUrl').value.trim();
  if (!url) {
    showToast('Masukkan link YouTube terlebih dahulu.');
    return;
  }

  const btn = el('inspectBtn');
  btn.disabled = true;
  btn.textContent = 'Mencari...';

  try {
    const res = await fetch('/api/inspect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memuat metadata video.');

    state.video = data;
    state.customSubtitleCues = null;
    state.customSubtitleWords = null;
    state.selectedWordIdx = -1;
    state.captionEditCount = 0;
    state.batchClipTitles = {};
    el('subEditorBox').classList.add('hidden');
    el('clearCustomSubsBtn').classList.add('hidden');
    if (el('captionEditCountBadge')) el('captionEditCountBadge').classList.add('hidden');

    el('metaTitle').textContent = data.title;
    const cacheTag = data.cached ? ' • CACHED' : '';
    el('metaDetails').textContent = `${data.uploader || 'YouTube'} • ${formatDuration(data.duration)} • ${data.width}×${data.height}${cacheTag}`;
    el('videoMeta').classList.remove('hidden');

    if (data.thumbnail) {
      el('metaThumb').src = data.thumbnail;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        state.thumbImg = img;
        renderPreviewCanvas();
      };
      img.src = data.thumbnail;
    }

    const list = el('suggestedList');
    list.innerHTML = '';
    state.selectedClips.clear();
    if (Array.isArray(data.suggestedClips) && data.suggestedClips.length > 0) {
      data.suggestedClips.forEach((clip, idx) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.dataset.idx = String(idx);
        card.className = 'film-card' + (idx < 3 ? ' active' : '');
        if (idx < 3) state.selectedClips.add(idx);

        const durSec = clip.duration || clip.end - clip.start;
        card.innerHTML = `
          <div class="film-top">
            <span class="film-num">#${idx + 1}</span>
            <span class="film-dur">${durSec}s</span>
          </div>
          <div class="film-bottom">
            <span class="film-cat">${clip.category || '#HIGHLIGHT'}</span>
            <span class="film-star">★ ${clip.stars || 9}</span>
          </div>
        `;

        card.addEventListener('click', () => {
          if (state.selectedClips.has(idx)) {
            state.selectedClips.delete(idx);
            card.classList.remove('active');
          } else {
            state.selectedClips.add(idx);
            card.classList.add('active');
          }
          el('startSec').value = clip.start;
          el('endSec').value = clip.end;
          updateBatchButtonLabel();
          renderBatchClipsEditor();
          applyClipFilter();
          renderTimeline();
        });
        list.appendChild(card);
      });
      el('startSec').value = data.suggestedClips[0].start;
      el('endSec').value = data.suggestedClips[0].end;
      el('suggestedSection').classList.remove('hidden');
    } else {
      el('suggestedSection').classList.add('hidden');
    }
    updateBatchButtonLabel();
    renderBatchClipsEditor();
    applyClipFilter();
    renderTimeline();
    showToast('Media & filmstrip klip siap.');
  } catch (err) {
    showToast(err.message, 4000);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Cari Momen';
  }
}

// 6. Local Video Upload
async function handleLocalVideoUpload(file) {
  if (!file) return;
  el('localUploadTitle').textContent = `Uploading ${file.name}...`;
  el('localUploadMeta').textContent = formatBytes(file.size);

  try {
    const res = await fetch('/api/upload-video', {
      method: 'POST',
      headers: { 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengunggah video.');

    state.localVideo = data;
    el('localUploadTitle').textContent = `${file.name}`;
    el('localUploadMeta').textContent = `${formatDuration(data.duration)} • ${data.width}×${data.height} • ${formatBytes(data.sizeBytes)}`;
    el('startSec').value = 0;
    el('endSec').value = Math.min(45, Math.max(5, data.duration || 45));
    loadStorage();
    renderTimeline();
    showToast('Video lokal siap diproses.');
  } catch (err) {
    el('localUploadTitle').textContent = 'Gagal mengunggah video';
    el('localUploadMeta').textContent = err.message;
    showToast(err.message, 4000);
  }
}

// 7. Interactive Word-by-Word Caption Editor (ala SOCL Visuals)
const WORD_FONT_OPTIONS = [
  { value: '', label: 'Default (style)' },
  { value: 'Montserrat ExtraBold', label: 'Montserrat' },
  { value: 'Poppins ExtraBold', label: 'Poppins' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta' },
  { value: 'Anton', label: 'Anton' },
  { value: 'Bebas Neue', label: 'Bebas Neue' },
  { value: 'Oswald', label: 'Oswald' },
  { value: 'Bangers', label: 'Bangers' },
  { value: 'Space Grotesk', label: 'Space Grotesk' },
  { value: 'Playfair Display', label: 'Playfair Italic' },
];

const WORD_COLOR_OPTIONS = [
  { value: '', label: 'Inherit' },
  { value: '#ffffff', label: 'Putih' },
  { value: '#c8ff00', label: 'Hijau Stabillo' },
  { value: '#ffe600', label: 'Kuning Viral' },
  { value: '#00e5ff', label: 'Biru Muda' },
  { value: '#ff4d6d', label: 'Merah Muda' },
  { value: '#39ff14', label: 'Hijau Neon' },
];

function updateCaptionEditBadge() {
  const badge = el('captionEditCountBadge');
  if (!badge) return;
  if (Array.isArray(state.customSubtitleWords) && state.customSubtitleWords.length > 0) {
    badge.textContent = `${state.captionEditCount} edit • ${state.customSubtitleWords.length} kata`;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function renderWordCaptionEditor() {
  const box = el('subEditorBox');
  if (!box) return;
  const words = state.customSubtitleWords;
  if (!Array.isArray(words) || words.length === 0) {
    box.classList.add('hidden');
    updateCaptionEditBadge();
    return;
  }

  if (state.selectedWordIdx < 0 || state.selectedWordIdx >= words.length) {
    state.selectedWordIdx = 0;
  }

  box.innerHTML = '';

  // Toolbar: Shift All (-100ms / +100ms) + info
  const toolbar = document.createElement('div');
  toolbar.className = 'word-editor-toolbar';

  const info = document.createElement('span');
  info.className = 'muted-text mono';
  info.textContent = `Klik kata untuk edit teks, ukuran, font, warna & waktu`;

  const shiftGroup = document.createElement('div');
  shiftGroup.className = 'inline-tools';

  const shiftBack = document.createElement('button');
  shiftBack.type = 'button';
  shiftBack.className = 'btn-inline';
  shiftBack.textContent = 'Geser Semua -100ms';
  shiftBack.addEventListener('click', () => {
    state.customSubtitleWords.forEach((w) => {
      w.startMs = Math.max(0, w.startMs - 100);
      w.endMs = Math.max(w.startMs + 60, w.endMs - 100);
    });
    state.captionEditCount++;
    renderWordCaptionEditor();
    showToast('Semua kata digeser -100ms.');
  });

  const shiftFwd = document.createElement('button');
  shiftFwd.type = 'button';
  shiftFwd.className = 'btn-inline';
  shiftFwd.textContent = 'Geser Semua +100ms';
  shiftFwd.addEventListener('click', () => {
    state.customSubtitleWords.forEach((w) => {
      w.startMs += 100;
      w.endMs += 100;
    });
    state.captionEditCount++;
    renderWordCaptionEditor();
    showToast('Semua kata digeser +100ms.');
  });

  shiftGroup.append(shiftBack, shiftFwd);
  toolbar.append(info, shiftGroup);
  box.appendChild(toolbar);

  // Horizontal clickable word strip
  const strip = document.createElement('div');
  strip.className = 'word-strip';

  words.forEach((w, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    const isEdited = Boolean(w.fontSize || w.fontName || w.color || w._edited);
    chip.className =
      'word-chip' +
      (idx === state.selectedWordIdx ? ' active' : '') +
      (isEdited ? ' edited' : '');
    chip.innerHTML = `<span>${w.text}</span><small>${(w.startMs / 1000).toFixed(2)}s</small>`;
    chip.addEventListener('click', () => {
      state.selectedWordIdx = idx;
      renderWordCaptionEditor();
      renderPreviewCanvas();
    });
    strip.appendChild(chip);
  });
  box.appendChild(strip);

  // Selected Word Inspector
  const sel = words[state.selectedWordIdx];
  const inspector = document.createElement('div');
  inspector.className = 'word-inspector';

  const row1 = document.createElement('div');
  row1.className = 'word-inspector-row';

  const textInput = document.createElement('input');
  textInput.type = 'text';
  textInput.value = sel.text;
  textInput.placeholder = 'Teks kata...';
  textInput.addEventListener('input', () => {
    sel.text = textInput.value;
    sel._edited = true;
    state.captionEditCount++;
    const activeChipSpan = strip.children[state.selectedWordIdx]?.querySelector('span');
    if (activeChipSpan) activeChipSpan.textContent = sel.text || '…';
    updateCaptionEditBadge();
    renderPreviewCanvas();
  });

  const startInput = document.createElement('input');
  startInput.type = 'number';
  startInput.className = 'mono';
  startInput.step = '0.05';
  startInput.min = '0';
  startInput.title = 'Waktu mulai (detik)';
  startInput.value = (sel.startMs / 1000).toFixed(2);
  startInput.addEventListener('change', () => {
    sel.startMs = Math.max(0, Math.round(Number(startInput.value) * 1000));
    if (sel.endMs <= sel.startMs + 40) sel.endMs = sel.startMs + 200;
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
  });

  const arrow = document.createElement('span');
  arrow.className = 'mono muted-text';
  arrow.textContent = '→';

  const endInput = document.createElement('input');
  endInput.type = 'number';
  endInput.className = 'mono';
  endInput.step = '0.05';
  endInput.min = '0.05';
  endInput.title = 'Waktu selesai (detik)';
  endInput.value = (sel.endMs / 1000).toFixed(2);
  endInput.addEventListener('change', () => {
    sel.endMs = Math.max(sel.startMs + 50, Math.round(Number(endInput.value) * 1000));
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
  });

  row1.append(textInput, startInput, arrow, endInput);

  const row2 = document.createElement('div');
  row2.className = 'word-inspector-row';

  // Size stepper (- size +)
  const baseSize = Number(el('subFontSize').value) || 60;
  const stepper = document.createElement('div');
  stepper.className = 'size-stepper';
  const minusBtn = document.createElement('button');
  minusBtn.type = 'button';
  minusBtn.textContent = '−';
  const sizeVal = document.createElement('span');
  sizeVal.textContent = sel.fontSize ? `${sel.fontSize}px` : `Auto (${baseSize})`;
  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.textContent = '+';

  minusBtn.addEventListener('click', () => {
    sel.fontSize = Math.max(32, (sel.fontSize || baseSize) - 4);
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
    renderPreviewCanvas();
  });
  plusBtn.addEventListener('click', () => {
    sel.fontSize = Math.min(120, (sel.fontSize || baseSize) + 4);
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
    renderPreviewCanvas();
  });
  stepper.append(minusBtn, sizeVal, plusBtn);

  // Per-word Font dropdown
  const fontSel = document.createElement('select');
  WORD_FONT_OPTIONS.forEach((opt) => {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    if ((sel.fontName || '') === opt.value) o.selected = true;
    fontSel.appendChild(o);
  });
  fontSel.addEventListener('change', () => {
    sel.fontName = fontSel.value || null;
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
    renderPreviewCanvas();
  });

  // Per-word Color dropdown
  const colorSel = document.createElement('select');
  WORD_COLOR_OPTIONS.forEach((opt) => {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    if ((sel.color || '') === opt.value) o.selected = true;
    colorSel.appendChild(o);
  });
  colorSel.addEventListener('change', () => {
    sel.color = colorSel.value || null;
    sel._edited = true;
    state.captionEditCount++;
    renderWordCaptionEditor();
    renderPreviewCanvas();
  });

  // Delete word button
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'btn-danger-sm';
  delBtn.textContent = 'Hapus';
  delBtn.addEventListener('click', () => {
    state.customSubtitleWords.splice(state.selectedWordIdx, 1);
    state.selectedWordIdx = Math.max(0, state.selectedWordIdx - 1);
    state.captionEditCount++;
    renderWordCaptionEditor();
    renderPreviewCanvas();
  });

  row2.append(stepper, fontSel, colorSel, delBtn);
  inspector.append(row1, row2);
  box.appendChild(inspector);

  box.classList.remove('hidden');
  updateCaptionEditBadge();
}

async function handleLoadSubEditor() {
  if (state.sourceMode !== 'youtube') {
    showToast('Editor transkrip saat ini khusus untuk sumber YouTube.');
    return;
  }
  const url = el('ytUrl').value.trim();
  if (!url) {
    showToast('Masukkan link YouTube terlebih dahulu.');
    return;
  }

  const btn = el('loadSubEditorBtn');
  btn.disabled = true;
  btn.textContent = 'Memuat kata-kata subtitle...';

  try {
    const res = await fetch('/api/subtitles/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        videoId: state.video ? state.video.id : undefined,
        subLang: el('subLang').value,
        startSec: Number(el('startSec').value) || 0,
        endSec: Number(el('endSec').value) || 35,
        wordsPerLine: Number(el('wordsPerLine').value) || 2,
        timeOffsetMs: Number(el('subTimeOffsetMs') ? el('subTimeOffsetMs').value : 0) || 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memuat subtitle.');

    const loadedWords = Array.isArray(data.words) && data.words.length > 0 ? data.words : [];
    if (loadedWords.length === 0) {
      showToast('Tidak ada dialog pada rentang waktu ini.');
      return;
    }

    state.customSubtitleCues = Array.isArray(data.cues) ? data.cues.map((c) => ({ ...c })) : null;
    state.customSubtitleWords = loadedWords.map((w) => ({
      text: w.text,
      startMs: w.startMs,
      endMs: w.endMs,
      fontSize: null,
      fontName: null,
      color: null,
    }));
    state.selectedWordIdx = 0;
    state.captionEditCount = 0;

    renderWordCaptionEditor();
    renderPreviewCanvas();
    el('clearCustomSubsBtn').classList.remove('hidden');
    showToast(`${loadedWords.length} kata dimuat ke Word-by-Word Caption Editor.`);
  } catch (err) {
    showToast(err.message, 4000);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Muat Word-by-Word Caption Editor';
  }
}

// 8. AI Title, Opening Hook & Deskripsi Generator
async function handleGenerateAiHook() {
  const provider = el('aiProvider').value;
  const apiKey = el('aiApiKey').value.trim();
  const ollamaUrl = el('aiOllamaUrl').value.trim();

  if (provider === 'gemini' && !apiKey) {
    showToast('Masukkan Gemini API Key di Tab 05 (Audio & AI) terlebih dahulu.');
    return;
  }

  localStorage.setItem('autoclip_ai_provider', provider);
  if (apiKey) localStorage.setItem('autoclip_gemini_key', apiKey);
  if (ollamaUrl) localStorage.setItem('autoclip_ollama_url', ollamaUrl);

  const btn = el('generateAiHookBtn');
  btn.disabled = true;
  btn.textContent = 'Generating metadata...';

  try {
    const transcript = state.customSubtitleCues
      ? state.customSubtitleCues.map((c) => c.text).join(' ')
      : '';

    const res = await fetch('/api/ai/generate-hook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        apiKey,
        ollamaUrl,
        url: state.sourceMode === 'youtube' ? el('ytUrl').value.trim() : '',
        videoId: state.video ? state.video.id : undefined,
        subLang: el('subLang').value,
        startSec: Number(el('startSec').value) || 0,
        endSec: Number(el('endSec').value) || 35,
        videoTitle: state.video
          ? state.video.title
          : state.localVideo
            ? state.localVideo.title
            : '',
        transcript,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal generate AI metadata.');

    if (data.category || data.score) {
      el('aiScoreBadge').textContent = `${data.category || '#HIGHLIGHT'} ★ ${data.score || 9}`;
    }
    if (data.hookTitle) {
      el('bannerText').value = data.hookTitle;
      renderPreviewCanvas();
    }
    const hookList = el('aiHookOptionsList');
    if (hookList) {
      hookList.innerHTML = '';
      const opts = Array.isArray(data.hookOptions) && data.hookOptions.length > 0
        ? data.hookOptions
        : data.hookTitle
          ? [data.hookTitle]
          : [];
      opts.forEach((hText, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ai-hook-opt' + (i === 0 ? ' active' : '');
        b.textContent = `${i + 1}. ${hText}`;
        b.addEventListener('click', () => {
          hookList.querySelectorAll('.ai-hook-opt').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          el('bannerText').value = hText;
          renderPreviewCanvas();
          showToast('Judul hook dipilih & diterapkan ke preview.');
        });
        hookList.appendChild(b);
      });
    }
    el('aiOpeningHookOut').value = data.openingHook || data.hookTitle || '';
    const hashtags = (data.hashtags || []).join(' ');
    el('aiCaptionOut').value = `${data.caption || ''}\n\n${hashtags}`.trim();
    el('aiResultBox').classList.remove('hidden');
    showToast('Judul Video, Hook & Deskripsi berhasil dibuat.');
  } catch (err) {
    showToast(err.message, 4500);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Generate Judul Video, Hook Pembuka & Deskripsi';
  }
}

// 9. Build Payload & Render Execution
function buildCommonPayload() {
  const isLocal = state.sourceMode === 'local';
  const mode = el('cropMode').value;
  return {
    url: isLocal ? '' : el('ytUrl').value.trim(),
    videoId: !isLocal && state.video ? state.video.id : undefined,
    localVideoFile: isLocal && state.localVideo ? state.localVideo.localVideoFile : null,
    clipTitle:
      el('bannerText').value.trim() ||
      (isLocal && state.localVideo ? state.localVideo.title : null) ||
      (state.video ? state.video.title : 'clip'),
    cropMode: mode,
    aspectRatio: state.aspectRatio,
    gamingConfig: {
      gameAspect: el('gamingAspect') ? el('gamingAspect').value : '4:3',
      gamePanX: Number(el('gamingPanX') ? el('gamingPanX').value : 50),
      camCorner: el('gamingCamCorner').value,
      camSize: Number(el('gamingCamSize').value) || 28,
      camX: Number(el('gamingCamX').value) || 75,
      camY: Number(el('gamingCamY').value) || 72,
    },
    manualOffsetPct: Number(el('manualOffsetPct').value) || 50,
    quality: el('quality').value,
    videoLook: el('videoLook').value,
    enableSmartCut: el('enableSmartCut').checked,
    partialDownload: el('partialDownload') ? el('partialDownload').checked : false,
    enableSubs: el('enableSubs').checked,
    subLang: el('subLang').value,
    subStyle: {
      aspectRatio: state.aspectRatio,
      fontName: el('subFontName') ? el('subFontName').value : 'Montserrat ExtraBold',
      wordsPerLine: Number(el('wordsPerLine').value) || 2,
      textCase: el('subTextCase').value || 'lower',
      highlightFontMode: el('subHighlightFontMode').value || 'serif-italic',
      fontSize: Number(el('subFontSize').value) || 60,
      marginV: mode === 'white-bar' ? 760 : Number(el('subMarginV').value) || 440,
      borderMode: el('subBorderMode').value,
      primaryColor: el('subPrimaryColor').value,
      highlightColor: el('subHighlightColor').value,
      popAnimation: el('enablePopSubs').checked,
      timeOffsetMs: Number(el('subTimeOffsetMs') ? el('subTimeOffsetMs').value : 0) || 0,
    },
    customSubtitleCues: state.customSubtitleCues,
    customSubtitleWords: state.customSubtitleWords,
    overlayPngBase64: exportTransparentOverlayPng(),
    hookPngBase64: exportHookBannerPng(),
    hookDuration: Number(el('hookDuration').value),
    floatingWmPngBase64: exportFloatingWatermarkPng(),
    floatingWmMotion: el('wmMotion') ? el('wmMotion').value : 'static',
    antiCopyrightGuard: el('enableAntiCopyright') ? el('enableAntiCopyright').checked : false,
    bgmFile: el('bgmSelect').value || null,
    bgmVolume: (Number(el('bgmVolume').value) || 14) / 100,
    sfxLevel: el('sfxLevel') ? el('sfxLevel').value : 'off',
    enableProgressBar: el('enableProgressBar').checked,
    progressBarColor: el('bannerColor').value || '#c8ff00',
    enableAudioNorm: el('enableAudioNorm').checked,
  };
}

function validateSourceReady() {
  if (state.sourceMode === 'local') {
    if (!state.localVideo) {
      showToast('Pilih file video lokal terlebih dahulu.');
      return false;
    }
    return true;
  }
  if (!el('ytUrl').value.trim()) {
    showToast('Masukkan link YouTube terlebih dahulu.');
    return false;
  }
  return true;
}

async function handleRender() {
  if (!validateSourceReady()) return;
  const startSec = Number(el('startSec').value) || 0;
  const endSec = Number(el('endSec').value) || startSec + 30;
  if (endSec <= startSec + 2) {
    showToast('Durasi klip minimal 3 detik.');
    return;
  }

  setRenderButtonsBusy(true, 'Rendering...');
  try {
    const res = await fetch('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...buildCommonPayload(), startSec, endSec }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memulai render.');
    watchJob(data.jobId);
  } catch (err) {
    showToast(err.message, 4000);
    setRenderButtonsBusy(false);
  }
}

async function handleBatchRender() {
  if (!validateSourceReady()) return;
  const batchCount = Math.max(2, Math.min(15, Number(el('batchCount').value) || 3));
  const rawDur = Number(el('batchDuration').value);
  const batchDuration = rawDur > 0 ? Math.max(15, Math.min(120, rawDur)) : 0;
  const globalBanner = el('bannerText').value.trim();

  const chosenClips = [];
  if (
    state.sourceMode === 'youtube' &&
    state.video &&
    Array.isArray(state.video.suggestedClips) &&
    state.selectedClips.size > 0
  ) {
    for (const idx of [...state.selectedClips].sort((a, b) => a - b)) {
      const c = state.video.suggestedClips[idx];
      if (!c) continue;
      const customTitle = (state.batchClipTitles[idx] || '').trim();
      const effectiveBanner = customTitle || globalBanner;
      chosenClips.push({
        label: customTitle || c.label,
        start: c.start,
        end: c.end,
        overlayPngBase64: exportTransparentOverlayPng(effectiveBanner || null),
        hookPngBase64: exportHookBannerPng(effectiveBanner || null),
      });
    }
  }

  setRenderButtonsBusy(true, 'Batch Rendering...');
  try {
    const res = await fetch('/api/render-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...buildCommonPayload(),
        clips: chosenClips,
        batchCount,
        batchDuration,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memulai batch render.');
    watchJob(data.jobId);
  } catch (err) {
    showToast(err.message, 4000);
    setRenderButtonsBusy(false);
  }
}

function updatePipelineStepper(job) {
  const stepper = el('pipelineStepper');
  if (!stepper) return;
  const pct = Number(job.progress) || 0;
  const isDone = job.status === 'done';
  const thresholds = [12, 40, 54, 72, 100];
  let activeIdx = thresholds.findIndex((t) => pct < t);
  if (isDone) activeIdx = 5;
  if (activeIdx === -1) activeIdx = 4;

  stepper.querySelectorAll('.pipe-step').forEach((node, idx) => {
    node.classList.toggle('done', isDone || idx < activeIdx);
    node.classList.toggle('active', !isDone && idx === activeIdx);
  });

  const etaEl = el('jobEta');
  if (etaEl) {
    if (isDone) {
      etaEl.textContent = 'Selesai ✓';
    } else if (job.status === 'error') {
      etaEl.textContent = '';
    } else if (job.startedAt && pct >= 8 && pct < 99) {
      const elapsedSec = (Date.now() - Number(job.startedAt)) / 1000;
      const estRemain = Math.max(1, Math.round((elapsedSec / pct) * (100 - pct)));
      etaEl.textContent = `Sisa ~${estRemain} dtk`;
    } else {
      etaEl.textContent = 'Menghitung...';
    }
  }
}

function watchJob(jobId) {
  if (state.activeStream) state.activeStream.close();
  state.activeJobId = jobId;
  state.lastOutputCount = 0;

  const box = el('jobBox');
  box.classList.remove('hidden');

  const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/events`);
  state.activeStream = es;

  es.onmessage = (ev) => {
    const job = JSON.parse(ev.data);
    el('jobStage').textContent = job.error ? `Error: ${job.error}` : job.stage;
    el('jobPct').textContent = `${job.progress || 0}%`;
    el('jobBar').style.width = `${job.progress || 0}%`;
    el('jobLogs').textContent = (job.logs || []).join('\n');
    el('jobLogs').scrollTop = el('jobLogs').scrollHeight;
    updatePipelineStepper(job);

    const finishedCount = Array.isArray(job.outputFiles) ? job.outputFiles.length : 0;
    if (finishedCount > state.lastOutputCount) {
      state.lastOutputCount = finishedCount;
      loadOutputs();
    }

    if (job.status === 'done' || job.status === 'error') {
      es.close();
      state.activeStream = null;
      state.activeJobId = null;
      setRenderButtonsBusy(false);
      loadStorage();
      if (job.status === 'done') {
        loadOutputs();
        showToast('Render selesai.');
      }
    }
  };

  es.onerror = () => {
    es.close();
    state.activeStream = null;
    state.activeJobId = null;
    setRenderButtonsBusy(false);
  };
}

// 10. Rendered Gallery
async function loadOutputs() {
  const container = el('outputsList');
  try {
    const res = await fetch('/api/outputs');
    const data = await res.json();
    const items = data.items || [];
    const badge = el('outputsCountBadge');
    if (badge) badge.textContent = String(items.length);

    if (items.length === 0) {
      container.innerHTML = '<p class="empty-msg">Belum ada file output di direktori lokal.</p>';
      return;
    }

    container.innerHTML = '';
    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'output-item';

      const video = document.createElement('video');
      video.controls = true;
      video.preload = 'metadata';
      video.src = item.url;

      const actions = document.createElement('div');
      actions.className = 'output-actions';

      const name = document.createElement('span');
      name.className = 'output-name';
      name.textContent = `${item.name} (${formatBytes(item.sizeBytes)})`;

      const btns = document.createElement('div');
      btns.className = 'output-btns';

      const saveGal = document.createElement('button');
      saveGal.type = 'button';
      saveGal.className = 'btn-success-sm';
      saveGal.textContent = 'Simpan ke Galeri HP';
      saveGal.addEventListener('click', async () => {
        try {
          const r = await fetch(`/api/outputs/${encodeURIComponent(item.name)}/save-gallery`, {
            method: 'POST',
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || 'Gagal menyalin ke galeri.');
          showToast('Tersimpan di Galeri HP (Movies/AutoClip)!');
        } catch (e) {
          showToast(e.message, 4500);
        }
      });

      const dl = document.createElement('a');
      dl.href = item.url;
      dl.download = item.name;
      dl.className = 'btn-inline';
      dl.style.textDecoration = 'none';
      dl.textContent = 'Unduh MP4';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger-sm';
      del.textContent = 'Hapus';
      del.addEventListener('click', async () => {
        if (!confirm(`Hapus ${item.name}?`)) return;
        await fetch(`/api/outputs/${encodeURIComponent(item.name)}`, { method: 'DELETE' });
        loadOutputs();
        loadStorage();
      });

      btns.append(saveGal, dl, del);
      actions.append(name, btns);
      card.append(video, actions);
      container.appendChild(card);
    }
  } catch {
    container.innerHTML = '<p class="empty-msg">Gagal memuat daftar file.</p>';
  }
}

// Wire Accessible Feature Tabs (focusgroup + roving tabindex fallback + hidden="until-found" + beforematch)
const tablist = el('featureTablist');
const tabButtons = tablist ? [...tablist.querySelectorAll('[role="tab"]')] : [];
const tabPanels = [...document.querySelectorAll('[role="tabpanel"]')];

function activateTab(selectedTab, { focus = false } = {}) {
  if (!selectedTab) return;
  const targetId = `tab-${selectedTab.dataset.tab}`;

  for (const tab of tabButtons) {
    const isSelected = tab === selectedTab;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.toggleAttribute('focusgroupstart', isSelected);
    tab.tabIndex = isSelected ? 0 : -1;
  }

  for (const panel of tabPanels) {
    if (panel.id === targetId) {
      panel.hidden = false;
      panel.removeAttribute('hidden');
    } else {
      panel.hidden = true;
    }
  }

  try {
    selectedTab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
  } catch {
    selectedTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  if (focus) selectedTab.focus();
  if (selectedTab.dataset.tab === 'clip') renderTimeline();
}

tabButtons.forEach((btn, index) => {
  btn.addEventListener('click', () => activateTab(btn));

  btn.addEventListener('keydown', (ev) => {
    let nextIdx = null;
    if (ev.key === 'ArrowRight') nextIdx = (index + 1) % tabButtons.length;
    else if (ev.key === 'ArrowLeft') nextIdx = (index - 1 + tabButtons.length) % tabButtons.length;
    else if (ev.key === 'Home') nextIdx = 0;
    else if (ev.key === 'End') nextIdx = tabButtons.length - 1;

    if (nextIdx !== null) {
      ev.preventDefault();
      activateTab(tabButtons[nextIdx], { focus: true });
    }
  });
});

tabPanels.forEach((panel) => {
  panel.addEventListener('beforematch', () => {
    const labelId = panel.getAttribute('aria-labelledby');
    const matchingTab = labelId ? el(labelId) : null;
    if (matchingTab) activateTab(matchingTab);
  });
});

// Tab panels use standard `hidden` (display: none) so inactive panels never block pointer events.

// Wire Source Switcher
document.querySelectorAll('#sourceSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#sourceSwitcher .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.sourceMode = btn.dataset.source;
    el('youtubeSourceBox').classList.toggle('hidden', state.sourceMode !== 'youtube');
    el('localSourceBox').classList.toggle('hidden', state.sourceMode !== 'local');
    updateBatchButtonLabel();
    renderTimeline();
  });
});

// Wire Clip Mode (Auto / Manual / Manual + AI)
document.querySelectorAll('#clipSelectMode .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#clipSelectMode .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.clipMode = btn.dataset.cmode;
    if (state.clipMode === 'manual') {
      state.selectedClips.clear();
      el('suggestedList').querySelectorAll('.film-card').forEach((c) => c.classList.remove('active'));
      updateBatchButtonLabel();
      renderBatchClipsEditor();
      renderTimeline();
    } else if (state.clipMode === 'ai') {
      handleGenerateAiHook();
    }
  });
});

// Wire Aspect Ratio Switcher (9:16 Portrait vs 1:1 Square)
const LAYOUT_LABELS = {
  'face-track': 'Ikuti Wajah Otomatis',
  'auto-split': 'Otomatis 1/2/Banyak Orang',
  'gaming-split': 'Gameplay 4:3 + Facecam',
  'group-stage': 'Grup Ramai (3+ Orang)',
  'split-screen': 'Split Podcast (Atas-Bawah)',
  'white-bar': 'Bar Putih Viral',
  'blur-bg': 'Video Utuh + Blur',
  center: 'Tengah Statis',
  manual: 'Geser Manual',
};

function updateMonitorLabel() {
  const mode = el('cropMode').value;
  el('previewModeTag').textContent = `${state.aspectRatio} • ${LAYOUT_LABELS[mode] || mode}`;
}

document.querySelectorAll('#aspectSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#aspectSwitcher .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.aspectRatio = btn.dataset.aspect;
    el('aspectRatio').value = state.aspectRatio;
    updateMonitorLabel();
    renderPreviewCanvas();
  });
});

function setAspectRatioUI(aspect) {
  state.aspectRatio = aspect;
  el('aspectRatio').value = aspect;
  document.querySelectorAll('#aspectSwitcher .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.aspect === aspect);
  });
  updateMonitorLabel();
}

// Wire Layout Cards (Gameplay automatically switches to 2:3!)
document.querySelectorAll('#layoutCards .layout-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('#layoutCards .layout-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    const mode = card.dataset.mode;
    el('cropMode').value = mode;
    if (mode === 'gaming-split') {
      setAspectRatioUI('2:3');
    } else if (state.aspectRatio === '2:3') {
      setAspectRatioUI('9:16');
    } else {
      updateMonitorLabel();
    }
    el('manualOffsetWrap').classList.toggle('hidden', mode !== 'manual');
    el('gamingSplitWrap').classList.toggle('hidden', mode !== 'gaming-split');
    renderPreviewCanvas();
  });
});

// Wire Gaming Split Controls
el('gamingCamCorner').addEventListener('change', () => {
  const corner = el('gamingCamCorner').value;
  el('gamingCustomXY').classList.toggle('hidden', corner !== 'custom');
  el('gamingCamSizeWrap').classList.toggle('hidden', corner === 'none');
  renderPreviewCanvas();
});
el('gamingAspect').addEventListener('change', renderPreviewCanvas);
['gamingPanX', 'gamingCamSize', 'gamingCamX', 'gamingCamY'].forEach((id) => {
  el(id).addEventListener('input', () => {
    el(`${id}Val`).textContent = `${el(id).value}%`;
    renderPreviewCanvas();
  });
});

// Wire Caption Case (aa / AA / Aa) & Words Per Line (1W / 2W / 3W / 4W) & Position Presets
document.querySelectorAll('#caseSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#caseSwitcher .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el('subTextCase').value = btn.dataset.case;
    updateFontLivePreview();
    renderPreviewCanvas();
  });
});

document.querySelectorAll('#wplSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#wplSwitcher .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el('wordsPerLine').value = btn.dataset.wpl;
    renderPreviewCanvas();
  });
});

document.querySelectorAll('#subPosPresets .preset-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('#subPosPresets .preset-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    el('subMarginV').value = pill.dataset.pos;
    el('subMarginVVal').textContent = pill.dataset.pos;
    renderPreviewCanvas();
  });
});

// Wire Watermark Logo Upload & Sliders
el('wmLogoInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      state.wmLogoImg = img;
      el('wmLogoTitle').textContent = `Logo: ${file.name}`;
      el('clearWmLogoBtn').classList.remove('hidden');
      try {
        localStorage.setItem('autoclip_wm_logo', reader.result);
      } catch {
        // Ignore quota limits
      }
      renderPreviewCanvas();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

el('clearWmLogoBtn').addEventListener('click', () => {
  state.wmLogoImg = null;
  el('wmLogoInput').value = '';
  el('wmLogoTitle').textContent = 'Upload Logo PNG / WebP Transparan';
  el('clearWmLogoBtn').classList.add('hidden');
  localStorage.removeItem('autoclip_wm_logo');
  renderPreviewCanvas();
});

['wmScale', 'wmOpacity1', 'wmOpacity2'].forEach((id) => {
  el(id).addEventListener('input', () => {
    el(`${id}Val`).textContent = `${el(id).value}%`;
    renderPreviewCanvas();
  });
});

// Wire Duration Presets & Interactive Timeline Dragging
document.querySelectorAll('.duration-presets .preset-pill[data-dur]').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.duration-presets .preset-pill[data-dur]').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    const dur = Number(pill.dataset.dur) || 45;
    const start = Number(el('startSec').value) || 0;
    el('endSec').value = Math.min(Math.floor(getTotalMediaDuration()), start + dur);
    renderTimeline();
  });
});

const tlCanvas = el('timelineCanvas');
tlCanvas.addEventListener('pointerdown', (ev) => {
  state.isDraggingTimeline = true;
  tlCanvas.setPointerCapture(ev.pointerId);
  scrubTimelineAtEvent(ev);
});
tlCanvas.addEventListener('pointermove', (ev) => {
  if (state.isDraggingTimeline) scrubTimelineAtEvent(ev);
});
tlCanvas.addEventListener('pointerup', () => {
  state.isDraggingTimeline = false;
});

el('startSec').addEventListener('input', renderTimeline);
el('endSec').addEventListener('input', renderTimeline);

// Wire Main Actions
el('inspectBtn').addEventListener('click', handleInspect);
el('renderBtn').addEventListener('click', handleRender);
el('renderBatchBtn').addEventListener('click', handleBatchRender);
el('refreshOutputsBtn').addEventListener('click', loadOutputs);
el('batchCount').addEventListener('input', updateBatchButtonLabel);
el('loadSubEditorBtn').addEventListener('click', handleLoadSubEditor);
el('generateAiHookBtn').addEventListener('click', handleGenerateAiHook);

el('cancelJobBtn').addEventListener('click', async () => {
  if (!state.activeJobId) return;
  await fetch(`/api/jobs/${encodeURIComponent(state.activeJobId)}/cancel`, { method: 'POST' });
  showToast('Permintaan pembatalan dikirim.');
});

el('clearCustomSubsBtn').addEventListener('click', () => {
  state.customSubtitleCues = null;
  state.customSubtitleWords = null;
  state.selectedWordIdx = -1;
  state.captionEditCount = 0;
  el('subEditorBox').classList.add('hidden');
  el('clearCustomSubsBtn').classList.add('hidden');
  updateCaptionEditBadge();
  renderPreviewCanvas();
  showToast('Menggunakan subtitle otomatis.');
});

el('copyAiCaptionBtn').addEventListener('click', async () => {
  const fullCopy = `${el('aiOpeningHookOut').value}\n\n${el('aiCaptionOut').value}`.trim();
  try {
    await navigator.clipboard.writeText(fullCopy);
    showToast('Hook + Deskripsi disalin.');
  } catch {
    el('aiCaptionOut').select();
    document.execCommand('copy');
    showToast('Disalin ke clipboard.');
  }
});

el('localVideoInput').addEventListener('change', (e) => {
  handleLocalVideoUpload(e.target.files[0]);
});

el('bgmUploadInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const res = await fetch('/api/bgm/upload', {
      method: 'POST',
      headers: { 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengunggah BGM.');
    await loadBgmList();
    el('bgmSelect').value = data.uploaded;
    showToast(`Track "${data.uploaded}" ditambahkan.`);
  } catch (err) {
    showToast(err.message, 4000);
  }
});

el('bgmVolume').addEventListener('input', () => {
  el('bgmVolVal').textContent = `${el('bgmVolume').value}%`;
});

el('subFontSize').addEventListener('input', () => {
  el('subFontSizeVal').textContent = `${el('subFontSize').value}px`;
  renderPreviewCanvas();
});

el('subMarginV').addEventListener('input', () => {
  el('subMarginVVal').textContent = el('subMarginV').value;
  renderPreviewCanvas();
});

el('clearCacheBtn').addEventListener('click', async () => {
  if (!confirm('Kosongkan seluruh cache video & file upload sementara?')) return;
  const res = await fetch('/api/cache/clear', { method: 'POST' });
  const data = await res.json();
  el('storageText').textContent = `CACHE ${formatBytes(data.cacheBytes)}`;
  showToast(`Cache dibersihkan (${data.removed} file dihapus).`);
});

el('selectAllClipsBtn').addEventListener('click', () => {
  if (!state.video || !Array.isArray(state.video.suggestedClips)) return;
  state.selectedClips.clear();
  el('suggestedList')
    .querySelectorAll('.film-card')
    .forEach((card) => {
      state.selectedClips.add(Number(card.dataset.idx));
      card.classList.add('active');
    });
  updateBatchButtonLabel();
  renderBatchClipsEditor();
  applyClipFilter();
  renderTimeline();
});

el('clearClipsBtn').addEventListener('click', () => {
  state.selectedClips.clear();
  el('suggestedList')
    .querySelectorAll('.film-card')
    .forEach((card) => card.classList.remove('active'));
  updateBatchButtonLabel();
  renderBatchClipsEditor();
  applyClipFilter();
  renderTimeline();
});

// Wire Clip Filter Switcher (All / Hot ★8+ / Terpilih)
document.querySelectorAll('#clipFilterSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#clipFilterSwitcher .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.clipFilter = btn.dataset.cfilter || 'all';
    applyClipFilter();
  });
});

// Wire Visual Font Cards, Quick Caption Style Pills & Time Offset Calibration
document.querySelectorAll('#fontCardsGrid .font-card').forEach((card) => {
  card.addEventListener('click', () => {
    el('subFontName').value = card.dataset.font;
    updateFontLivePreview();
    renderPreviewCanvas();
  });
});

document.querySelectorAll('#captionStylePills .preset-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    el('subBorderMode').value = pill.dataset.bmode;
    updateFontLivePreview();
    renderPreviewCanvas();
  });
});

if (el('subTimeOffsetMs')) {
  el('subTimeOffsetMs').addEventListener('input', () => {
    const val = Number(el('subTimeOffsetMs').value) || 0;
    el('subTimeOffsetVal').textContent = `${val > 0 ? '+' : ''}${val} ms`;
  });
}

if (el('resetTimeOffsetBtn')) {
  el('resetTimeOffsetBtn').addEventListener('click', () => {
    el('subTimeOffsetMs').value = 0;
    el('subTimeOffsetVal').textContent = '0 ms';
    showToast('Kalibrasi waktu direset ke 0 ms.');
  });
}

// Wire Anti-Copyright Sticker Picker & Watermark Motion
document.querySelectorAll('#wmStickerPicker .sticker-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#wmStickerPicker .sticker-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el('wmSticker').value = btn.dataset.sticker || '';
    renderPreviewCanvas();
  });
});

if (el('wmMotion')) {
  el('wmMotion').addEventListener('change', renderPreviewCanvas);
}

el('manualOffsetPct').addEventListener('input', () => {
  el('manualOffsetVal').textContent = `${el('manualOffsetPct').value}%`;
  renderPreviewCanvas();
});

el('enableSubs').addEventListener('change', () => {
  el('subsOptions').classList.toggle('hidden', !el('enableSubs').checked);
  renderPreviewCanvas();
});

el('aiProvider').addEventListener('change', () => {
  const isGemini = el('aiProvider').value === 'gemini';
  el('aiKeyWrap').classList.toggle('hidden', !isGemini);
  el('aiOllamaWrap').classList.toggle('hidden', isGemini);
});

[
  'bannerText',
  'titleCardStyle',
  'enableTitleInVideo',
  'enableWatermark',
  'wmPosition',
  'watermarkText',
  'watermarkText2',
  'bannerColor',
  'videoLook',
  'subFontName',
  'subBorderMode',
  'subHighlightFontMode',
  'showSafeZones',
  'enableVignette',
  'enableProgressBar',
  'subPrimaryColor',
  'subHighlightColor',
].forEach((id) => {
  const node = el(id);
  if (!node) return;
  node.addEventListener('input', () => {
    updateFontLivePreview();
    renderPreviewCanvas();
  });
  node.addEventListener('change', () => {
    updateFontLivePreview();
    renderPreviewCanvas();
  });
});

document.querySelectorAll('.sub-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sub-preset').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    el('subPrimaryColor').value = btn.dataset.primary;
    el('subHighlightColor').value = btn.dataset.highlight;
    updateFontLivePreview();
    renderPreviewCanvas();
  });
});

// Restore saved AI preferences & Watermark Logo
const savedProvider = localStorage.getItem('autoclip_ai_provider');
if (savedProvider) {
  el('aiProvider').value = savedProvider;
  el('aiProvider').dispatchEvent(new Event('change'));
}
const savedKey = localStorage.getItem('autoclip_gemini_key');
if (savedKey) el('aiApiKey').value = savedKey;
const savedOllama = localStorage.getItem('autoclip_ollama_url');
if (savedOllama) el('aiOllamaUrl').value = savedOllama;

const savedWmLogo = localStorage.getItem('autoclip_wm_logo');
if (savedWmLogo) {
  const img = new Image();
  img.onload = () => {
    state.wmLogoImg = img;
    el('wmLogoTitle').textContent = 'Logo tersimpan aktif';
    el('clearWmLogoBtn').classList.remove('hidden');
    renderPreviewCanvas();
  };
  img.src = savedWmLogo;
}

// === 11. Niche 1-Click Templates, Caption Preset Gallery, Hook Style Gallery & Auto SFX ===
const NICHE_TEMPLATES = [
  {
    id: 'podcast-malam',
    niche: 'podcast',
    name: 'Podcast Malam',
    desc: '9:16 • Face Track • Warm • Hijau Stabilo',
    aspect: '9:16',
    cropMode: 'face-track',
    videoLook: 'warm',
    titleStyle: 'acid-tag',
    font: 'Montserrat ExtraBold',
    hlMode: 'serif-italic',
    primary: '#ffffff',
    highlight: '#c8ff00',
    border: 'outline',
    textCase: 'lower',
    sfx: 'low',
  },
  {
    id: 'ngobrol-berdua',
    niche: 'podcast',
    name: 'Ngobrol Berdua',
    desc: '9:16 • Split 2 Orang • Kuning Viral',
    aspect: '9:16',
    cropMode: 'split-screen',
    videoLook: 'crisp',
    titleStyle: 'pill',
    font: 'Poppins ExtraBold',
    hlMode: 'sans-bold',
    primary: '#ffffff',
    highlight: '#ffe600',
    border: 'outline',
    textCase: 'upper',
    sfx: 'low',
  },
  {
    id: 'motivasi-tegas',
    niche: 'motivasi',
    name: 'Motivasi Tegas',
    desc: '9:16 • Anton Impact • Kuning Stabilo • SFX',
    aspect: '9:16',
    cropMode: 'face-track',
    videoLook: 'vivid',
    titleStyle: 'yellow-hi',
    font: 'Anton',
    hlMode: 'anton',
    primary: '#ffffff',
    highlight: '#ffe600',
    border: 'outline',
    textCase: 'upper',
    sfx: 'medium',
  },
  {
    id: 'angka-duit',
    niche: 'motivasi',
    name: 'Angka & Duit',
    desc: '9:16 • Hitam di Putih • Cinema • Hijau Neon',
    aspect: '9:16',
    cropMode: 'face-track',
    videoLook: 'cinema',
    titleStyle: 'black-white',
    font: 'Plus Jakarta Sans',
    hlMode: 'sans-bold',
    primary: '#ffffff',
    highlight: '#39ff14',
    border: 'box',
    textCase: 'title',
    sfx: 'medium',
  },
  {
    id: 'gaming-pro',
    niche: 'gaming',
    name: 'Gaming Pro 4:3',
    desc: '2:3 • Gameplay + Facecam • Bangers Glow',
    aspect: '2:3',
    cropMode: 'gaming-split',
    videoLook: 'vivid',
    titleStyle: 'neon-glow',
    font: 'Bangers',
    hlMode: 'bangers',
    primary: '#ffffff',
    highlight: '#00e5ff',
    border: 'glow',
    textCase: 'upper',
    sfx: 'high',
  },
  {
    id: 'berita-viral',
    niche: 'berita',
    name: 'Berita Viral',
    desc: '9:16 • Bar Putih Viral • Oswald Breaking',
    aspect: '9:16',
    cropMode: 'white-bar',
    videoLook: 'crisp',
    titleStyle: 'news-bar',
    font: 'Oswald',
    hlMode: 'sans-bold',
    primary: '#ffffff',
    highlight: '#ff4d6d',
    border: 'box',
    textCase: 'upper',
    sfx: 'low',
  },
  {
    id: 'kajian-tenang',
    niche: 'kajian',
    name: 'Kajian Tenang',
    desc: '9:16 • Utuh + Blur • Playfair Plain White',
    aspect: '9:16',
    cropMode: 'blur-bg',
    videoLook: 'warm',
    titleStyle: 'editorial',
    font: 'Playfair Display',
    hlMode: 'serif-italic',
    primary: '#ffffff',
    highlight: '#ffe600',
    border: 'plain',
    textCase: 'title',
    sfx: 'off',
  },
  {
    id: 'promo-jualan',
    niche: 'jualan',
    name: 'Promo Jualan',
    desc: '4:5 Feed • Subtract Kontras • SFX Banyak',
    aspect: '4:5',
    cropMode: 'face-track',
    videoLook: 'vivid',
    titleStyle: 'yellow-hi',
    font: 'Poppins ExtraBold',
    hlMode: 'sans-bold',
    primary: '#ffffff',
    highlight: '#ffe600',
    border: 'subtract',
    textCase: 'upper',
    sfx: 'high',
  },
  {
    id: 'clipper-anticr',
    niche: 'podcast',
    name: 'Clipper Anti-CR',
    desc: '9:16 • Auto 1/2/3+ • Bounce 👽 • Guard',
    aspect: '9:16',
    cropMode: 'auto-split',
    videoLook: 'crisp',
    titleStyle: 'acid-tag',
    font: 'Montserrat ExtraBold',
    hlMode: 'serif-italic',
    primary: '#ffffff',
    highlight: '#c8ff00',
    border: 'outline',
    textCase: 'lower',
    sfx: 'medium',
    sticker: '👽',
    wmMotion: 'bounce',
    antiCopyright: true,
  },
];

const CAPTION_PRESETS = [
  { id: 'pop-kuning', name: 'Pop Kuning', demo: 'POP KUNING', font: 'Montserrat ExtraBold', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#ffe600', border: 'outline', textCase: 'upper', demoBg: 'transparent', demoColor: '#ffe600' },
  { id: 'hijau-tebal', name: 'Hijau Stabilo', demo: 'hijau viral', font: 'Montserrat ExtraBold', hlMode: 'serif-italic', primary: '#ffffff', highlight: '#c8ff00', border: 'outline', textCase: 'lower', demoBg: 'transparent', demoColor: '#c8ff00' },
  { id: 'merah-nendang', name: 'Merah Nendang', demo: 'MERAH TEGAS', font: 'Anton', hlMode: 'anton', primary: '#ffffff', highlight: '#ff4d6d', border: 'outline', textCase: 'upper', demoBg: 'transparent', demoColor: '#ff4d6d' },
  { id: 'neon-biru', name: 'Neon Biru', demo: 'NEON CYAN', font: 'Space Grotesk', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#00e5ff', border: 'glow', textCase: 'upper', demoBg: 'transparent', demoColor: '#00e5ff' },
  { id: 'kotak-hitam', name: 'Kotak Hitam', demo: 'Kotak Gelap', font: 'Plus Jakarta Sans', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#c8ff00', border: 'box', textCase: 'title', demoBg: '#000000', demoColor: '#c8ff00' },
  { id: 'plain-putih', name: 'Plain Putih', demo: 'Plain Bersih', font: 'Poppins ExtraBold', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#ffffff', border: 'plain', textCase: 'title', demoBg: 'transparent', demoColor: '#ffffff' },
  { id: 'serif-elegan', name: 'Serif Elegan', demo: 'Serif Estetik', font: 'Playfair Display', hlMode: 'serif-italic', primary: '#ffffff', highlight: '#ffe600', border: 'plain', textCase: 'title', demoBg: 'transparent', demoColor: '#ffe600' },
  { id: 'komik-seru', name: 'Komik Seru', demo: 'KOMIK POP!', font: 'Bangers', hlMode: 'bangers', primary: '#ffffff', highlight: '#39ff14', border: 'outline', textCase: 'upper', demoBg: 'transparent', demoColor: '#39ff14' },
  { id: 'subtract-viral', name: 'Subtract Viral', demo: 'SUBTRACT', font: 'Oswald', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#c8ff00', border: 'subtract', textCase: 'upper', demoBg: '#c8ff00', demoColor: '#111111' },
  { id: 'promo-merah', name: 'Promo Jualan', demo: 'HARGA SPESIAL', font: 'Bebas Neue', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#ffe600', border: 'subtract', textCase: 'upper', demoBg: '#ffe600', demoColor: '#111111' },
  { id: 'glow-pink', name: 'Glow Pink', demo: 'GLOW PINK', font: 'Poppins ExtraBold', hlMode: 'serif-italic', primary: '#ffffff', highlight: '#ff6b9d', border: 'glow', textCase: 'lower', demoBg: 'transparent', demoColor: '#ff6b9d' },
  { id: 'impact-putih', name: 'Impact Tegas', demo: 'TEGAS PADAT', font: 'Anton', hlMode: 'sans-bold', primary: '#ffffff', highlight: '#00e5ff', border: 'box', textCase: 'upper', demoBg: '#000000', demoColor: '#00e5ff' },
];

const HOOK_STYLE_CARDS = [
  { id: 'acid-tag', name: 'Label Hijau', bg: '#c8ff00', color: '#111111' },
  { id: 'black-white', name: 'Hitam di Putih', bg: '#ffffff', color: '#111111' },
  { id: 'yellow-hi', name: 'Kuning Stabilo', bg: '#ffe600', color: '#111111' },
  { id: 'news-bar', name: 'Judul Berita', bg: '#ef4444', color: '#ffffff' },
  { id: 'neon-glow', name: 'Neon Glow', bg: '#111111', color: '#00e5ff' },
  { id: 'pill', name: 'Kapsul Warna', bg: '#c8ff00', color: '#111111' },
  { id: 'editorial', name: 'Miring Estetik', bg: '#1f2937', color: '#ffe600' },
  { id: 'boxed', name: 'Kotak Gelap', bg: '#111111', color: '#ffffff' },
  { id: 'minimal', name: 'Minimalis', bg: '#222222', color: '#e5e7eb' },
];

function applySfxLevelUI(level) {
  if (!el('sfxLevel')) return;
  el('sfxLevel').value = level;
  document.querySelectorAll('#sfxLevelSwitcher .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.sfx === level);
  });
}

function applyCaptionPreset(preset) {
  if (!preset) return;
  el('subFontName').value = preset.font;
  el('subHighlightFontMode').value = preset.hlMode;
  el('subPrimaryColor').value = preset.primary;
  el('subHighlightColor').value = preset.highlight;
  el('subBorderMode').value = preset.border;
  el('subTextCase').value = preset.textCase;
  document.querySelectorAll('#caseSwitcher .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.case === preset.textCase);
  });
  document.querySelectorAll('#captionPresetGallery .cap-preset-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.preset === preset.id);
  });
  updateFontLivePreview();
  renderPreviewCanvas();
}

function applyNicheTemplate(tpl) {
  if (!tpl) return;
  setAspectRatioUI(tpl.aspect);
  el('cropMode').value = tpl.cropMode;
  document.querySelectorAll('#layoutCards .layout-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.mode === tpl.cropMode);
  });
  el('manualOffsetWrap').classList.toggle('hidden', tpl.cropMode !== 'manual');
  el('gamingSplitWrap').classList.toggle('hidden', tpl.cropMode !== 'gaming-split');
  el('videoLook').value = tpl.videoLook;
  el('titleCardStyle').value = tpl.titleStyle;
  el('bannerColor').value = tpl.highlight;
  applyCaptionPreset({
    id: '',
    font: tpl.font,
    hlMode: tpl.hlMode,
    primary: tpl.primary,
    highlight: tpl.highlight,
    border: tpl.border,
    textCase: tpl.textCase,
  });
  applySfxLevelUI(tpl.sfx || 'off');

  if (tpl.sticker !== undefined && el('wmSticker')) {
    el('wmSticker').value = tpl.sticker;
    document.querySelectorAll('#wmStickerPicker .sticker-btn').forEach((b) => {
      b.classList.toggle('active', (b.dataset.sticker || '') === tpl.sticker);
    });
  }
  if (tpl.wmMotion && el('wmMotion')) {
    el('wmMotion').value = tpl.wmMotion;
  }
  if (typeof tpl.antiCopyright === 'boolean' && el('enableAntiCopyright')) {
    el('enableAntiCopyright').checked = tpl.antiCopyright;
  }

  document.querySelectorAll('#hookStyleGallery .hook-style-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.hstyle === tpl.titleStyle);
  });
  document.querySelectorAll('#nicheTemplateGrid .tpl-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.tpl === tpl.id);
  });
  updateMonitorLabel();
  renderPreviewCanvas();
  showToast(`Template "${tpl.name}" diterapkan!`);
}

function renderNicheTemplates(filterNiche = 'all') {
  const grid = el('nicheTemplateGrid');
  if (!grid) return;
  grid.innerHTML = '';
  NICHE_TEMPLATES.filter((t) => filterNiche === 'all' || t.niche === filterNiche).forEach((tpl) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tpl-card';
    btn.dataset.tpl = tpl.id;
    btn.innerHTML = `
      <div class="tpl-top">
        <strong>${tpl.name}</strong>
        <span class="tpl-badge">${tpl.niche}</span>
      </div>
      <small>${tpl.desc}</small>
    `;
    btn.addEventListener('click', () => applyNicheTemplate(tpl));
    grid.appendChild(btn);
  });
}

function renderCaptionPresetGallery() {
  const grid = el('captionPresetGallery');
  if (!grid) return;
  grid.innerHTML = '';
  CAPTION_PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cap-preset-card';
    btn.dataset.preset = preset.id;
    btn.innerHTML = `
      <span class="cp-demo" style="font-family:'${preset.font}',sans-serif;background:${preset.demoBg};color:${preset.demoColor};">${preset.demo}</span>
      <small>${preset.name}</small>
    `;
    btn.addEventListener('click', () => {
      applyCaptionPreset(preset);
      showToast(`Gaya caption "${preset.name}" aktif.`);
    });
    grid.appendChild(btn);
  });
}

function renderHookStyleGallery() {
  const grid = el('hookStyleGallery');
  if (!grid) return;
  grid.innerHTML = '';
  const current = el('titleCardStyle') ? el('titleCardStyle').value : 'acid-tag';
  HOOK_STYLE_CARDS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hook-style-card' + (item.id === current ? ' active' : '');
    btn.dataset.hstyle = item.id;
    btn.innerHTML = `
      <span class="hs-chip" style="background:${item.bg};color:${item.color};">JUDUL HOOK</span>
      <small>${item.name}</small>
    `;
    btn.addEventListener('click', () => {
      el('titleCardStyle').value = item.id;
      grid.querySelectorAll('.hook-style-card').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      renderPreviewCanvas();
    });
    grid.appendChild(btn);
  });
}

document.querySelectorAll('#nicheFilterBar .preset-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('#nicheFilterBar .preset-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    renderNicheTemplates(pill.dataset.niche || 'all');
  });
});

document.querySelectorAll('#sfxLevelSwitcher .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    applySfxLevelUI(btn.dataset.sfx || 'off');
  });
});

if (el('titleCardStyle')) {
  el('titleCardStyle').addEventListener('change', () => {
    const val = el('titleCardStyle').value;
    document.querySelectorAll('#hookStyleGallery .hook-style-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.hstyle === val);
    });
  });
}

// === 12. Interactive Preview Canvas Drag & Drop Controller (Touch + Mouse) ===
function updateSelectedLayerLabel() {
  const pill = el('selectedLayerTag');
  if (!pill) return;
  const labels = {
    title: 'TERPILIH: JUDUL / HOOK',
    subtitle: 'TERPILIH: SUBTITLE',
    watermark: 'TERPILIH: WATERMARK',
  };
  pill.textContent = state.selectedLayer ? labels[state.selectedLayer] : 'DRAG: KETUK ELEMEN';
}

function getCanvasPointerCoords(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
    y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function hitTestPreviewLayers(px, py) {
  const pad = 14;
  const order = ['subtitle', 'watermark', 'title'];
  for (const key of order) {
    const b = state.hitBoxes[key];
    if (!b) continue;
    if (px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad) {
      return key;
    }
  }
  return null;
}

const previewCanvasEl = el('previewCanvas');
if (previewCanvasEl) {
  previewCanvasEl.addEventListener('pointerdown', (ev) => {
    const pt = getCanvasPointerCoords(previewCanvasEl, ev);
    const hit = hitTestPreviewLayers(pt.x, pt.y);
    state.selectedLayer = hit;
    updateSelectedLayerLabel();

    if (!hit) {
      renderPreviewCanvas();
      return;
    }

    state.draggingLayer = hit;
    state.snapCenterX = false;
    previewCanvasEl.classList.add('dragging');
    try {
      previewCanvasEl.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    const w = previewCanvasEl.width;
    const h = previewCanvasEl.height;
    if (hit === 'title') {
      state.dragOffset = {
        dx: pt.x - w * state.editorPos.titleX,
        dy: pt.y - h * state.editorPos.titleY,
      };
    } else if (hit === 'watermark') {
      const box = state.hitBoxes.watermark;
      const curCenterX = box ? box.x + box.w / 2 : w * state.editorPos.wmX;
      const curTopY = box ? box.y + 6 : h * state.editorPos.wmY;
      state.editorPos.wmX = Math.max(0.08, Math.min(0.92, curCenterX / w));
      state.editorPos.wmY = Math.max(0.03, Math.min(0.92, curTopY / h));
      state.dragOffset = {
        dx: pt.x - w * state.editorPos.wmX,
        dy: pt.y - h * state.editorPos.wmY,
      };
    } else if (hit === 'subtitle') {
      const curMarginV = Number(el('subMarginV').value) || 440;
      const curY = h - (curMarginV / 1920) * h;
      state.dragOffset = { dx: 0, dy: pt.y - curY };
    }

    renderPreviewCanvas();
  });

  previewCanvasEl.addEventListener('pointermove', (ev) => {
    if (!state.draggingLayer) return;
    const pt = getCanvasPointerCoords(previewCanvasEl, ev);
    const w = previewCanvasEl.width;
    const h = previewCanvasEl.height;
    state.snapCenterX = false;

    if (state.draggingLayer === 'title') {
      let nx = (pt.x - state.dragOffset.dx) / w;
      let ny = (pt.y - state.dragOffset.dy) / h;
      if (Math.abs(nx - 0.5) < 0.03) {
        nx = 0.5;
        state.snapCenterX = true;
      }
      state.editorPos.titleX = Math.max(0.12, Math.min(0.88, nx));
      state.editorPos.titleY = Math.max(0.02, Math.min(0.82, ny));
    } else if (state.draggingLayer === 'watermark') {
      if (el('wmPosition') && el('wmPosition').value !== 'custom') {
        el('wmPosition').value = 'custom';
      }
      let nx = (pt.x - state.dragOffset.dx) / w;
      let ny = (pt.y - state.dragOffset.dy) / h;
      if (Math.abs(nx - 0.5) < 0.03) {
        nx = 0.5;
        state.snapCenterX = true;
      }
      state.editorPos.wmX = Math.max(0.08, Math.min(0.92, nx));
      state.editorPos.wmY = Math.max(0.03, Math.min(0.92, ny));
    } else if (state.draggingLayer === 'subtitle') {
      const targetY = pt.y - state.dragOffset.dy;
      const marginV = Math.round(Math.max(180, Math.min(1500, ((h - targetY) / h) * 1920)));
      el('subMarginV').value = marginV;
      el('subMarginVVal').textContent = String(marginV);
    }

    renderPreviewCanvas();
  });

  const endPreviewDrag = () => {
    if (!state.draggingLayer) return;
    state.draggingLayer = null;
    state.snapCenterX = false;
    previewCanvasEl.classList.remove('dragging');
    renderPreviewCanvas();
  };
  previewCanvasEl.addEventListener('pointerup', endPreviewDrag);
  previewCanvasEl.addEventListener('pointercancel', endPreviewDrag);
}

function adjustSelectedLayerScale(deltaDir) {
  const layer = state.selectedLayer || 'subtitle';
  if (layer === 'subtitle') {
    const cur = Number(el('subFontSize').value) || 60;
    const next = Math.max(44, Math.min(82, cur + deltaDir * 4));
    el('subFontSize').value = next;
    el('subFontSizeVal').textContent = `${next}px`;
  } else if (layer === 'watermark') {
    const cur = Number(el('wmScale').value) || 100;
    const next = Math.max(40, Math.min(180, cur + deltaDir * 10));
    el('wmScale').value = next;
    el('wmScaleVal').textContent = `${next}%`;
  } else if (layer === 'title') {
    const cur = Number(state.editorPos.titleScale) || 1.0;
    state.editorPos.titleScale = Number(Math.max(0.65, Math.min(1.55, cur + deltaDir * 0.1)).toFixed(2));
  }
  renderPreviewCanvas();
}

if (el('layerScaleDownBtn')) {
  el('layerScaleDownBtn').addEventListener('click', () => adjustSelectedLayerScale(-1));
}
if (el('layerScaleUpBtn')) {
  el('layerScaleUpBtn').addEventListener('click', () => adjustSelectedLayerScale(1));
}
if (el('resetCanvasPosBtn')) {
  el('resetCanvasPosBtn').addEventListener('click', () => {
    state.editorPos = { titleX: 0.5, titleY: 0.075, titleScale: 1.0, wmX: 0.5, wmY: 0.88 };
    state.selectedLayer = null;
    if (el('wmPosition') && el('wmPosition').value === 'custom') {
      el('wmPosition').value = 'bottom-center';
    }
    el('subMarginV').value = 440;
    el('subMarginVVal').textContent = '440';
    updateSelectedLayerLabel();
    renderPreviewCanvas();
    showToast('Posisi Judul, Subtitle & Watermark direset.');
  });
}

// Init
renderNicheTemplates('all');
renderCaptionPresetGallery();
renderHookStyleGallery();
loadStorage();
loadBgmList();
loadOutputs();
renderTimeline();
updateFontLivePreview();
renderPreviewCanvas();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    updateFontLivePreview();
    renderPreviewCanvas();
  });
}
