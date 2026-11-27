const { spawn } = require('child_process');

// Pro-grade 10 FPS Active Speaker & Scene-Cut Tracker for Node.js & Termux (zero C++ deps).
// - 10 FPS at 96x54 (~15KB/frame -> ~9MB for 60s clip): 0.1s precision on every camera cut!
// - Detects podcast camera cuts cleanly and snaps on the exact cut (zero half-second lag).
// - Shot-level background subtraction + neon/wood rejection so studio walls & logos never hijack focus.
// - Short cutaways (< 2.5s) lock to 1 rock-steady shot position (zero glitchy micro-pans).

const FRAME_W = 96;
const FRAME_H = 54;
const TRACK_FPS = 10;
const SCENE_CUT_DIFF = 20; // Catches studio camera cuts even under similar lighting
const MIN_SHOT_FRAMES = 4; // 0.4s minimum between cuts so fast hand waves don't fake a cut

function isYellowNeon(r, g, b) {
  // Reject bright yellow/gold neon signage (e.g. studio logos)
  return r > 180 && g > 150 && b < 100 && (r - b) > 90 && (g - b) > 65;
}

function isHumanSkin(r, g, b) {
  if (isYellowNeon(r, g, b)) return false;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  // Tighter human skin range (reduces false hits on beige/brown wood)
  return (
    r > 85 &&
    g > 40 &&
    b > 24 &&
    r > g &&
    g > b &&
    maxC - minC > 14 &&
    r - g > 10 &&
    r - g < 95 &&
    r - b < 130
  );
}

function computeFrameDiff(a, b) {
  let sum = 0;
  let count = 0;
  // Sample every 2nd pixel for speed
  for (let i = 0; i < a.length; i += 6) {
    sum +=
      Math.abs(a[i] - b[i]) +
      Math.abs(a[i + 1] - b[i + 1]) +
      Math.abs(a[i + 2] - b[i + 2]);
    count += 3;
  }
  return count > 0 ? sum / count : 0;
}

function computeShotBackground(frames, startIdx, endIdx) {
  const len = FRAME_W * FRAME_H * 3;
  const acc = new Float32Array(len);
  const n = Math.max(1, endIdx - startIdx + 1);

  for (let f = startIdx; f <= endIdx; f++) {
    const buf = frames[f];
    for (let i = 0; i < len; i++) {
      acc[i] += buf[i];
    }
  }

  const bg = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bg[i] = Math.round(acc[i] / n);
  }
  return bg;
}

/**
 * Measure vertical color uniformity per column to penalize vertical wooden wall slats
 * (walls look uniform from top to bottom; a sitting person has hair -> face -> shirt transitions).
 */
function computeColumnVerticalVariety(buf) {
  const variety = new Float64Array(FRAME_W);
  const yStart = Math.floor(FRAME_H * 0.08);
  const yEnd = Math.floor(FRAME_H * 0.85);

  for (let x = 0; x < FRAME_W; x++) {
    let diffSum = 0;
    for (let y = yStart + 2; y < yEnd; y += 2) {
      const p1 = (y * FRAME_W + x) * 3;
      const p2 = ((y - 2) * FRAME_W + x) * 3;
      diffSum +=
        Math.abs(buf[p1] - buf[p2]) +
        Math.abs(buf[p1 + 1] - buf[p2 + 1]) +
        Math.abs(buf[p1 + 2] - buf[p2 + 2]);
    }
    variety[x] = diffSum / ((yEnd - yStart) * 1.5);
  }
  return variety;
}

/**
 * Primary detector: foreground motion/activity vs shot static background + skin + facial contrast.
 * Falls back gracefully to spatial face-blob detection on very short/static cutaway shots.
 */
