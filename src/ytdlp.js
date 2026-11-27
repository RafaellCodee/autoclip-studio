const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function isValidUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extract a canonical video key from any YouTube URL format (watch, youtu.be, shorts, live, embed)
 * or hash non-YouTube URLs so identical videos ALWAYS map to the same cache file.
 */
function extractVideoKey(rawUrl, providedId) {
  if (providedId && typeof providedId === 'string') {
    const clean = providedId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (clean.length >= 6) return clean;
  }

  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return id.replace(/[^a-zA-Z0-9_-]/g, '');
    }

    if (host.endsWith('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return v.replace(/[^a-zA-Z0-9_-]/g, '');

      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
        return parts[1].replace(/[^a-zA-Z0-9_-]/g, '');
      }
    }
  } catch {
    // Fall through to URL hash
  }

  return crypto.createHash('sha1').update(String(rawUrl || '')).digest('hex').slice(0, 12);
}

/**
 * Find an already-downloaded valid FULL MP4 for this videoKey in cacheDir (excluding _sec_ partial files).
 */
function findCachedVideo(cacheDir, videoKey) {
  if (!cacheDir || !fs.existsSync(cacheDir)) return null;
  const prefix = `${videoKey}_`;
  const candidates = fs
    .readdirSync(cacheDir)
    .filter(
      (f) =>
        (f.startsWith(prefix) || f === `${videoKey}.mp4`) &&
        f.endsWith('.mp4') &&
        !f.includes('_sec_')
    )
    .map((f) => {
      const full = path.join(cacheDir, f);
      const stat = fs.statSync(full);
      const resMatch = f.match(/_(\d+)p\.mp4$/);
      return {
        full,
        size: stat.size,
        height: resMatch ? parseInt(resMatch[1], 10) : 0,
      };
    })
    .filter((item) => item.size > 1024 * 50)
    .sort((a, b) => b.height - a.height || b.size - a.size);

  return candidates.length > 0 ? candidates[0].full : null;
}

/**
 * Find an already-downloaded partial section file `_sec_<start>-<end>_*p.mp4` that covers `[reqStart, reqEnd]`.
 */
function findCoveringSection(cacheDir, videoKey, reqStart, reqEnd) {
  if (!cacheDir || !fs.existsSync(cacheDir)) return null;
  const prefix = `${videoKey}_sec_`;
  for (const f of fs.readdirSync(cacheDir)) {
    if (!f.startsWith(prefix) || !f.endsWith('.mp4')) continue;
    const m = f.match(/_sec_(\d+)-(\d+)_/);
    if (!m) continue;
    const s0 = parseInt(m[1], 10);
    const s1 = parseInt(m[2], 10);
    const full = path.join(cacheDir, f);
    if (s0 <= reqStart && s1 >= reqEnd && fs.statSync(full).size > 1024 * 20) {
      return { path: full, secStart: s0, secEnd: s1 };
    }
  }
  return null;
}

function runCommand(cmd, args, { onStderr, onStdout } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { shell: false, windowsHide: true });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (onStdout) onStdout(text);
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (onStderr) onStderr(text);
    });

    proc.on('error', (err) => {
      reject(new Error(`Gagal menjalankan "${cmd}": ${err.message}`));
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const tail = stderr.trim().split(/\r?\n/).slice(-6).join('\n');
        reject(new Error(`${cmd} exited with code ${code}: ${tail || 'Unknown error'}`));
      }
    });
  });
}

/**
 * Extract top highlight suggestions with DYNAMIC, NATURAL durations (28s - 115s)
 * by expanding along contiguous YouTube heatmap hills (or natural chapter lengths)
 * instead of forcing a flat 45-second cutoff.
 */
