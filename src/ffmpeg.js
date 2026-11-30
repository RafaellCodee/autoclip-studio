const { spawn } = require('child_process');

function probeVideo(inputPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height:format=duration',
        '-of',
        'json',
        inputPath,
      ],
      { shell: false, windowsHide: true }
    );

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('error', (err) => reject(new Error(`Gagal menjalankan ffprobe: ${err.message}`)));
    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`ffprobe gagal (${code}): ${stderr.trim()}`));
      }
      try {
        const data = JSON.parse(stdout);
        const stream = (data.streams && data.streams[0]) || {};
        resolve({
          width: Number(stream.width) || 1280,
          height: Number(stream.height) || 720,
          duration: Number(data.format && data.format.duration) || 0,
        });
      } catch (err) {
        reject(new Error(`Output ffprobe tidak valid: ${err.message}`));
      }
    });
  });
}

function escapeAssFilterPath(filePath) {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

function parseClockToSec(clock) {
  const m = String(clock || '').match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

const VIDEO_LOOK_FILTERS = {
  none: null,
  crisp: 'unsharp=5:5:0.75:5:5:0.0,eq=contrast=1.06:saturation=1.10:brightness=0.01',
  warm: 'unsharp=5:5:0.65:5:5:0.0,eq=contrast=1.07:saturation=1.14:brightness=0.02,colorbalance=rs=0.04:gs=0.01:bs=-0.04',
  vivid: 'unsharp=5:5:0.85:5:5:0.0,eq=contrast=1.12:saturation=1.22:brightness=0.01',
  cinema: 'unsharp=5:5:0.70:5:5:0.0,eq=contrast=1.10:saturation=0.94:brightness=-0.01,colorbalance=rs=-0.03:gs=0.01:bs=0.05',
  bw: 'unsharp=5:5:0.80:5:5:0.0,hue=s=0,eq=contrast=1.16:brightness=0.01',
};

function renderVerticalClip({
  inputPath,
  outputPath,
  startSec,
  durationSec,
  srcWidth,
  srcHeight,
  cropMode = 'center', // 'face-track' | 'auto-split' | 'split-screen' | 'group-stage' | 'gaming-split' | 'white-bar' | 'blur-bg' | 'center' | 'manual'
  aspectRatio = '9:16', // '9:16' | '4:5' | '2:3' | '1:1' | '16:9'
  gamingConfig = null, // { camCorner: 'br'|'bl'|'tr'|'tl'|'custom'|'none', camX: 75, camY: 72, camSize: 28 }
  manualOffsetPct = 50,
  faceTrackExpr = null,
  splitIntervals = null,
  groupIntervals = null,
  overlayPngPath = null,
  hookPngPath = null,
  hookDuration = 3.5,
  floatingWmPath = null,
  floatingWmMotion = 'static', // 'static' | 'float' | 'bounce'
  antiCopyrightGuard = false,
  bgmPath = null,
  bgmVolume = 0.14,
  sfxLevel = 'off', // 'off' | 'low' | 'medium' | 'high'
  assSubtitlePath = null,
  fontsDir = null,
  videoLook = 'crisp',
  enableAudioNorm = true,
  enableProgressBar = true,
  progressBarColor = '#c8ff00',
  quality = 'fast',
  onProgress,
}) {
  return new Promise((resolve, reject) => {
    // Gameplay mode defaults to 2:3 unless user chose another aspect ratio explicitly
    const effectiveAspect =
      cropMode === 'gaming-split' && aspectRatio === '9:16' ? '2:3' : aspectRatio;
    const isSquare = effectiveAspect === '1:1';
    const isTwoThree = effectiveAspect === '2:3';
    const isFourFive = effectiveAspect === '4:5';
    const isWide = effectiveAspect === '16:9';
    const outW = isWide ? (quality === 'fast' ? 1280 : 1920) : quality === 'fast' ? 720 : 1080;
    const outH = isWide
      ? quality === 'fast'
        ? 720
        : 1080
      : isSquare
        ? outW
        : isFourFive
          ? Math.round((outW * 5) / 4)
          : isTwoThree
            ? Math.round((outW * 3) / 2)
            : quality === 'fast'
              ? 1280
              : 1920;

    const targetRatio = outW / outH;
    let cropW = Math.round(srcHeight * targetRatio);
    let cropH = srcHeight;
    if (cropW > srcWidth) {
      cropW = srcWidth;
      cropH = Math.round(srcWidth / targetRatio);
    }
    cropW = Math.max(2, cropW - (cropW % 2));
    cropH = Math.max(2, cropH - (cropH % 2));

    const maxCropX = Math.max(0, srcWidth - cropW);
    const cropY = Math.max(0, Math.round((srcHeight - cropH) / 2));

    let cropX = String(Math.round(maxCropX / 2));
    if (cropMode === 'manual') {
      const ratio = Math.max(0, Math.min(100, Number(manualOffsetPct) || 50)) / 100;
      cropX = String(Math.round(maxCropX * ratio));
    } else if (
      (cropMode === 'face-track' || cropMode === 'auto-split' || cropMode === 'group-stage') &&
      faceTrackExpr
    ) {
      cropX = faceTrackExpr;
    }

    const args = ['-y', '-ss', String(startSec), '-t', String(durationSec), '-i', inputPath];
    let nextInputIdx = 1;
    let overlayIdx = null;
    let hookIdx = null;
    let floatingWmIdx = null;
    let bgmIdx = null;
    const hookDurNum = Math.max(0, Number(hookDuration) || 0);

    if (overlayPngPath) {
      overlayIdx = nextInputIdx++;
      args.push('-i', overlayPngPath);
    }

    if (hookPngPath) {
      hookIdx = nextInputIdx++;
      if (hookDurNum > 0) {
        const totalHookWindow = Math.min(durationSec, hookDurNum + 0.55);
        args.push('-loop', '1', '-t', totalHookWindow.toFixed(2), '-i', hookPngPath);
      } else {
        args.push('-i', hookPngPath);
      }
    }

    if (floatingWmPath && (floatingWmMotion === 'float' || floatingWmMotion === 'bounce')) {
      floatingWmIdx = nextInputIdx++;
      args.push('-i', floatingWmPath);
    }

    if (bgmPath) {
      bgmIdx = nextInputIdx++;
      args.push('-stream_loop', '-1', '-t', String(durationSec), '-i', bgmPath);
    }

    const filters = [];
    let current = '[0:v]';
    const lookFilter = VIDEO_LOOK_FILTERS[videoLook] || null;
    const lookChain = lookFilter ? `,${lookFilter}` : '';

    // 1. Base 9:16 layout mode
    if (cropMode === 'split-screen') {
      // Always 100% Dual-Stack Split-Screen (Top = Left speaker, Bottom = Right speaker)
      const halfOutH = Math.floor(outH / 2);
      const halfSrcW = Math.max(2, Math.floor(srcWidth / 2) - (Math.floor(srcWidth / 2) % 2));
      filters.push(`${current}split=2[sl][sr]`);
      filters.push(
        `[sl]crop=${halfSrcW}:${srcHeight}:0:0,scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${halfOutH},setsar=1[vtop]`
      );
      filters.push(
        `[sr]crop=${halfSrcW}:${srcHeight}:${srcWidth - halfSrcW}:0,scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${halfOutH},setsar=1[vbot]`
      );
      filters.push(`[vtop][vbot]vstack=inputs=2${lookChain}[vbase]`);
      current = '[vbase]';
    } else if (cropMode === 'gaming-split') {
      // Wide 4:3 Gameplay + Optional Facecam Layout:
      // - Gameplay is rendered in wide 4:3 aspect ratio (outW x outW*3/4) so 75%+ of the 16:9 game screen
      //   is visible without heavy side cropping (or 16:9 full width / full bottom if selected).
      // - When Facecam is enabled (camCorner !== 'none'):
      //   Top (~37.5% height) = Streamer Facecam (natural 3:2 / 4:3 webcam shape)
      //   Middle (42.2% height = exact 4:3) = Wide 4:3 Gameplay
      //   Bottom (~20.3% height) = Darkened blurred backdrop for clean subtitle reading!
      // - When Facecam is 'none' (Pure 4:3 Gameplay):
      //   Wide 4:3 Gameplay centered over darkened blurred 9:16 backdrop.
      const gcfg = gamingConfig || {};
      const corner = gcfg.camCorner || 'br';
      const gameAspect = gcfg.gameAspect || '4:3'; // '4:3' (default wide) | '16:9' | 'fill'
      const gamePanRatio = Math.max(0, Math.min(100, Number(gcfg.gamePanX ?? 50))) / 100;

      // Calculate gameplay window height based on chosen aspect
      let gameH;
      if (gameAspect === '16:9') {
        gameH = Math.round((outW * 9) / 16);
      } else if (gameAspect === 'fill') {
        const tmpTop = corner === 'none' ? 0 : Math.floor(outH * 0.36);
        gameH = outH - tmpTop;
      } else {
        // Default 4:3 Wide Gameplay (720x540 or 1080x810)
        gameH = Math.round((outW * 3) / 4);
      }
      gameH = Math.max(2, Math.min(outH, gameH - (gameH % 2)));

      // Calculate source crop for gameplay so user can pan horizontally if needed
      let srcGameW = Math.min(srcWidth, Math.round(srcHeight * (outW / gameH)));
      let srcGameH = srcHeight;
      if (srcGameW >= srcWidth) {
        srcGameW = srcWidth;
        srcGameH = Math.min(srcHeight, Math.round(srcWidth * (gameH / outW)));
      }
      srcGameW = Math.max(2, srcGameW - (srcGameW % 2));
      srcGameH = Math.max(2, srcGameH - (srcGameH % 2));
      const srcGameX = Math.round((srcWidth - srcGameW) * gamePanRatio);
      const srcGameY = Math.round((srcHeight - srcGameH) / 2);

      if (corner === 'none' || isSquare) {
        // Pure Wide 4:3 Gameplay centered over blurred 9:16 background
        filters.push(`${current}split=2[gbg][ggame]`);
        filters.push(
          `[gbg]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=22:4,eq=brightness=-0.16,setsar=1[vbg]`
        );
        filters.push(
          `[ggame]crop=${srcGameW}:${srcGameH}:${srcGameX}:${srcGameY},scale=${outW}:${gameH}:flags=lanczos${lookChain},setsar=1[vfg]`
        );
        filters.push(`[vbg][vfg]overlay=0:(H-h)/2[vbase]`);
        current = '[vbase]';
      } else {
        const topH = Math.max(2, Math.floor(outH * 0.375) - (Math.floor(outH * 0.375) % 2));
        const sizePct = Math.max(15, Math.min(50, Number(gcfg.camSize) || 28)) / 100;
        let camW = Math.round(srcWidth * sizePct);
        let camH = Math.round(camW * (topH / outW));
        if (typeof gcfg.detectedCamW === 'number' && typeof gcfg.detectedCamH === 'number') {
          camW = gcfg.detectedCamW;
          camH = gcfg.detectedCamH;
        }
        if (camH > srcHeight) {
          camH = srcHeight;
          camW = Math.round(camH * (outW / topH));
        }
        camW = Math.max(2, camW - (camW % 2));
        camH = Math.max(2, camH - (camH % 2));

        const bottomHeadPad = Math.round(srcHeight * 0.06);
        let camX = Math.max(0, srcWidth - camW);
        let camY = Math.max(0, srcHeight - camH - bottomHeadPad);
        if (typeof gcfg.detectedCamX === 'number' && typeof gcfg.detectedCamY === 'number') {
          // Exact pixel coordinates from Auto-Detect Facecam Centroid!
          camX = Math.max(0, Math.min(srcWidth - camW, Math.round(gcfg.detectedCamX)));
          camY = Math.max(0, Math.min(srcHeight - camH, Math.round(gcfg.detectedCamY)));
        } else if (corner === 'bl') {
          camX = 0;
          camY = Math.max(0, srcHeight - camH - bottomHeadPad);
        } else if (corner === 'tr') {
          camX = Math.max(0, srcWidth - camW);
          camY = 0;
        } else if (corner === 'tl') {
          camX = 0;
          camY = 0;
        } else if (corner === 'custom') {
          const rx = Math.max(0, Math.min(100, Number(gcfg.camX) || 75)) / 100;
          const ry = Math.max(0, Math.min(100, Number(gcfg.camY) || 72)) / 100;
          camX = Math.round((srcWidth - camW) * rx);
          camY = Math.round((srcHeight - camH) * ry);
        }

        filters.push(`${current}split=3[gbg][gcam][ggame]`);
        filters.push(
          `[gbg]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=22:4,eq=brightness=-0.18,setsar=1[vbg]`
        );
        filters.push(
          `[gcam]crop=${camW}:${camH}:${camX}:${camY},scale=${outW}:${topH}:flags=lanczos${lookChain},setsar=1[vcam]`
        );
        filters.push(
          `[ggame]crop=${srcGameW}:${srcGameH}:${srcGameX}:${srcGameY},scale=${outW}:${gameH}:flags=lanczos${lookChain},setsar=1[vgame]`
        );
        filters.push(`[vbg][vcam]overlay=0:0[vstage1]`);
        filters.push(`[vstage1][vgame]overlay=0:${topH}[vbase]`);
        current = '[vbase]';
      }
    } else if (cropMode === 'group-stage') {
      // 3+ People Group Podcast Layout:
      // Top Half = Full Wide 16:9 Group Shot (everyone visible, zero middle slicing) over dark blurred pad
      // Bottom Half = Dynamic Close-Up Zoom on Active Speaker (`cropX`)
      const halfOutH = Math.floor(outH / 2);
      const zoomCropH = Math.max(2, Math.floor(cropH * 0.56) - (Math.floor(cropH * 0.56) % 2));
      const zoomCropY = Math.max(0, Math.round(srcHeight * 0.08));

      filters.push(`${current}split=3[gbg][gfg][gspk]`);
      filters.push(
        `[gbg]scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase,crop=${outW}:${halfOutH},boxblur=18:3,eq=brightness=-0.16,setsar=1[gtbg]`
      );
      filters.push(`[gfg]scale=${outW}:-2:flags=lanczos${lookChain},setsar=1[gtfg]`);
      filters.push(`[gtbg][gtfg]overlay=0:(H-h)/2[vtop]`);
      filters.push(
        `[gspk]crop=${cropW}:${zoomCropH}:x='${cropX}':y=${zoomCropY},scale=${outW}:${halfOutH}:flags=lanczos${lookChain},setsar=1[vbot]`
      );
      filters.push(`[vtop][vbot]vstack=inputs=2[vbase]`);
      current = '[vbase]';
    } else if (cropMode === 'auto-split') {
      const hasSplit2 = Array.isArray(splitIntervals) && splitIntervals.length > 0;
      const hasGroup3 = Array.isArray(groupIntervals) && groupIntervals.length > 0;

      if (!hasSplit2 && !hasGroup3) {
        filters.push(
          `${current}crop=${cropW}:${cropH}:x='${cropX}':y=${cropY},scale=${outW}:${outH}:flags=lanczos,setsar=1${lookChain}[vbase]`
        );
      } else {
        // Dynamic 3-Tier Auto Layout:
        // - 1 Person -> Full 9:16 Active Speaker
        // - 2 People -> Dual Stack Left/Right Split
        // - 3+ People -> Top Full Group Wide + Bottom Active Speaker Zoom
        const halfOutH = Math.floor(outH / 2);
        const halfSrcW = Math.max(2, Math.floor(srcWidth / 2) - (Math.floor(srcWidth / 2) % 2));
        const zoomCropH = Math.max(2, Math.floor(cropH * 0.56) - (Math.floor(cropH * 0.56) % 2));
        const zoomCropY = Math.max(0, Math.round(srcHeight * 0.08));

        const splitCount = 1 + (hasSplit2 ? 2 : 0) + (hasGroup3 ? 3 : 0);
        const labels = ['[ssingle]'];
        if (hasSplit2) labels.push('[sl]', '[sr]');
        if (hasGroup3) labels.push('[gbg]', '[gfg]', '[gspk]');

        filters.push(`${current}split=${splitCount}${labels.join('')}`);
        filters.push(
          `[ssingle]crop=${cropW}:${cropH}:x='${cropX}':y=${cropY},scale=${outW}:${outH}:flags=lanczos,setsar=1${lookChain}[vsingle]`
        );

        let stageLabel = '[vsingle]';

        if (hasSplit2) {
          const enableSplit2 = splitIntervals
            .map((iv) => `between(t,${Number(iv.start).toFixed(2)},${Number(iv.end).toFixed(2)})`)
            .join('+');
          filters.push(
            `[sl]crop=${halfSrcW}:${srcHeight}:0:0,scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${halfOutH},setsar=1[vtop2]`
          );
          filters.push(
            `[sr]crop=${halfSrcW}:${srcHeight}:${srcWidth - halfSrcW}:0,scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${halfOutH},setsar=1[vbot2]`
          );
          filters.push(`[vtop2][vbot2]vstack=inputs=2${lookChain}[vsplit2]`);
          const nextLbl = hasGroup3 ? '[vstage2]' : '[vbase]';
          filters.push(`${stageLabel}[vsplit2]overlay=0:0:enable='${enableSplit2}'${nextLbl}`);
          stageLabel = nextLbl;
        }

        if (hasGroup3) {
          const enableGroup3 = groupIntervals
            .map((iv) => `between(t,${Number(iv.start).toFixed(2)},${Number(iv.end).toFixed(2)})`)
            .join('+');
          filters.push(
            `[gbg]scale=${outW}:${halfOutH}:force_original_aspect_ratio=increase,crop=${outW}:${halfOutH},boxblur=18:3,eq=brightness=-0.16,setsar=1[gtbg]`
          );
          filters.push(`[gfg]scale=${outW}:-2:flags=lanczos${lookChain},setsar=1[gtfg]`);
          filters.push(`[gtbg][gtfg]overlay=0:(H-h)/2[vtop3]`);
          filters.push(
            `[gspk]crop=${cropW}:${zoomCropH}:x='${cropX}':y=${zoomCropY},scale=${outW}:${halfOutH}:flags=lanczos${lookChain},setsar=1[vbot3]`
          );
          filters.push(`[vtop3][vbot3]vstack=inputs=2[vgroup3]`);
          filters.push(`${stageLabel}[vgroup3]overlay=0:0:enable='${enableGroup3}'[vbase]`);
        }
      }
      current = '[vbase]';
    } else if (cropMode === 'white-bar') {
      // Viral "White Header Bar" template: pure black 9:16 canvas + centered wide video below white title bar
      const vidH = Math.round(outW * 0.63);
      const evenVidH = Math.max(2, vidH - (vidH % 2));
      const vidY = Math.round(outH * 0.275);
      const barY = Math.round(outH * 0.18);
      const barH = Math.max(2, vidY - barY);
      const fallbackBarBox =
        overlayIdx === null ? `,drawbox=x=0:y=${barY}:w=${outW}:h=${barH}:color=0xF3F4F6@1:t=fill` : '';
      filters.push(`color=c=black:s=${outW}x${outH}:d=${durationSec}[vbg]`);
      filters.push(
        `${current}scale=${outW}:${evenVidH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${evenVidH}${lookChain},setsar=1[vfg]`
      );
      filters.push(`[vbg][vfg]overlay=0:${vidY}:shortest=1${fallbackBarBox}[vbase]`);
      current = '[vbase]';
    } else if (cropMode === 'blur-bg') {
      // Full 16:9 centered over blurred 9:16 background (ideal for gaming, tutorials, reactions)
      filters.push(`${current}split=2[bgsrc][fgsrc]`);
      filters.push(
        `[bgsrc]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=24:4,eq=brightness=-0.12,setsar=1[vbg]`
      );
      filters.push(`[fgsrc]scale=${outW}:-2:flags=lanczos${lookChain},setsar=1[vfg]`);
      filters.push(`[vbg][vfg]overlay=(W-w)/2:(H-h)/2[vbase]`);
      current = '[vbase]';
    } else {
      // Standard 9:16 dynamic face-track / center / manual crop
      filters.push(
        `${current}crop=${cropW}:${cropH}:x='${cropX}':y=${cropY},scale=${outW}:${outH}:flags=lanczos,setsar=1${lookChain}[vbase]`
      );
      current = '[vbase]';
    }

    // 1b. Optional Anti-Reused Content Guard (subtle 1.03x micro-zoom + gamma/sat fingerprint, zero audio/sub desync)
    if (antiCopyrightGuard) {
      const zW = Math.round((outW * 1.03) / 2) * 2;
      const zH = Math.round((outH * 1.03) / 2) * 2;
      filters.push(
        `${current}scale=${zW}:${zH}:flags=lanczos,crop=${outW}:${outH},eq=gamma=1.02:saturation=1.03[vacg]`
      );
      current = '[vacg]';
    }

    // 2. Persistent overlay PNG (vignette + static watermark)
    if (overlayIdx !== null) {
      filters.push(`[${overlayIdx}:v]scale=${outW}:${outH}[ov]`);
      filters.push(`${current}[ov]overlay=0:0:format=auto[vov]`);
      current = '[vov]';
    }

    // 2b. Floating / Bouncing Anti-Copyright Watermark PNG (dynamic position via FFmpeg expression)
    if (floatingWmIdx !== null) {
      const wmScaleRatio = (outW / 1080).toFixed(4);
      filters.push(`[${floatingWmIdx}:v]scale=max(2\\,trunc(iw*${wmScaleRatio}/2)*2):-2[fwm]`);
      if (floatingWmMotion === 'bounce') {
        filters.push(
          `${current}[fwm]overlay=x='W*0.05+max(0,W*0.90-w)*abs(mod(t*0.14,2)-1)':y='H*0.12+max(0,H*0.58-h)*abs(mod(t*0.09,2)-1)':format=auto[vfwm]`
        );
      } else {
        filters.push(
          `${current}[fwm]overlay=x='(W-w)*0.5+(W*0.20)*sin(t*0.75)':y='H*0.13+(H*0.035)*cos(t*1.15)':format=auto[vfwm]`
        );
      }
      current = '[vfwm]';
    }

    // 3. Hook Banner PNG (optional 3-4s auto fade-out or full clip)
    if (hookIdx !== null) {
      if (hookDurNum > 0) {
        const fadeOutStart = Math.max(0.5, Math.min(durationSec - 0.5, hookDurNum));
        filters.push(
          `[${hookIdx}:v]scale=${outW}:${outH},format=rgba,fade=t=in:st=0:d=0.25:alpha=1,fade=t=out:st=${fadeOutStart.toFixed(2)}:d=0.45:alpha=1[hov]`
        );
        filters.push(`${current}[hov]overlay=0:0:eof_action=pass[vhov]`);
      } else {
        filters.push(`[${hookIdx}:v]scale=${outW}:${outH}[hov]`);
        filters.push(`${current}[hov]overlay=0:0:format=auto[vhov]`);
      }
      current = '[vhov]';
    }

    // 4. Animated top progress bar
    if (enableProgressBar && durationSec > 0) {
      const safeHex = String(progressBarColor || '#ff3b5c').replace(/[^#a-fA-F0-9]/g, '') || '#ff3b5c';
      const barH = quality === 'fast' ? 8 : 12;
      filters.push(`color=c=${safeHex}:s=${outW}x${barH}:d=${durationSec}[pbar]`);
      filters.push(`${current}[pbar]overlay=x='-W+(W*t/${durationSec})':y=0:shortest=1[vpbar]`);
      current = '[vpbar]';
    }

    // 5. Burn-in ASS karaoke subtitles (with bundled fontsdir if available)
    if (assSubtitlePath) {
      const safePath = escapeAssFilterPath(assSubtitlePath);
      const fontsOpt = fontsDir ? `:fontsdir='${escapeAssFilterPath(fontsDir)}'` : '';
      filters.push(`${current}ass='${safePath}'${fontsOpt}[vsub]`);
      current = '[vsub]';
    }

    // 6. Studio Audio Pipeline (Voice Clarity EQ + Compressor + Loudnorm + BGM + Procedural Auto SFX)
    const voiceChain = enableAudioNorm
      ? 'highpass=f=75,acompressor=threshold=-18dB:ratio=2.5:attack=15:release=180,dynaudnorm=f=150:g=15:p=0.92'
      : 'anull';

    const sfxPresets = {
      low: { interval: 9.0, vol: 0.16 },
      medium: { interval: 5.0, vol: 0.21 },
      high: { interval: 3.0, vol: 0.25 },
    };
    const activeSfx = sfxPresets[sfxLevel] || null;

    let audioMap = '0:a?';
    const needsAudioMix = bgmIdx !== null || Boolean(activeSfx);
    if (needsAudioMix) {
      filters.push(`[0:a]${voiceChain}[avoice]`);
      const mixInputs = ['[avoice]'];

      if (bgmIdx !== null) {
        const vol = Math.max(0.02, Math.min(0.6, Number(bgmVolume) || 0.14)).toFixed(2);
        filters.push(`[${bgmIdx}:a]volume=${vol}[abgm]`);
        mixInputs.push('[abgm]');
      }

      if (activeSfx && durationSec > 0.5) {
        const iv = activeSfx.interval.toFixed(1);
        const sfxVol = activeSfx.vol.toFixed(2);
        const durStr = Number(durationSec).toFixed(2);
        // Synthesizes a clean rising viral pop/bloop accent at hook start (t=0) and every `iv` seconds
        filters.push(
          `aevalsrc='if(lt(mod(t\\,${iv})\\,0.16)\\,0.65*sin(2*PI*(580+300*mod(t\\,${iv})/0.16)*mod(t\\,${iv}))*exp(-24*mod(t\\,${iv}))\\,0)':d=${durStr}:s=44100:c=stereo,volume=${sfxVol}[asfx]`
        );
        mixInputs.push('[asfx]');
      }

      filters.push(
        `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=2:normalize=0[aout]`
      );
      audioMap = '[aout]';
    }

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      current,
      '-map',
      audioMap,
      '-c:v',
      'libx264',
      '-preset',
      quality === 'fast' ? 'veryfast' : 'medium',
      '-crf',
      quality === 'fast' ? '24' : '21',
      '-pix_fmt',
      'yuv420p'
    );

    if (enableAudioNorm && !needsAudioMix) {
      args.push('-af', voiceChain);
    }

    args.push(
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outputPath
    );

    const proc = spawn('ffmpeg', args, { shell: false, windowsHide: true });
    let errBuf = '';

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      errBuf = (errBuf + text).slice(-2400);
      const match = text.match(/time=(\d+:\d+:\d+(?:\.\d+)?)/);
      if (match && onProgress && durationSec > 0) {
        const cur = parseClockToSec(match[1]);
        onProgress(Math.min(99, Math.round((cur / durationSec) * 100)));
      }
    });

    proc.on('error', (err) => reject(new Error(`Gagal menjalankan ffmpeg: ${err.message}`)));
    proc.on('close', (code) => {
      if (code === 0) {
        if (onProgress) onProgress(100);
        resolve(outputPath);
      } else {
        const tail = errBuf.trim().split(/\r?\n/).slice(-8).join('\n');
        reject(new Error(`FFmpeg render gagal (${code}): ${tail}`));
      }
    });
  });
}

module.exports = { probeVideo, renderVerticalClip };