function detectSpeakerCenterX(currBuf, prevBuf, bgBuf, prevNormX, isCut, isShortShot) {
  const motionCol = new Float64Array(FRAME_W);
  const staticFaceCol = new Float64Array(FRAME_W);
  const verticalVar = computeColumnVerticalVariety(currBuf);

  const topRow = Math.floor(FRAME_H * 0.08);
  const bottomRow = Math.floor(FRAME_H * 0.7);

  for (let y = topRow; y < bottomRow; y++) {
    const headBandBoost = y < FRAME_H * 0.48 ? 1.5 : 0.8;

    for (let x = 1; x < FRAME_W - 1; x++) {
      const p = (y * FRAME_W + x) * 3;
      const r = currBuf[p];
      const g = currBuf[p + 1];
      const b = currBuf[p + 2];

      if (isYellowNeon(r, g, b)) continue;

      const skin = isHumanSkin(r, g, b);
      const pLeft = p - 3;
      const hEdge =
        (Math.abs(r - currBuf[pLeft]) +
          Math.abs(g - currBuf[pLeft + 1]) +
          Math.abs(b - currBuf[pLeft + 2])) /
        3;

      // 1. Static face-blob fallback score (only in columns with real vertical variety, not flat walls)
      if (skin && verticalVar[x] > 10) {
        const edgeBoost = hEdge > 8 ? 1.5 : 0.7;
        staticFaceCol[x] += headBandBoost * edgeBoost;
      }

      // 2. Foreground activity score (talking, head movement, expressions)
      const bgDiff =
        (Math.abs(r - bgBuf[p]) +
          Math.abs(g - bgBuf[p + 1]) +
          Math.abs(b - bgBuf[p + 2])) /
        3;

      let stepDiff = 0;
      if (prevBuf && !isCut) {
        stepDiff =
          (Math.abs(r - prevBuf[p]) +
            Math.abs(g - prevBuf[p + 1]) +
            Math.abs(b - prevBuf[p + 2])) /
          3;
      }

      const activity = Math.max(bgDiff, stepDiff);
      if (activity >= 9) {
        let w = (activity / 35) * headBandBoost;
        if (skin) w *= 2.8;
        if (hEdge > 10) w *= 1.25;
        motionCol[x] += w;
      }
    }
  }

  let motionTotal = 0;
  let staticTotal = 0;
  for (let x = 0; x < FRAME_W; x++) {
    motionTotal += motionCol[x];
    staticTotal += staticFaceCol[x];
  }

  // Use motion-based foreground when strong; blend or fall back to static face blob on short cutaways
  const useMotion = !isShortShot && motionTotal >= 12;
  const colScore = new Float64Array(FRAME_W);

  if (useMotion) {
    for (let x = 0; x < FRAME_W; x++) {
      colScore[x] = motionCol[x] + staticFaceCol[x] * 0.12;
    }
  } else if (motionTotal >= 6 || staticTotal >= 10) {
    for (let x = 0; x < FRAME_W; x++) {
      colScore[x] = motionCol[x] * 1.4 + staticFaceCol[x] * 0.65;
    }
  } else {
    return null;
  }

  // Sliding window (~24% of frame width) to center on head+shoulders
  const radius = Math.floor(FRAME_W * 0.12);
  const prevCol = prevNormX * FRAME_W;
  let bestX = FRAME_W / 2;
  let bestScore = -1;

  for (let cx = radius; cx < FRAME_W - radius; cx++) {
    let sum = 0;
    for (let k = cx - radius; k <= cx + radius; k++) {
      sum += colScore[k];
    }

    // Center-of-frame gentle prior on cuts (studio close-ups usually frame speaker near center-ish)
    if (isCut) {
      const distCenter = Math.abs(cx - FRAME_W / 2) / FRAME_W;
      sum *= 1 + 0.12 * Math.max(0, 1 - distCenter * 2);
    } else {
      const distPrev = Math.abs(cx - prevCol) / FRAME_W;
      sum *= 1 + 0.22 * Math.max(0, 1 - distPrev * 2.2);
    }

    if (sum > bestScore) {
      bestScore = sum;
      bestX = cx;
    }
  }

  return bestX / FRAME_W;
}