function extractSuggestedClips(info, preferredDuration = 0, maxClips = 8) {
  const duration = Number(info.duration || 0);
  if (!duration || duration < 10) return [];

  const isDynamic = !preferredDuration || preferredDuration <= 0;
  const minClipLen = isDynamic ? 28 : Math.max(12, preferredDuration - 10);
  const maxClipLen = isDynamic ? 110 : Math.max(minClipLen + 10, preferredDuration + 25);
  const heatmap = Array.isArray(info.heatmap)
    ? info.heatmap.filter((h) => typeof h.start_time === 'number' && typeof h.value === 'number')
    : [];

  if (heatmap.length > 2) {
    // Compute baseline retention (median of heatmap values)
    const vals = heatmap.map((h) => h.value).sort((a, b) => a - b);
    const baseline = vals[Math.floor(vals.length * 0.45)] || 0.2;

    // Rank candidate peak indices by value descending
    const indexed = heatmap.map((h, i) => ({ ...h, i })).sort((a, b) => b.value - a.value);
    const picks = [];

    for (const peak of indexed) {
      if (picks.length >= maxClips) break;

      // Expand left & right along the contiguous high-retention hill
      const hillFloor = baseline + (peak.value - baseline) * 0.28;
      let leftIdx = peak.i;
      while (leftIdx > 0 && heatmap[leftIdx - 1].value >= hillFloor) {
        const span = (heatmap[peak.i].end_time || heatmap[peak.i].start_time) - heatmap[leftIdx - 1].start_time;
        if (span > maxClipLen * 0.65) break;
        leftIdx--;
      }

      let rightIdx = peak.i;
      while (rightIdx < heatmap.length - 1 && heatmap[rightIdx + 1].value >= hillFloor) {
        const span =
          (heatmap[rightIdx + 1].end_time || heatmap[rightIdx + 1].start_time) -
          heatmap[leftIdx].start_time;
        if (span > maxClipLen) break;
        rightIdx++;
      }

      // Add natural lead-in (context buildup) and lead-out (punchline finish)
      let start = Math.max(0, Math.floor(heatmap[leftIdx].start_time - 6));
      let end = Math.min(
        Math.floor(duration),
        Math.ceil((heatmap[rightIdx].end_time || heatmap[rightIdx].start_time + 5) + 8)
      );

      // Ensure within [minClipLen .. maxClipLen] while respecting each hill's organic width
      if (end - start < minClipLen) {
        const pad = minClipLen - (end - start);
        start = Math.max(0, Math.floor(start - pad * 0.35));
        end = Math.min(Math.floor(duration), start + minClipLen);
      } else if (end - start > maxClipLen) {
        end = start + maxClipLen;
      }

      // Merge or skip if overlapping an already selected peak
      const existingOverlap = picks.find((p) => !(end <= p.start + 6 || start >= p.end - 6));
      if (existingOverlap) {
        // If two peaks are close together, expand the existing clip up to maxClipLen to cover the full interesting section!
        const mergedStart = Math.min(existingOverlap.start, start);
        const mergedEnd = Math.max(existingOverlap.end, end);
        if (mergedEnd - mergedStart <= maxClipLen) {
          existingOverlap.start = mergedStart;
          existingOverlap.end = mergedEnd;
        }
        continue;
      }

      const clipDur = end - start;
      const tags = ['#VIRAL PEAK', '#CONTROVERSIAL', '#KEY INSIGHT', '#STORY ARC', '#HOT TAKE'];
      const stars = Math.max(7, Math.min(10, Math.round(6.5 + peak.value * 3.5)));
      picks.push({
        label: `Highlight #${picks.length + 1} (${clipDur}s • ★${stars})`,
        start,
        end,
        duration: clipDur,
        score: Number(peak.value.toFixed(2)),
        stars,
        category: tags[picks.length % tags.length],
        source: 'heatmap',
      });
    }

    if (picks.length > 0) {
      return picks
        .sort((a, b) => a.start - b.start)
        .map((p, idx) => ({
          ...p,
          duration: p.end - p.start,
          label: `Highlight #${idx + 1} (${p.end - p.start}s • ★${p.stars || 9})`,
        }));
    }
  }

  // Fallback 1: Natural chapter durations (25s - 115s)
  const chapters = Array.isArray(info.chapters) ? info.chapters : [];
  if (chapters.length > 0) {
    const chClips = [];
    for (let idx = 0; idx < chapters.length && chClips.length < maxClips; idx++) {
      const ch = chapters[idx];
      const start = Math.floor(ch.start_time || 0);
      const rawEnd = Math.floor(ch.end_time || start + 55);
      const naturalEnd = Math.min(Math.floor(duration), Math.max(start + minClipLen, Math.min(rawEnd, start + maxClipLen)));
      if (naturalEnd - start >= 15) {
        chClips.push({
          label: `${ch.title || `Chapter #${idx + 1}`} (${naturalEnd - start}s)`,
          start,
          end: naturalEnd,
          duration: naturalEnd - start,
          score: null,
          stars: 8,
          category: '#CHAPTER',
          source: 'chapter',
        });
      }
    }
    if (chClips.length > 0) return chClips;
  }

  // Fallback 2: Varied organic segments when video has no heatmap or chapters
  const patternLengths = [38, 56, 48, 68, 42, 62, 52, 74];
  const tags = ['#INSIGHT', '#STORY ARC', '#HIGHLIGHT', '#TOPIC'];
  const count = Math.min(maxClips, Math.max(1, Math.floor(duration / 45)));
  const step = Math.floor(duration / count);
  const fallback = [];
  for (let i = 0; i < count; i++) {
    const segLen = isDynamic ? patternLengths[i % patternLengths.length] : (preferredDuration || 45);
    const start = i * step;
    const end = Math.min(Math.floor(duration), start + segLen);
    if (end - start >= 12) {
      fallback.push({
        label: `Segmen #${i + 1} (${end - start}s)`,
        start,
        end,
        duration: end - start,
        score: null,
        stars: 8,
        category: tags[i % tags.length],
        source: 'auto-split',
      });
    }
  }
  return fallback;
}

async function inspectVideo(url, cacheDir = null) {
  if (!isValidUrl(url)) {
    throw new Error('URL tidak valid. Masukkan link YouTube yang benar.');
  }

  const videoKey = extractVideoKey(url);
  const metaCachePath = cacheDir ? path.join(cacheDir, `${videoKey}.meta.v2.json`) : null;

  if (metaCachePath && fs.existsSync(metaCachePath)) {
    try {
      const cachedMeta = JSON.parse(fs.readFileSync(metaCachePath, 'utf8'));
      cachedMeta.cached = Boolean(findCachedVideo(cacheDir, cachedMeta.id || videoKey));
      return cachedMeta;
    } catch {
      // Ignore corrupt cache and re-fetch
    }
  }

  const args = [
    '--dump-single-json',
    '--no-playlist',
    '--no-warnings',
    url,
  ];

  const { stdout } = await runCommand('yt-dlp', args);
  const info = JSON.parse(stdout);

  const manualSubs = Object.keys(info.subtitles || {});
  const autoSubs = Object.keys(info.automatic_captions || {});

  // Pick preferred thumbnail
  const thumbnail =
    info.thumbnail ||
    (Array.isArray(info.thumbnails) && info.thumbnails.length
      ? info.thumbnails[info.thumbnails.length - 1].url
      : null);

  const resolvedId = extractVideoKey(url, info.id);
  const rawHeatmap = Array.isArray(info.heatmap)
    ? info.heatmap
        .filter((h) => typeof h.start_time === 'number' && typeof h.value === 'number')
        .slice(0, 120)
        .map((h) => ({
          start: Math.floor(h.start_time),
          end: Math.ceil(h.end_time || h.start_time + 5),
          value: Number(h.value.toFixed(3)),
        }))
    : [];

  const result = {
    id: resolvedId,
    title: info.title || 'Untitled Video',
    uploader: info.uploader || info.channel || '',
    duration: Math.floor(info.duration || 0),
    thumbnail,
    width: info.width || 1920,
    height: info.height || 1080,
    cached: Boolean(findCachedVideo(cacheDir, resolvedId)),
    subtitles: {
      manual: manualSubs.slice(0, 20),
      auto: autoSubs.slice(0, 20),
      hasIndonesian: manualSubs.includes('id') || autoSubs.includes('id'),
      hasEnglish: manualSubs.includes('en') || autoSubs.includes('en'),
    },
    heatmap: rawHeatmap,
    suggestedClips: extractSuggestedClips(info, 0, 10),
  };

  if (cacheDir) {
    try {
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(path.join(cacheDir, `${resolvedId}.meta.v2.json`), JSON.stringify(result), 'utf8');
    } catch {
      // Ignore cache write errors
    }
  }

  return result;
}

/**
 * Download video — supports Partial Section Download (`sectionStart`..`sectionEnd`)
 * so only the exact clipped seconds are downloaded instead of the entire long video!
 * Returns `{ videoPath, clipOffsetSec }` where `clipOffsetSec` is the relative start time inside `videoPath`.
 */