function median(values) {
  if (!values.length) return 0.5;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function normToCropX(normX, srcWidth, cropW, maxOffsetX) {
  const subjectPx = normX * srcWidth;
  const targetX = subjectPx - cropW / 2;
  return Math.round(Math.max(0, Math.min(maxOffsetX, targetX)));
}

/**
 * Build rock-steady per-shot camera transitions:
 * - Every camera cut snaps cleanly on the cut frame to the shot's stabilized initial median X.
 * - Short shots (<= 2.5s) hold 100% static at their shot median X (zero cutaway glitches).
 * - Longer shots hold inside a wide deadzone and only pan smoothly (0.45s) if the active
 *   speaker genuinely shifts to another side (e.g. wide 2-person podcast shot).
 */
function buildShotTransitions(shots, rawSamples, srcWidth, cropW, maxOffsetX, maxActions = 24) {
  const centerX = Math.round(maxOffsetX / 2);
  const deadzonePx = Math.max(52, Math.round(maxOffsetX * 0.16));
  const confirmSamples = 7; // 0.7s sustained shift at 10 FPS before panning within same shot
  const panDurationSec = 0.45;

  const transitions = [];
  let lockedX = centerX;

  for (let sIdx = 0; sIdx < shots.length; sIdx++) {
    const shot = shots[sIdx];
    const shotLen = shot.end - shot.start + 1;
    const shotStartTime = Number((shot.start / TRACK_FPS).toFixed(2));

    // Stabilize initial position using median of the first ~1.2s of this shot (or full shot if short)
    const initEnd = Math.min(shot.end, shot.start + Math.max(4, Math.min(shotLen - 1, 12)));
    const initVals = [];
    for (let i = shot.start; i <= initEnd; i++) {
      initVals.push(rawSamples[i].normX);
    }
    const shotInitX = normToCropX(median(initVals), srcWidth, cropW, maxOffsetX);

    if (sIdx === 0) {
      lockedX = shotInitX;
      transitions.push({ tStart: 0, tEnd: 0, fromX: lockedX, toX: lockedX, type: 'init' });
    } else if (Math.abs(shotInitX - lockedX) >= Math.round(deadzonePx * 0.35)) {
      // Snap cleanly on the camera cut!
      transitions.push({
        tStart: shotStartTime,
        tEnd: shotStartTime,
        fromX: lockedX,
        toX: shotInitX,
        type: 'snap',
      });
      lockedX = shotInitX;
    }

    // Short cutaway shots (<= 2.5s): NEVER pan inside the shot (keeps reactions rock-steady!)
    if (shotLen <= TRACK_FPS * 2.5) {
      continue;
    }

    // Longer shot: 7-frame sliding median + deadzone lock
    let pendingCount = 0;
    let pendingSum = 0;

    for (let i = shot.start; i <= shot.end; i++) {
      const w0 = Math.max(shot.start, i - 3);
      const w1 = Math.min(shot.end, i + 3);
      const vals = [];
      for (let k = w0; k <= w1; k++) vals.push(rawSamples[k].normX);
      const curX = normToCropX(median(vals), srcWidth, cropW, maxOffsetX);

      if (Math.abs(curX - lockedX) >= deadzonePx) {
        pendingCount++;
        pendingSum += curX;

        if (pendingCount >= confirmSamples) {
          const targetX = Math.round(pendingSum / pendingCount);
          const last = transitions[transitions.length - 1];
          const curTime = i / TRACK_FPS;
          const tStart = Math.max(last.tEnd + 0.1, Number((curTime - 0.3).toFixed(2)));
          const tEnd = Number((tStart + panDurationSec).toFixed(2));

          transitions.push({
            tStart,
            tEnd,
            fromX: lockedX,
            toX: targetX,
            type: 'pan',
          });

          lockedX = targetX;
          pendingCount = 0;
          pendingSum = 0;
        }
      } else {
        pendingCount = 0;
        pendingSum = 0;
      }
    }
  }

  return transitions.slice(0, maxActions);
}

function buildCropExpression(transitions, fallbackX) {
  if (!transitions || transitions.length === 0) return String(fallbackX);
  if (transitions.length === 1) return String(transitions[0].toX);

  let expr = String(transitions[transitions.length - 1].toX);

  for (let i = transitions.length - 1; i >= 1; i--) {
    const tr = transitions[i];
    const t0 = tr.tStart.toFixed(2);
    const t1 = tr.tEnd.toFixed(2);

    if (tr.type === 'snap' || tr.tEnd <= tr.tStart + 0.01) {
      expr = `if(lt(t,${t0}),${tr.fromX},${expr})`;
    } else {
      const dt = Number((tr.tEnd - tr.tStart).toFixed(2));
      const slope = ((tr.toX - tr.fromX) / dt).toFixed(2);
      const panExpr = `(${tr.fromX}+(${slope})*(t-${t0}))`;
      expr = `if(lt(t,${t0}),${tr.fromX},if(lt(t,${t1}),${panExpr},${expr}))`;
    }
  }

  return expr;
}

/**
 * Classify a shot's horizontal human skin+face distribution into:
 * - 'group3': 3+ people / wide group table shot (faces present across Left, Center, AND Right)
 * - 'split2': 2 separate people (Left & Right peaks with an empty valley in the middle)
 * - 'single': 1 primary speaker (close-up -> full 9:16)
 */
function classifyShotLayout(frames, shotStart, shotEnd) {
  const shotLen = Math.max(1, shotEnd - shotStart + 1);
  const step = Math.max(1, Math.floor(shotLen / 12));
  const rawProfile = new Float64Array(FRAME_W);
  let sampled = 0;

  const topRow = Math.floor(FRAME_H * 0.08);
  const bottomRow = Math.floor(FRAME_H * 0.68);

  for (let f = shotStart; f <= shotEnd; f += step) {
    const buf = frames[f];
    const vVar = computeColumnVerticalVariety(buf);
    sampled++;

    for (let y = topRow; y < bottomRow; y++) {
      const headBoost = y < FRAME_H * 0.48 ? 1.4 : 0.85;
      for (let x = 1; x < FRAME_W - 1; x++) {
        const p = (y * FRAME_W + x) * 3;
        const r = buf[p];
        const g = buf[p + 1];
        const b = buf[p + 2];

        if (isYellowNeon(r, g, b)) continue;
        if (!isHumanSkin(r, g, b)) continue;
        if (vVar[x] <= 10) continue;

        const pLeft = p - 3;
        const hEdge =
          (Math.abs(r - buf[pLeft]) +
            Math.abs(g - buf[pLeft + 1]) +
            Math.abs(b - buf[pLeft + 2])) /
          3;
        rawProfile[x] += headBoost * (hEdge > 7 ? 1.4 : 0.8);
      }
    }
  }

  if (sampled === 0) return 'single';

  // Normalize per frame and smooth with a 9-column sliding average (~9% width)
  const smooth = new Float64Array(FRAME_W);
  const rad = 4;
  for (let x = rad; x < FRAME_W - rad; x++) {
    let sum = 0;
    for (let k = x - rad; k <= x + rad; k++) {
      sum += rawProfile[k] / sampled;
    }
    smooth[x] = sum / (rad * 2 + 1);
  }

  // Evaluate 3 zones: Left (6..33), Center (34..61), Right (62..89)
  let leftPeak = 0;
  let leftX = 18;
  for (let x = 6; x <= 33; x++) {
    if (smooth[x] > leftPeak) {
      leftPeak = smooth[x];
      leftX = x;
    }
  }

  let centerPeak = 0;
  for (let x = 35; x <= 60; x++) {
    if (smooth[x] > centerPeak) {
      centerPeak = smooth[x];
    }
  }

  let rightPeak = 0;
  let rightX = 78;
  for (let x = 62; x <= FRAME_W - 7; x++) {
    if (smooth[x] > rightPeak) {
      rightPeak = smooth[x];
      rightX = x;
    }
  }

  // Count distinct local peaks separated by at least 16 columns (~17% width)
  const localPeaks = [];
  for (let x = 8; x < FRAME_W - 8; x++) {
    if (
      smooth[x] >= 2.0 &&
      smooth[x] >= smooth[x - 3] &&
      smooth[x] >= smooth[x + 3] &&
      smooth[x] >= smooth[x - 6] &&
      smooth[x] >= smooth[x + 6]
    ) {
      const last = localPeaks[localPeaks.length - 1];
      if (!last || x - last.x >= 16) {
        localPeaks.push({ x, val: smooth[x] });
      } else if (smooth[x] > last.val) {
        localPeaks[localPeaks.length - 1] = { x, val: smooth[x] };
      }
    }
  }

  // 1. Check 3+ People Group Shot (strong signal in Left + Center + Right with >= 3 distinct peaks)
  const min3 = Math.min(leftPeak, centerPeak, rightPeak);
  const max3 = Math.max(leftPeak, centerPeak, rightPeak);
  if (
    localPeaks.length >= 3 &&
    min3 >= 1.9 &&
    max3 > 0 &&
    min3 / max3 >= 0.24 &&
    rightX - leftX >= 42
  ) {
    return 'group3';
  }

  // 2. Check 2-Person Wide Shot (Left & Right peaks with a low-energy valley in the middle)
  let twoLeftPeak = leftPeak;
  let twoLeftX = leftX;
  for (let x = 34; x <= 38; x++) {
    if (smooth[x] > twoLeftPeak) {
      twoLeftPeak = smooth[x];
      twoLeftX = x;
    }
  }
  let twoRightPeak = rightPeak;
  let twoRightX = rightX;
  for (let x = 58; x <= 61; x++) {
    if (smooth[x] > twoRightPeak) {
      twoRightPeak = smooth[x];
      twoRightX = x;
    }
  }

  const minPeak = Math.min(twoLeftPeak, twoRightPeak);
  const maxPeak = Math.max(twoLeftPeak, twoRightPeak);

  if (minPeak < 2.2 || maxPeak <= 0) return 'single';
  if (minPeak / maxPeak < 0.26) return 'single';
  if (twoRightX - twoLeftX < 32) return 'single';

  const midStart = Math.min(twoLeftX + 8, Math.floor((twoLeftX + twoRightX) / 2) - 2);
  const midEnd = Math.max(twoRightX - 8, Math.floor((twoLeftX + twoRightX) / 2) + 2);
  let valleyMin = Infinity;
  for (let x = midStart; x <= midEnd; x++) {
    if (smooth[x] < valleyMin) valleyMin = smooth[x];
  }

  return valleyMin <= minPeak * 0.56 ? 'split2' : 'single';
}

async function trackFaceCropX({
  inputPath,
  startSec,
  durationSec,
  srcWidth,
  srcHeight,
  detectSplit = false,
  onProgress,
}) {
  let cropW = Math.round((srcHeight * 9) / 16);
  if (cropW > srcWidth) cropW = srcWidth;
  cropW = Math.max(2, cropW - (cropW % 2));

  const maxOffsetX = Math.max(0, srcWidth - cropW);
  const centerX = Math.round(maxOffsetX / 2);

  if (maxOffsetX <= 8) {
    return { expr: '0', keyframes: [{ t: 0, x: 0 }], splitIntervals: [], groupIntervals: [] };
  }

  const bytesPerFrame = FRAME_W * FRAME_H * 3;
  const frames = [];

  // Pass 1: Extract 96x54 frames at 10 FPS (fast, low RAM, 0.1s cut precision)
  await new Promise((resolve, reject) => {
    const proc = spawn(
      'ffmpeg',
      [
        '-ss',
        String(startSec),
        '-t',
        String(durationSec),
        '-i',
        inputPath,
        '-vf',
        `fps=${TRACK_FPS},scale=${FRAME_W}:${FRAME_H}`,
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-v',
        'error',
        'pipe:1',
      ],
      { shell: false, windowsHide: true }
    );

    let buffer = Buffer.alloc(0);
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= bytesPerFrame) {
        frames.push(Buffer.from(buffer.subarray(0, bytesPerFrame)));
        buffer = buffer.subarray(bytesPerFrame);

        if (onProgress && durationSec > 0 && frames.length % 15 === 0) {
          const pct = Math.min(70, Math.round((frames.length / (durationSec * TRACK_FPS)) * 70));
          onProgress(pct);
        }
      }
    });

    proc.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0 || frames.length > 0) resolve();
      else reject(new Error(`Tracking FFmpeg error (${code}): ${stderr.trim()}`));
    });
  });

  if (frames.length === 0) {
    return { expr: String(centerX), keyframes: [{ t: 0, x: centerX }], splitIntervals: [], groupIntervals: [] };
  }

  // Pass 2: Segment into shots by scene cuts (with debounce so hand gestures don't trigger cuts)
  const shots = [];
  let sStart = 0;
  for (let i = 1; i < frames.length; i++) {
    const diff = computeFrameDiff(frames[i], frames[i - 1]);
    if (diff >= SCENE_CUT_DIFF && i - sStart >= MIN_SHOT_FRAMES) {
      shots.push({ start: sStart, end: i - 1 });
      sStart = i;
    }
  }
  shots.push({ start: sStart, end: frames.length - 1 });

  // Pass 3: Detect active speaker per shot + classify 1P / 2P / 3P+ group shots for Auto Split
  const rawSamples = new Array(frames.length);
  const splitIntervals = [];
  const groupIntervals = [];

  for (const shot of shots) {
    const shotLen = shot.end - shot.start + 1;
    const isShortShot = shotLen <= TRACK_FPS * 2.0;

    if (detectSplit && shotLen >= 5) {
      const kind = classifyShotLayout(frames, shot.start, shot.end);
      const sTime = Number((shot.start / TRACK_FPS).toFixed(2));
      const eTime = Number(((shot.end + 1) / TRACK_FPS).toFixed(2));
      if (kind === 'split2') {
        const prev = splitIntervals[splitIntervals.length - 1];
        if (prev && sTime - prev.end <= 0.25) prev.end = eTime;
        else splitIntervals.push({ start: sTime, end: eTime });
      } else if (kind === 'group3') {
        const prev = groupIntervals[groupIntervals.length - 1];
        if (prev && sTime - prev.end <= 0.25) prev.end = eTime;
        else groupIntervals.push({ start: sTime, end: eTime });
      }
    }

    const bgBuf = computeShotBackground(frames, shot.start, shot.end);
    const validVals = [];
    let runningX = 0.5;

    for (let i = shot.start; i <= shot.end; i++) {
      const isCut = i === shot.start && i > 0;
      const prev = i > shot.start ? frames[i - 1] : null;
      const found = detectSpeakerCenterX(frames[i], prev, bgBuf, runningX, isCut, isShortShot);
      if (found !== null) {
        runningX = found;
        validVals.push(found);
      }
      rawSamples[i] = {
        t: i / TRACK_FPS,
        normX: found,
        isCut,
      };
    }

    const shotMedianX = validVals.length > 0 ? median(validVals) : 0.5;
    let lastValid = shotMedianX;
    for (let i = shot.start; i <= shot.end; i++) {
      if (rawSamples[i].normX === null) {
        rawSamples[i].normX = lastValid;
      } else {
        lastValid = rawSamples[i].normX;
      }
    }
  }

  if (onProgress) onProgress(100);

  const transitions = buildShotTransitions(shots, rawSamples, srcWidth, cropW, maxOffsetX);
  const expr = buildCropExpression(transitions, centerX);

  return {
    expr,
    keyframes: transitions.map((tr) => ({ t: tr.tStart, x: tr.toX, type: tr.type })),
    splitIntervals,
    groupIntervals,
  };
}