async function downloadVideo(
  url,
  videoId,
  cacheDir,
  { maxHeight = 720, sectionStart = null, sectionEnd = null, partialDownload = false, onProgress } = {}
) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const safeId = extractVideoKey(url, videoId);

  // 1. If the full video is already in local cache, always reuse it directly!
  const existingFull = findCachedVideo(cacheDir, safeId);
  if (existingFull && !existingFull.includes('_sec_')) {
    if (onProgress) onProgress(100, 'Video penuh sudah ada di cache lokal — melewati download!');
    return {
      videoPath: existingFull,
      clipOffsetSec: Math.max(0, Number(sectionStart) || 0),
    };
  }

  const formatSelector = `bestvideo[height<=${maxHeight}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${maxHeight}][ext=mp4]/best[height<=${maxHeight}]/best`;

  // 2. Partial Section Download mode (only downloads the requested clip time range!)
  const hasSection =
    partialDownload &&
    sectionStart !== null &&
    sectionEnd !== null &&
    Number(sectionEnd) > Number(sectionStart);

  if (hasSection) {
    const dlStart = Math.max(0, Math.floor(Number(sectionStart)));
    const dlEnd = Math.max(dlStart + 4, Math.ceil(Number(sectionEnd)) + 1);

    const existingSec = findCoveringSection(cacheDir, safeId, dlStart, Math.ceil(Number(sectionEnd)));
    if (existingSec) {
      if (onProgress) {
        onProgress(100, `Potongan klip (${existingSec.secStart}s–${existingSec.secEnd}s) sudah ada di cache!`);
      }
      return {
        videoPath: existingSec.path,
        clipOffsetSec: Math.max(0, Number((Number(sectionStart) - existingSec.secStart).toFixed(2))),
      };
    }

    const secFile = path.join(cacheDir, `${safeId}_sec_${dlStart}-${dlEnd}_${maxHeight}p.mp4`);

    if (onProgress) {
      onProgress(10, `Mengunduh bagian klip saja (${dlStart}s–${dlEnd}s, durasi ${dlEnd - dlStart}s)...`);
    }

    const sectionArgs = [
      '--no-playlist',
      '--newline',
      '-f',
      formatSelector,
      '--download-sections',
      `*${dlStart}-${dlEnd}`,
      '--force-keyframes-at-cuts',
      '--ppa',
      'ffmpeg:-c:v libx264 -preset ultrafast -crf 20 -c:a aac',
      '--merge-output-format',
      'mp4',
      '-o',
      secFile,
      url,
    ];

    try {
      await runCommand('yt-dlp', sectionArgs, {
        onStdout: (text) => {
          const match = text.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
          if (match && onProgress) {
            onProgress(
              Math.min(100, parseFloat(match[1])),
              `Mengunduh potongan ${dlStart}s–${dlEnd}s (${match[1]}%)`
            );
          }
        },
      });

      if (fs.existsSync(secFile) && fs.statSync(secFile).size > 1024 * 20) {
        return {
          videoPath: secFile,
          clipOffsetSec: Math.max(0, Number((Number(sectionStart) - dlStart).toFixed(2))),
        };
      }
    } catch {
      try {
        if (fs.existsSync(secFile)) fs.unlinkSync(secFile);
      } catch {
        // Ignore
      }
    }
  }

  // 3. Full video download (fallback or when partialDownload is disabled)
  const targetFile = path.join(cacheDir, `${safeId}_${maxHeight}p.mp4`);

  const args = [
    '--no-playlist',
    '--newline',
    '-f',
    formatSelector,
    '--merge-output-format',
    'mp4',
    '-o',
    targetFile,
    url,
  ];

  await runCommand('yt-dlp', args, {
    onStdout: (text) => {
      const match = text.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
      if (match && onProgress) {
        onProgress(Math.min(100, parseFloat(match[1])), `Mengunduh video ${match[1]}%`);
      }
    },
  });

  if (!fs.existsSync(targetFile)) {
    throw new Error('File video tidak ditemukan setelah proses download.');
  }

  return {
    videoPath: targetFile,
    clipOffsetSec: Math.max(0, Number(sectionStart) || 0),
  };
}

/**
 * Download subtitle file (supports 'auto' language detection + 16+ languages, prefers json3, falls back to vtt).
 */
async function downloadSubtitles(url, videoId, cacheDir, lang = 'auto') {
  fs.mkdirSync(cacheDir, { recursive: true });
  const safeId = extractVideoKey(url, videoId);
  const rawLang = String(lang || 'auto').replace(/[^a-zA-Z0-9_-]/g, '');

  // If a specific language was requested, check exact cache first
  if (rawLang && rawLang !== 'auto') {
    const existingJson3 = path.join(cacheDir, `${safeId}.${rawLang}.json3`);
    if (fs.existsSync(existingJson3)) return { path: existingJson3, format: 'json3' };
    const existingVtt = path.join(cacheDir, `${safeId}.${rawLang}.vtt`);
    if (fs.existsSync(existingVtt)) return { path: existingVtt, format: 'vtt' };
  } else {
    // For 'auto', reuse any already downloaded subtitle for this videoId
    const cachedFiles = fs.readdirSync(cacheDir);
    const cachedJson3 = cachedFiles.find((f) => f.startsWith(`${safeId}.`) && f.endsWith('.json3'));
    if (cachedJson3) return { path: path.join(cacheDir, cachedJson3), format: 'json3' };
    const cachedVtt = cachedFiles.find((f) => f.startsWith(`${safeId}.`) && f.endsWith('.vtt'));
    if (cachedVtt) return { path: path.join(cacheDir, cachedVtt), format: 'vtt' };
  }

  const outTemplate = path.join(cacheDir, `${safeId}.%(ext)s`);

  // For 'auto', determine the cleanest primary language list (avoids requesting 22 auto-subs at once which triggers YouTube HTTP 429!)
  let langSelector = rawLang;
  if (!rawLang || rawLang === 'auto') {
    langSelector = 'id,en';
    const metaCachePath = path.join(cacheDir, `${safeId}.meta.v2.json`);
    if (fs.existsSync(metaCachePath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaCachePath, 'utf8'));
        const s = meta.subtitles || {};
        const manual = Array.isArray(s.manual) ? s.manual : [];
        const auto = Array.isArray(s.auto) ? s.auto : [];
        const pick = [];
        if (s.hasIndonesian || manual.includes('id') || auto.includes('id')) pick.push('id');
        if (s.hasEnglish || manual.includes('en') || auto.includes('en')) pick.push('en');
        for (const code of [...manual, ...auto]) {
          if (pick.length >= 2) break;
          if (code && !pick.includes(code) && !code.includes('live_chat')) pick.push(code);
        }
        if (pick.length > 0) langSelector = pick.slice(0, 2).join(',');
      } catch {
        // Fallback to id,en
      }
    }
  }

  try {
    await runCommand('yt-dlp', [
      '--skip-download',
      '--no-playlist',
      '--write-sub',
      '--write-auto-sub',
      '--sub-lang',
      langSelector,
      '--sub-format',
      'json3/vtt/best',
      '-o',
      outTemplate,
      url,
    ]);
  } catch {
    // Do NOT return null immediately: yt-dlp can exit non-zero if one secondary language track 429s
    // even after writing the primary .id.json3 / .vtt file to disk!
  }

  const files = fs.readdirSync(cacheDir);
  if (rawLang && rawLang !== 'auto') {
    const exactJ = files.find((f) => f === `${safeId}.${rawLang}.json3`);
    if (exactJ) return { path: path.join(cacheDir, exactJ), format: 'json3' };
    const exactV = files.find((f) => f === `${safeId}.${rawLang}.vtt`);
    if (exactV) return { path: path.join(cacheDir, exactV), format: 'vtt' };
  }

  // Prefer Indonesian (.id.) then English (.en.) then any available subtitle for this video
  for (const pref of ['id', 'en']) {
    const pj = files.find((f) => f === `${safeId}.${pref}.json3`);
    if (pj) return { path: path.join(cacheDir, pj), format: 'json3' };
    const pv = files.find((f) => f === `${safeId}.${pref}.vtt`);
    if (pv) return { path: path.join(cacheDir, pv), format: 'vtt' };
  }

  const json3File = files.find((f) => f.startsWith(`${safeId}.`) && f.endsWith('.json3'));
  if (json3File) {
    return { path: path.join(cacheDir, json3File), format: 'json3' };
  }
  const vttFile = files.find((f) => f.startsWith(`${safeId}.`) && f.endsWith('.vtt'));
  if (vttFile) {
    return { path: path.join(cacheDir, vttFile), format: 'vtt' };
  }
  return null;
}

module.exports = {
  isValidUrl,
  extractVideoKey,
  extractSuggestedClips,
  inspectVideo,
  downloadVideo,
  downloadSubtitles,
};