function isWebcamSkin(r, g, b) {
  if (isYellowNeon(r, g, b)) return false;
  if (isHumanSkin(r, g, b)) return true;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  // Fair / bright webcam skin lit by PC monitor or ring light (where blue monitor glow raises B close to G)
  return (
    r >= 135 &&
    g >= 95 &&
    b >= 80 &&
    maxC - minC >= 11 &&
    r >= g + 5 &&
    r >= b + 8 &&
    g >= b - 10 &&
    r - g < 82
  );
}

/**
 * Precision 2D Facecam Auto-Detector for Gameplay Videos (`gaming-split`):
 * - Uses Whole-Clip Temporal Variance (`tempVar`) to separate stationary streamer overlays from fast-moving gameplay.
 * - Builds a 3D RGB Color Histogram of the Central Gameplay Zone (`x = 25%..75%`) to veto gameplay dirt roads,
 *   sand, mud, and terrain colors that otherwise mimic skin tones.
 * - Searches the true outer facecam margins (`cx <= 22%` and `cx >= 78%`) with a compact head core (`7x8` on `160x90`).
 * - Enforces Human Head-on-Clothed-Torso geometry: requires a non-skin, temporally stable torso/shirt directly below
 *   the face (`meanTorsoSkin <= 0.45`), making it impossible for a continuous dirt road to pass as a face.
 * - Uses Edge-Adaptive Tight Zoom (`camW`, `camH`) so green-screen streamers tucked near the screen edge
 *   are framed dead-center in the top facecam panel.
 */
async function detectFacecamBox({
  inputPath,
  startSec,
  durationSec,
  srcWidth,
  srcHeight,
  targetAspect = 1.777, // outW / topH aspect ratio of the top facecam panel
  baseSizePct = 24,
}) {
  const W = 160;
  const H = 90;
  const sampleFps = Math.max(0.5, Math.min(2.0, Number((18 / Math.max(5, durationSec)).toFixed(2))));
  const bytesPerFrame = W * H * 3;
  const frames = [];

  await new Promise((resolve) => {
    const proc = spawn(
      'ffmpeg',
      [
        '-ss',
        String(startSec),
        '-t',
        String(durationSec),
        '-i',
        inputPath,
        '-vf',
        `fps=${sampleFps},scale=${W}:${H}`,
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-v',
        'error',
        'pipe:1',
      ],
      { shell: false, windowsHide: true }
    );

    let buffer = Buffer.alloc(0);
    proc.stdout.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= bytesPerFrame) {
        frames.push(Buffer.from(buffer.subarray(0, bytesPerFrame)));
        buffer = buffer.subarray(bytesPerFrame);
      }
    });
    proc.on('error', () => resolve());
    proc.on('close', () => resolve());
  });

  const sizePct = Math.max(16, Math.min(42, Number(baseSizePct) || 24)) / 100;
  let defaultCamW = Math.round(srcWidth * Math.min(0.23, sizePct));
  let defaultCamH = Math.round(defaultCamW / targetAspect);
  if (defaultCamH > srcHeight) {
    defaultCamH = srcHeight;
    defaultCamW = Math.round(defaultCamH * targetAspect);
  }
  defaultCamW = Math.max(2, defaultCamW - (defaultCamW % 2));
  defaultCamH = Math.max(2, defaultCamH - (defaultCamH % 2));
  const defaultBottomPad = Math.round(srcHeight * 0.08);

  if (frames.length === 0) {
    return {
      found: false,
      camX: Math.max(0, srcWidth - defaultCamW),
      camY: Math.max(0, srcHeight - defaultCamH - defaultBottomPad),
      camW: defaultCamW,
      camH: defaultCamH,
      zoneLabel: 'Kanan-Bawah (Default)',
    };
  }

  const nFrames = frames.length;
  const sumR = new Float32Array(W * H);
  const sumG = new Float32Array(W * H);
  const sumB = new Float32Array(W * H);

  // 1. Compute per-pixel temporal mean RGB across the clip + Central Gameplay Zone 3D color histogram
  const centerHist = new Float32Array(4096); // 16x16x16 RGB bins
  const cxMinCenter = Math.floor(W * 0.25);
  const cxMaxCenter = Math.ceil(W * 0.75);
  const cyMinCenter = Math.floor(H * 0.22);
  const cyMaxCenter = Math.ceil(H * 0.90);

  for (let f = 0; f < nFrames; f++) {
    const buf = frames[f];
    for (let y = 0; y < H; y++) {
      const inCenterY = y >= cyMinCenter && y <= cyMaxCenter;
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const p = idx * 3;
        const r = buf[p];
        const g = buf[p + 1];
        const b = buf[p + 2];
        sumR[idx] += r;
        sumG[idx] += g;
        sumB[idx] += b;

        if (inCenterY && x >= cxMinCenter && x <= cxMaxCenter) {
          if (isWebcamSkin(r, g, b)) {
            const bin = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
            centerHist[bin] += 1;
          }
        }
      }
    }
  }

  const centerPixelsPerFrame = (cxMaxCenter - cxMinCenter + 1) * (cyMaxCenter - cyMinCenter + 1);
  const totalCenterSamples = Math.max(1, centerPixelsPerFrame * nFrames);

  // Helper: check how common an RGB color is inside the Central Gameplay Zone (e.g. brown dirt road!)
  const getCenterTerrainFrequency = (r, g, b) => {
    const br = r >> 4;
    const bg = g >> 4;
    const bb = b >> 4;
    let hits = 0;
    for (let dr = -1; dr <= 1; dr++) {
      const nr = br + dr;
      if (nr < 0 || nr > 15) continue;
      for (let dg = -1; dg <= 1; dg++) {
        const ng = bg + dg;
        if (ng < 0 || ng > 15) continue;
        for (let db = -1; db <= 1; db++) {
          const nb = bb + db;
          if (nb < 0 || nb > 15) continue;
          const weight = dr === 0 && dg === 0 && db === 0 ? 1.0 : 0.45;
          hits += centerHist[(nr << 8) | (ng << 4) | nb] * weight;
        }
      }
    }
    return hits / totalCenterSamples;
  };

  // 2. Second pass: accumulate skin probability, terrain-discounted skin, dark hair/shirt probability,
  //    spatial edge detail, and whole-clip temporal variance (`tempVar`)
  const rawSkinCount = new Float32Array(W * H);
  const cleanSkinAcc = new Float32Array(W * H);
  const darkCount = new Float32Array(W * H);
  const edgeAcc = new Float32Array(W * H);
  const tempVarAcc = new Float32Array(W * H);

  for (let f = 0; f < nFrames; f++) {
    const buf = frames[f];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x;
        const p = idx * 3;
        const r = buf[p];
        const g = buf[p + 1];
        const b = buf[p + 2];

        const mR = sumR[idx] / nFrames;
        const mG = sumG[idx] / nFrames;
        const mB = sumB[idx] / nFrames;
        tempVarAcc[idx] += (Math.abs(r - mR) + Math.abs(g - mG) + Math.abs(b - mB)) / 3;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 75) {
          darkCount[idx] += 1;
        }

        if (isWebcamSkin(r, g, b)) {
          rawSkinCount[idx] += 1;
          const terrainFreq = getCenterTerrainFrequency(r, g, b);
          // Dirt road colors that flood the center gameplay zone get heavily discounted
          const terrainDiscount =
            terrainFreq > 0.012 ? Math.max(0.08, 1.0 - (terrainFreq - 0.012) * 18) : 1.0;
          cleanSkinAcc[idx] += terrainDiscount;
        }

        const pL = p - 3;
        const pU = p - W * 3;
        const edge =
          (Math.abs(r - buf[pL]) +
            Math.abs(g - buf[pL + 1]) +
            Math.abs(b - buf[pL + 2]) +
            Math.abs(r - buf[pU]) +
            Math.abs(g - buf[pU + 1]) +
            Math.abs(b - buf[pU + 2])) /
          6;
        edgeAcc[idx] += edge;
      }
    }
  }

  const rawSkinProb = new Float32Array(W * H);
  const cleanSkinProb = new Float32Array(W * H);
  const darkProb = new Float32Array(W * H);
  const stability = new Float32Array(W * H);
  const facePixelScore = new Float32Array(W * H);

  for (let i = 0; i < W * H; i++) {
    const rawSp = rawSkinCount[i] / nFrames;
    const cleanSp = cleanSkinAcc[i] / nFrames;
    const dp = darkCount[i] / nFrames;
    const tvar = tempVarAcc[i] / nFrames;
    const mEdge = edgeAcc[i] / nFrames;

    rawSkinProb[i] = rawSp;
    cleanSkinProb[i] = cleanSp;
    darkProb[i] = dp;

    // Stationary streamer overlay has whole-clip temporal variance tvar = 4..15;
    // Fast scrolling gameplay terrain has tvar = 18..48.
    const stab = tvar <= 13 ? 1.0 : Math.max(0.03, 1.0 - (tvar - 13) / 14);
    stability[i] = stab;

    if (rawSp >= 0.16) {
      facePixelScore[i] = (cleanSp * 0.75 + rawSp * 0.25) * stab * (1 + Math.min(1.8, mEdge / 10));
    }
  }

  // 3. Scan candidate head cores ONLY in true outer facecam margins:
  //    Left margin: cx <= 22% W (x <= 35) | Right margin: cx >= 78% W (x >= 125)
  //    Compact head core: 7x8 pixels (~4.4% W x 8.8% H) to match corner green-screen & boxed streamer heads!
  const halfCoreW = 3; // 7px wide
  const halfCoreH = 4; // 8px tall
  const maxLeftX = Math.floor(W * 0.22);
  const minRightX = Math.ceil(W * 0.78);

  let bestScore = -1;
  let bestCX = Math.round(W * 0.9);
  let bestCY = Math.round(H * 0.76);

  for (let cy = 8; cy <= H - 11; cy++) {
    for (let cx = 4; cx <= W - 4; cx++) {
      // Strictly exclude the central 22%..78% gameplay corridor!
      if (cx > maxLeftX && cx < minRightX) continue;

      const x0 = Math.max(1, cx - halfCoreW);
      const x1 = Math.min(W - 2, cx + halfCoreW);
      const y0 = Math.max(1, cy - halfCoreH + 1);
      const y1 = Math.min(H - 2, cy + halfCoreH);

      let coreScoreSum = 0;
      let coreRawSkinSum = 0;
      let coreCleanSkinSum = 0;
      let coreStabSum = 0;
      let coreCount = 0;

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = y * W + x;
          coreScoreSum += facePixelScore[idx];
          coreRawSkinSum += rawSkinProb[idx];
          coreCleanSkinSum += cleanSkinProb[idx];
          coreStabSum += stability[idx];
          coreCount++;
        }
      }

      const meanCoreRawSkin = coreRawSkinSum / Math.max(1, coreCount);
      const meanCoreCleanSkin = coreCleanSkinSum / Math.max(1, coreCount);
      const meanCoreStab = coreStabSum / Math.max(1, coreCount);
      const meanCoreScore = coreScoreSum / Math.max(1, coreCount);

      if (meanCoreRawSkin < 0.16 || meanCoreStab < 0.25) continue;

      // A. Lateral Head Isolation (left & right of the head must not be continuous terrain skin)
      let sideSkinSum = 0;
      let sideCount = 0;
      const sideL0 = Math.max(1, x0 - 7);
      const sideL1 = Math.max(1, x0 - 2);
      const sideR0 = Math.min(W - 2, x1 + 2);
      const sideR1 = Math.min(W - 2, x1 + 7);

      for (let y = y0; y <= y1; y++) {
        for (let x = sideL0; x < sideL1; x++) {
          sideSkinSum += rawSkinProb[y * W + x];
          sideCount++;
        }
        for (let x = sideR0 + 1; x <= sideR1; x++) {
          sideSkinSum += rawSkinProb[y * W + x];
          sideCount++;
        }
      }
      const meanSideSkin = sideCount > 0 ? sideSkinSum / sideCount : 0;
      const lateralContrast = meanCoreRawSkin - meanSideSkin * 0.95;
      if (lateralContrast <= 0.06) continue;

      // B. Hair / Headset Cap Check (1..5 rows directly above head core)
      let hairDarkSum = 0;
      let hairStabSum = 0;
      let hairCount = 0;
      const hy0 = Math.max(1, y0 - 5);
      const hy1 = Math.max(1, y0 - 1);
      for (let y = hy0; y <= hy1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = y * W + x;
          hairDarkSum += darkProb[idx];
          hairStabSum += stability[idx];
          hairCount++;
        }
      }
      const meanHairDark = hairCount > 0 ? hairDarkSum / hairCount : 0;
      const meanHairStab = hairCount > 0 ? hairStabSum / hairCount : 0;
      const hairBonus = 1.0 + meanHairDark * meanHairStab * 0.95;

      // C. Stationary Clothed Torso / Shoulders Check (3..15 rows directly below head core)
      //    Crucial Veto: A real streamer has a CLOTHED TORSO below their head (low skinProb, high stability,
      //    often dark shirt/chair), whereas a dirt road has continuous dirt (high skinProb, low stability) below!
      let torsoSkinSum = 0;
      let torsoDarkSum = 0;
      let torsoStabSum = 0;
      let torsoCount = 0;
      const ty0 = Math.min(H - 2, y1 + 2);
      const ty1 = Math.min(H - 2, y1 + 14);
      const tx0 = Math.max(1, cx - 6);
      const tx1 = Math.min(W - 2, cx + 6);

      for (let y = ty0; y <= ty1; y++) {
        for (let x = tx0; x <= tx1; x++) {
          const idx = y * W + x;
          torsoSkinSum += rawSkinProb[idx];
          torsoDarkSum += darkProb[idx];
          torsoStabSum += stability[idx];
          torsoCount++;
        }
      }

      const meanTorsoSkin = torsoCount > 0 ? torsoSkinSum / torsoCount : 0.5;
      const meanTorsoDark = torsoCount > 0 ? torsoDarkSum / torsoCount : 0;
      const meanTorsoStab = torsoCount > 0 ? torsoStabSum / torsoCount : 0;

      // Veto continuous vertical dirt/sand where region below "head" is also mostly skin-colored!
      if (meanTorsoSkin > 0.45 && meanTorsoSkin >= meanCoreRawSkin * 0.85) continue;
      // Require stationary torso below head
      if (meanTorsoStab < 0.35) continue;

      const clothedContrast = Math.max(0.1, 1.0 - meanTorsoSkin);
      const torsoBonus =
        (0.5 + meanTorsoStab * 1.15) *
        clothedContrast *
        (1.0 + meanTorsoDark * 0.85);

      // D. Corner Priors (Bottom-Right is universal standard; Bottom-Left often holds GTA/MOBA minimap)
      const normX = cx / W;
      const normY = cy / H;
      let cornerPrior = 1.0;
      if (normX >= 0.82 && normY >= 0.55) {
        cornerPrior = 1.45; // Bottom-Right streamer sweet spot
      } else if (normX >= 0.78) {
        cornerPrior = 1.18; // Top/Mid-Right
      } else if (normX <= 0.18 && normY >= 0.65) {
        cornerPrior = 0.72; // Bottom-Left minimap/radar penalty
      } else if (normX <= 0.22) {
        cornerPrior = 1.1; // Top/Mid-Left
      }

      const effectiveSkin = meanCoreCleanSkin * 0.7 + meanCoreRawSkin * 0.3;
      const totalScore =
        meanCoreScore *
        effectiveSkin *
        lateralContrast *
        hairBonus *
        torsoBonus *
        cornerPrior;

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestCX = cx;
        bestCY = cy;
      }
    }
  }

  if (bestScore < 0.008) {
    return {
      found: false,
      camX: Math.max(0, srcWidth - defaultCamW),
      camY: Math.max(0, srcHeight - defaultCamH - defaultBottomPad),
      camW: defaultCamW,
      camH: defaultCamH,
      zoneLabel: 'Default Kanan-Bawah',
    };
  }

  // 4. Refine centroid inside winning head core
  const rx0 = Math.max(1, bestCX - 5);
  const rx1 = Math.min(W - 2, bestCX + 5);
  const ry0 = Math.max(1, bestCY - 5);
  const ry1 = Math.min(H - 2, bestCY + 5);
  let wSum = 0;
  let sx = 0;
  let sy = 0;
  for (let y = ry0; y <= ry1; y++) {
    for (let x = rx0; x <= rx1; x++) {
      const w = facePixelScore[y * W + x];
      if (w > 0) {
        wSum += w;
        sx += x * w;
        sy += y * w;
      }
    }
  }

  const normFaceX = wSum > 0 ? sx / wSum / W : bestCX / W;
  const normFaceY = wSum > 0 ? sy / wSum / H : bestCY / H;

  const facePxX = normFaceX * srcWidth;
  const facePxY = normFaceY * srcHeight;

  // 5. Edge-Adaptive Tight Zoom:
  //    Size the crop box so the streamer's head+shoulders sit centered inside the top facecam panel
  //    without pulling in a wide strip of gameplay road next to them.
  const distToNearestEdgePx = Math.min(facePxX, srcWidth - facePxX);
  const minAllowedCamW = Math.round(srcWidth * 0.17);
  const maxAllowedCamW = Math.round(srcWidth * Math.min(0.25, sizePct));
  const edgeAdjustedW = Math.round(distToNearestEdgePx * 2.15);

  let camW = Math.max(minAllowedCamW, Math.min(maxAllowedCamW, edgeAdjustedW));
  let camH = Math.round(camW / targetAspect);
  if (camH > srcHeight) {
    camH = srcHeight;
    camW = Math.round(camH * targetAspect);
  }
  camW = Math.max(2, camW - (camW % 2));
  camH = Math.max(2, camH - (camH % 2));

  // Place face horizontally at 50% of camW and vertically at 44% from top of camH (head + hair + shoulders)
  const camX = Math.round(Math.max(0, Math.min(srcWidth - camW, facePxX - camW * 0.5)));
  const camY = Math.round(Math.max(0, Math.min(srcHeight - camH, facePxY - camH * 0.44)));

  const hLabel = normFaceX < 0.5 ? 'Kiri' : 'Kanan';
  const vLabel = normFaceY < 0.45 ? 'Atas' : 'Bawah';

  return {
    found: true,
    camX,
    camY,
    camW,
    camH,
    normFaceX: Number(normFaceX.toFixed(3)),
    normFaceY: Number(normFaceY.toFixed(3)),
    zoneLabel: `${hLabel}-${vLabel} (X=${camX}, Y=${camY}, Box=${camW}x${camH})`,
  };
}

module.exports = { trackFaceCropX, detectFacecamBox };
