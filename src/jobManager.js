const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { downloadVideo, downloadSubtitles, inspectVideo } = require('./ytdlp');
const { generateAssSubtitle, snapClipToSentences } = require('./subtitles');
const { trackFaceCropX, detectFacecamBox } = require('./faceTracker');
const { probeVideo, renderVerticalClip } = require('./ffmpeg');

function getDirStats(dirPath) {
  if (!fs.existsSync(dirPath)) return { files: 0, bytes: 0 };
  let files = 0;
  let bytes = 0;
  for (const name of fs.readdirSync(dirPath)) {
    const full = path.join(dirPath, name);
    try {
      const stat = fs.statSync(full);
      if (stat.isFile()) {
        files++;
        bytes += stat.size;
      }
    } catch {
      // Ignore unreadable files
    }
  }
  return { files, bytes };
}

function findAndroidGalleryDir() {
  const candidates = [
    path.join(os.homedir(), 'storage', 'movies'),
    '/sdcard/Movies',
    '/storage/emulated/0/Movies',
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return null;
}

class JobManager {
  constructor(rootDir) {
    this.cacheDir = path.join(rootDir, 'workspace', 'cache');
    this.uploadDir = path.join(rootDir, 'workspace', 'uploads');
    this.tempDir = path.join(rootDir, 'workspace', 'temp');
    this.outputDir = path.join(rootDir, 'outputs');
    this.bgmDir = path.join(rootDir, 'bgm');
    this.fontsDir = path.join(rootDir, 'fonts');

    fs.mkdirSync(this.cacheDir, { recursive: true });
    fs.mkdirSync(this.uploadDir, { recursive: true });
    fs.mkdirSync(this.tempDir, { recursive: true });
    fs.mkdirSync(this.outputDir, { recursive: true });
    fs.mkdirSync(this.bgmDir, { recursive: true });

    this.jobs = new Map();
    this.clients = new Map();
  }

  createJob(options) {
    const id = crypto.randomBytes(6).toString('hex');
    const job = {
      id,
      status: 'queued',
      stage: 'Menunggu proses...',
      progress: 0,
      logs: [],
      outputFile: null,
      error: null,
      startedAt: Date.now(),
      createdAt: new Date().toISOString(),
    };

    this.jobs.set(id, job);
    this.execute(job, options).catch((err) => {
      this.patchJob(job, {
        status: 'error',
        stage: 'Gagal',
        error: err.message || String(err),
      });
    });

    return job;
  }

  createBatchJob(options) {
    const id = crypto.randomBytes(6).toString('hex');
    const job = {
      id,
      type: 'batch',
      status: 'queued',
      stage: 'Menyiapkan antrean Auto Clip Banyak...',
      progress: 0,
      logs: [],
      outputFile: null,
      outputFiles: [],
      error: null,
      startedAt: Date.now(),
      createdAt: new Date().toISOString(),
    };

    this.jobs.set(id, job);
    this.executeBatch(job, options).catch((err) => {
      this.patchJob(job, {
        status: 'error',
        stage: 'Gagal',
        error: err.message || String(err),
      });
    });

    return job;
  }

  getJob(id) {
    return this.jobs.get(id) || null;
  }

  cancelJob(id) {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.cancelled = true;
    this.patchJob(
      job,
      { status: 'error', stage: 'Dibatalkan oleh pengguna', error: 'Proses dibatalkan.' },
      'Job dibatalkan oleh pengguna.'
    );
    return true;
  }

  subscribe(id, res) {
    if (!this.clients.has(id)) {
      this.clients.set(id, new Set());
    }
    this.clients.get(id).add(res);

    const existing = this.jobs.get(id);
    if (existing) {
      res.write(`data: ${JSON.stringify(existing)}\n\n`);
    }

    return () => {
      const set = this.clients.get(id);
      if (set) {
        set.delete(res);
        if (set.size === 0) this.clients.delete(id);
      }
    };
  }

  patchJob(job, fields, logLine) {
    Object.assign(job, fields);
    if (logLine) {
      const clock = new Date().toTimeString().slice(0, 8);
      job.logs.push(`[${clock}] ${logLine}`);
      if (job.logs.length > 60) job.logs.shift();
    }

    const targets = this.clients.get(job.id);
    if (targets) {
      const payload = `data: ${JSON.stringify(job)}\n\n`;
      for (const client of targets) {
        try {
          client.write(payload);
        } catch {
          // Client disconnected
        }
      }
    }
  }

  listOutputs() {
    if (!fs.existsSync(this.outputDir)) return [];
    return fs
      .readdirSync(this.outputDir)
      .filter((name) => name.endsWith('.mp4'))
      .map((name) => {
        const stat = fs.statSync(path.join(this.outputDir, name));
        return {
          name,
          url: `/outputs/${encodeURIComponent(name)}`,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  deleteOutput(name) {
    const safe = path.basename(String(name || ''));
    if (!safe.endsWith('.mp4')) return false;
    const full = path.join(this.outputDir, safe);
    if (!fs.existsSync(full)) return false;
    fs.unlinkSync(full);
    return true;
  }

  resolveLocalVideo(filename) {
    if (!filename) return null;
    const safe = path.basename(String(filename));
    const full = path.join(this.uploadDir, safe);
    return fs.existsSync(full) ? full : null;
  }

  resolveBgmFile(filename) {
    if (!filename) return null;
    const safe = path.basename(String(filename));
    const full = path.join(this.bgmDir, safe);
    return fs.existsSync(full) ? full : null;
  }

  listBgm() {
    if (!fs.existsSync(this.bgmDir)) return [];
    return fs
      .readdirSync(this.bgmDir)
      .filter((name) => /\.(mp3|m4a|wav|ogg|aac)$/i.test(name))
      .map((name) => {
        const stat = fs.statSync(path.join(this.bgmDir, name));
        return { name, sizeBytes: stat.size };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  deleteBgm(name) {
    const safe = path.basename(String(name || ''));
    const full = path.join(this.bgmDir, safe);
    if (!fs.existsSync(full)) return false;
    fs.unlinkSync(full);
    return true;
  }

  getStorageStats() {
    const cache = getDirStats(this.cacheDir);
    const uploads = getDirStats(this.uploadDir);
    const outputs = getDirStats(this.outputDir);
    const galleryDir = findAndroidGalleryDir();
    return {
      cacheBytes: cache.bytes + uploads.bytes,
      cacheFiles: cache.files + uploads.files,
      outputBytes: outputs.bytes,
      outputFiles: outputs.files,
      gallerySupported: Boolean(galleryDir),
    };
  }

  clearCache() {
    let removed = 0;
    for (const dir of [this.cacheDir, this.uploadDir]) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        try {
          fs.rmSync(path.join(dir, name), { recursive: true, force: true });
          removed++;
        } catch {
          // Ignore locked files
        }
      }
    }
    return { removed, ...this.getStorageStats() };
  }

  saveOutputToGallery(filename) {
    const safe = path.basename(String(filename || ''));
    if (!safe.endsWith('.mp4')) {
      throw new Error('Nama file output tidak valid.');
    }
    const src = path.join(this.outputDir, safe);
    if (!fs.existsSync(src)) {
      throw new Error('File klip tidak ditemukan.');
    }
    const galleryRoot = findAndroidGalleryDir();
    if (!galleryRoot) {
      throw new Error('Akses Galeri HP belum aktif. Jalankan "termux-setup-storage" di Termux terlebih dahulu.');
    }
    const destDir = path.join(galleryRoot, 'AutoClip');
    fs.mkdirSync(destDir, { recursive: true });
    const dest = path.join(destDir, safe);
    fs.copyFileSync(src, dest);

    // Trigger Android media scanner if termux-media-scan is installed
    try {
      const scan = spawn('termux-media-scan', [dest], { shell: false, stdio: 'ignore' });
      scan.on('error', () => {});
    } catch {
      // Optional
    }
    return { savedPath: dest };
  }

  async execute(job, opts) {
    const {
      url,
      videoId,
      localVideoFile = null,
      clipTitle = 'clip',
      startSec = 0,
      endSec = 30,
      cropMode = 'center',
      aspectRatio = '9:16',
      gamingConfig = null,
      manualOffsetPct = 50,
      enableSubs = true,
      subLang = 'id',
      subStyle = {},
      customSubtitleCues = null,
      customSubtitleWords = null,
      overlayPngBase64 = null,
      hookPngBase64 = null,
      hookDuration = 3.5,
      floatingWmPngBase64 = null,
      floatingWmMotion = 'static',
      antiCopyrightGuard = false,
      bgmFile = null,
      bgmVolume = 0.14,
      sfxLevel = 'off',
      videoLook = 'crisp',
      enableSmartCut = true,
      partialDownload = false,
      enableAudioNorm = true,
      enableProgressBar = true,
      progressBarColor = '#ff3b5c',
      quality = 'fast',
    } = opts;

    let start = Math.max(0, Number(startSec) || 0);
    let end = Math.max(start + 3, Number(endSec) || start + 30);
    let duration = end - start;

    const workDir = path.join(this.tempDir, job.id);
    fs.mkdirSync(workDir, { recursive: true });

    try {
      const localPath = this.resolveLocalVideo(localVideoFile);
      const bgmPath = this.resolveBgmFile(bgmFile);

      this.patchJob(
        job,
        { status: 'running', stage: localPath ? 'Menyiapkan video lokal...' : 'Menyiapkan subtitle & waktu klip...', progress: 5 },
        `Memulai render #${job.id} (${start}s - ${end}s, ${duration} detik)`
      );

      // 1. Download subtitles FIRST so Smart-Cut can snap start/end BEFORE downloading the video section!
      let sub = null;
      if (!localPath && (enableSubs || enableSmartCut)) {
        this.patchJob(
          job,
          { stage: `Mengambil subtitle (${subLang})...`, progress: 8 },
          `Mencari subtitle "${subLang}" via yt-dlp...`
        );
        sub = await downloadSubtitles(url, videoId, this.cacheDir, subLang);
        if (sub && sub.path && enableSmartCut) {
          const snap = snapClipToSentences({
            subtitleFile: sub.path,
            format: sub.format,
            startSec: start,
            endSec: end,
          });
          if (snap.snapped) {
            this.patchJob(
              job,
              {},
              `Smart-Cut kalimat: ${start}s–${end}s → ${snap.startSec}s–${snap.endSec}s (${(snap.endSec - snap.startSec).toFixed(1)}s)`
            );
            start = snap.startSec;
            end = snap.endSec;
            duration = Number((end - start).toFixed(2));
          }
        }
      }

      // 2. Download ONLY the needed clip section (or reuse cached video)
      let videoPath = localPath;
      let clipOffsetSec = start;
      if (!videoPath) {
        const maxHeight = quality === 'fast' ? 720 : 1080;
        const dlRes = await downloadVideo(url, videoId, this.cacheDir, {
          maxHeight,
          sectionStart: start,
          sectionEnd: end,
          partialDownload: Boolean(partialDownload),
          onProgress: (pct, msg) => {
            this.patchJob(job, {
              stage: msg,
              progress: Math.round(12 + pct * 0.28),
            });
          },
        });
        videoPath = dlRes.videoPath;
        clipOffsetSec = dlRes.clipOffsetSec;
      }
      this.patchJob(job, { progress: 40 }, `Video siap: ${path.basename(videoPath)}`);

      const info = await probeVideo(videoPath);
      this.patchJob(job, { progress: 44 }, `Resolusi sumber: ${info.width}x${info.height}`);

      let overlayPngPath = null;
      if (overlayPngBase64 && typeof overlayPngBase64 === 'string') {
        const raw = overlayPngBase64.replace(/^data:image\/png;base64,/, '');
        overlayPngPath = path.join(workDir, 'overlay.png');
        fs.writeFileSync(overlayPngPath, Buffer.from(raw, 'base64'));
        this.patchJob(job, {}, 'Overlay PNG dari Canvas disimpan.');
      }

      let hookPngPath = null;
      if (hookPngBase64 && typeof hookPngBase64 === 'string') {
        const rawHook = hookPngBase64.replace(/^data:image\/png;base64,/, '');
        hookPngPath = path.join(workDir, 'hook.png');
        fs.writeFileSync(hookPngPath, Buffer.from(rawHook, 'base64'));
        this.patchJob(job, {}, 'Hook banner PNG disimpan.');
      }

      let floatingWmPath = null;
      if (
        floatingWmPngBase64 &&
        typeof floatingWmPngBase64 === 'string' &&
        (floatingWmMotion === 'float' || floatingWmMotion === 'bounce')
      ) {
        const rawFwm = floatingWmPngBase64.replace(/^data:image\/png;base64,/, '');
        floatingWmPath = path.join(workDir, 'floating_wm.png');
        fs.writeFileSync(floatingWmPath, Buffer.from(rawFwm, 'base64'));
        this.patchJob(job, {}, `Watermark anti-copyright (${floatingWmMotion}) siap.`);
      }

      const effectiveSubStyle = {
        ...subStyle,
        aspectRatio,
        ...(cropMode === 'white-bar' ? { marginV: subStyle.marginV || 760 } : {}),
      };

      let assSubtitlePath = null;
      const hasCustomWords = Array.isArray(customSubtitleWords) && customSubtitleWords.length > 0;
      const hasCustomCues = Array.isArray(customSubtitleCues) && customSubtitleCues.length > 0;

      if (enableSubs && (hasCustomWords || hasCustomCues)) {
        const outAss = path.join(workDir, 'subs.ass');
        const built = generateAssSubtitle({
          customWords: hasCustomWords ? customSubtitleWords : null,
          customCues: hasCustomWords ? null : customSubtitleCues,
          outputAssPath: outAss,
          clipStartSec: start,
          clipEndSec: end,
          fontsDir: this.fontsDir,
          style: effectiveSubStyle,
        });
        if (built.path && built.count > 0) {
          assSubtitlePath = built.path;
          this.patchJob(job, { progress: 52 }, `Subtitle hasil Caption Editor siap (${built.count} baris).`);
        }
      } else if (enableSubs && sub && sub.path) {
        const outAss = path.join(workDir, 'subs.ass');
        const built = generateAssSubtitle({
          subtitleFile: sub.path,
          format: sub.format,
          outputAssPath: outAss,
          clipStartSec: start,
          clipEndSec: end,
          fontsDir: this.fontsDir,
          style: effectiveSubStyle,
        });
        if (built.path && built.count > 0) {
          assSubtitlePath = built.path;
          this.patchJob(
            job,
            { progress: 52 },
            `Subtitle karaoke siap (${built.count} baris dari ${sub.format}).`
          );
        } else {
          this.patchJob(job, { progress: 52 }, 'Subtitle kosong pada rentang waktu klip ini.');
        }
      } else if (enableSubs && !localPath) {
        this.patchJob(job, { progress: 52 }, `Subtitle "${subLang}" tidak ditemukan. Lanjut tanpa subtitle.`);
      }

      let faceTrackExpr = null;
      let splitIntervals = null;
      let groupIntervals = null;
      let resolvedGamingConfig = gamingConfig ? { ...gamingConfig } : {};

      if (
        cropMode === 'gaming-split' &&
        (!resolvedGamingConfig.camCorner || resolvedGamingConfig.camCorner === 'auto')
      ) {
        this.patchJob(
          job,
          { stage: 'Mendeteksi posisi kotak Facecam streamer...', progress: 58 },
          'Menjalankan Auto-Detect Facecam 2D...'
        );
        const outW = quality === 'fast' ? 720 : 1080;
        const outH = Math.round((outW * 3) / 2);
        const topH = Math.max(2, Math.floor(outH * 0.375));
        const camBox = await detectFacecamBox({
          inputPath: videoPath,
          startSec: clipOffsetSec,
          durationSec: duration,
          srcWidth: info.width,
          srcHeight: info.height,
          targetAspect: outW / topH,
          baseSizePct: resolvedGamingConfig.camSize || 28,
        });
        resolvedGamingConfig.detectedCamX = camBox.camX;
        resolvedGamingConfig.detectedCamY = camBox.camY;
        resolvedGamingConfig.detectedCamW = camBox.camW;
        resolvedGamingConfig.detectedCamH = camBox.camH;
        this.patchJob(
          job,
          { progress: 70 },
          `Facecam terdeteksi di ${camBox.zoneLabel}.`
        );
      } else if (cropMode === 'face-track' || cropMode === 'auto-split' || cropMode === 'group-stage') {
        const isAutoSplit = cropMode === 'auto-split';
        this.patchJob(
          job,
          {
            stage: isAutoSplit
              ? 'Mendeteksi 1 / 2 / 3+ orang (Smart Multi-Person)...'
              : 'Melacak pembicara aktif (10 FPS)...',
            progress: 55,
          },
          isAutoSplit
            ? 'Menjalankan Smart Multi-Person (1P Full, 2P Split, 3P+ Group+Zoom)...'
            : 'Menjalankan Active Speaker Tracking presisi 10 FPS...'
        );
        const tracked = await trackFaceCropX({
          inputPath: videoPath,
          startSec: clipOffsetSec,
          durationSec: duration,
          srcWidth: info.width,
          srcHeight: info.height,
          detectSplit: isAutoSplit,
          onProgress: (pct) => {
            this.patchJob(job, {
              stage: `${isAutoSplit ? 'Analisis Multi-Person' : 'Melacak pembicara'} (${pct}%)...`,
              progress: Math.round(55 + pct * 0.15),
            });
          },
        });
        faceTrackExpr = tracked.expr;
        if (isAutoSplit) {
          splitIntervals = tracked.splitIntervals || [];
          groupIntervals = tracked.groupIntervals || [];
          this.patchJob(
            job,
            { progress: 70 },
            `Multi-Person selesai: ${splitIntervals.length} segmen 2-orang, ${groupIntervals.length} segmen 3+ orang (sisanya full 9:16).`
          );
        } else {
          this.patchJob(
            job,
            { progress: 70 },
            `Tracking selesai (${tracked.keyframes.length} keyframe kamera).`
          );
        }
      }

      const slug =
        String(clipTitle || 'clip')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 32) || 'clip';

      const filename = `${slug}_${Math.round(start)}s-${Math.round(end)}s_${job.id}.mp4`;
      const outputPath = path.join(this.outputDir, filename);

      this.patchJob(
        job,
        { stage: 'Rendering FFmpeg 9:16...', progress: 72 },
        'Encoding video dengan FFmpeg...'
      );

      await renderVerticalClip({
        inputPath: videoPath,
        outputPath,
        startSec: clipOffsetSec,
        durationSec: duration,
        srcWidth: info.width,
        srcHeight: info.height,
        cropMode,
        aspectRatio,
        gamingConfig: resolvedGamingConfig,
        manualOffsetPct,
        faceTrackExpr,
        splitIntervals,
        groupIntervals,
        overlayPngPath,
        hookPngPath,
        hookDuration,
        floatingWmPath,
        floatingWmMotion,
        antiCopyrightGuard: Boolean(antiCopyrightGuard),
        bgmPath,
        bgmVolume,
        sfxLevel,
        assSubtitlePath,
        fontsDir: this.fontsDir,
        videoLook,
        enableAudioNorm,
        enableProgressBar,
        progressBarColor,
        quality,
        onProgress: (pct) => {
          this.patchJob(job, {
            stage: `Rendering FFmpeg (${pct}%)...`,
            progress: Math.round(72 + pct * 0.27),
          });
        },
      });

      this.patchJob(
        job,
        {
          status: 'done',
          stage: 'Selesai!',
          progress: 100,
          outputFile: {
            name: filename,
            url: `/outputs/${encodeURIComponent(filename)}`,
          },
        },
        `Render selesai: ${filename}`
      );
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup failure
      }
    }
  }

  async executeBatch(job, opts) {
    const {
      url,
      videoId,
      localVideoFile = null,
      clipTitle = 'clip',
      clips: requestedClips = [],
      batchCount = 3,
      batchDuration = 45,
      cropMode = 'face-track',
      aspectRatio = '9:16',
      gamingConfig = null,
      manualOffsetPct = 50,
      enableSubs = true,
      subLang = 'id',
      subStyle = {},
      overlayPngBase64 = null,
      hookPngBase64 = null,
      hookDuration = 3.5,
      floatingWmPngBase64 = null,
      floatingWmMotion = 'static',
      antiCopyrightGuard = false,
      bgmFile = null,
      bgmVolume = 0.14,
      sfxLevel = 'off',
      videoLook = 'crisp',
      enableSmartCut = true,
      partialDownload = false,
      enableAudioNorm = true,
      enableProgressBar = true,
      progressBarColor = '#ff3b5c',
      quality = 'fast',
    } = opts;

    const count = Math.max(1, Math.min(10, Number(batchCount) || 3));
    const rawBatchDur = Number(batchDuration);
    const isDynamicDur = !rawBatchDur || rawBatchDur <= 0;
    const clipLen = isDynamicDur ? 55 : Math.max(15, Math.min(120, rawBatchDur));
    const workDir = path.join(this.tempDir, job.id);
    fs.mkdirSync(workDir, { recursive: true });

    try {
      const localPath = this.resolveLocalVideo(localVideoFile);
      const bgmPath = this.resolveBgmFile(bgmFile);

      this.patchJob(
        job,
        { status: 'running', stage: 'Menyiapkan daftar klip...', progress: 2 },
        `Memulai Auto Clip Banyak #${job.id} | Template: ${cropMode}`
      );

      // 1. Resolve clip list (preserve organic highlight durations instead of flat 45s!)
      let resolvedVideoId = videoId;
      let baseTitle = clipTitle;
      let clips = Array.isArray(requestedClips)
        ? requestedClips
            .map((c, idx) => ({
              label: c.label || `Klip ${idx + 1}`,
              start: Math.max(0, Math.floor(Number(c.start) || 0)),
              end: Math.max(3, Math.floor(Number(c.end) || 30)),
              overlayPngBase64: c.overlayPngBase64 || null,
              hookPngBase64: c.hookPngBase64 || null,
            }))
            .filter((c) => c.end >= c.start + 3)
        : [];

      const patternLengths = [38, 62, 48, 74, 42, 68, 54, 82];

      if (clips.length === 0 && localPath) {
        const localMeta = await probeVideo(localPath);
        const totalDur = Math.max(10, Math.floor(localMeta.duration || 0));
        const step = Math.max(25, Math.floor(totalDur / count));
        for (let i = 0; i < count; i++) {
          const segLen = isDynamicDur ? patternLengths[i % patternLengths.length] : clipLen;
          const targetLen = Math.min(segLen, totalDur);
          const start = Math.min(Math.max(0, totalDur - targetLen), i * step);
          const end = Math.min(totalDur, start + targetLen);
          if (end >= start + 5) {
            clips.push({ label: `Segmen ${i + 1} (${end - start}s)`, start, end });
          }
        }
      } else if (clips.length === 0) {
        this.patchJob(job, { stage: 'Menganalisis momen terbaik video...', progress: 4 });
        const meta = await inspectVideo(url, this.cacheDir);
        resolvedVideoId = resolvedVideoId || meta.id;
        if (!baseTitle || baseTitle === 'clip') baseTitle = meta.title || 'clip';

        const totalDur = Math.max(10, Number(meta.duration) || 0);
        const suggested = Array.isArray(meta.suggestedClips) ? meta.suggestedClips : [];

        for (const s of suggested) {
          if (clips.length >= count) break;
          let start = Math.max(0, Math.floor(s.start));
          let end = Math.min(totalDur, Math.ceil(s.end));

          // Only override natural highlight duration if user explicitly requested a fixed target duration
          if (!isDynamicDur) {
            const center = (s.start + s.end) / 2;
            const targetLen = Math.min(clipLen, totalDur);
            start = Math.max(0, Math.min(totalDur - targetLen, Math.floor(center - targetLen * 0.4)));
            end = Math.min(totalDur, start + targetLen);
          }

          const overlaps = clips.some((p) => !(end <= p.start + 4 || start >= p.end - 4));
          if (!overlaps && end >= start + 10) {
            clips.push({ label: s.label || `Klip ${clips.length + 1}`, start, end });
          }
        }

        if (clips.length < count && totalDur >= 25) {
          const step = Math.max(25, Math.floor(totalDur / count));
          for (let i = 0; i < count && clips.length < count; i++) {
            const segLen = isDynamicDur ? patternLengths[i % patternLengths.length] : clipLen;
            const targetLen = Math.min(segLen, totalDur);
            const start = Math.min(totalDur - targetLen, i * step);
            const end = Math.min(totalDur, start + targetLen);
            const overlaps = clips.some((p) => !(end <= p.start + 4 || start >= p.end - 4));
            if (!overlaps && end >= start + 10) {
              clips.push({ label: `Segmen ${clips.length + 1} (${end - start}s)`, start, end });
            }
          }
        }
        clips.sort((a, b) => a.start - b.start);
      }

      if (clips.length === 0) {
        throw new Error('Tidak ada segmen klip valid untuk dirender.');
      }

      this.patchJob(
        job,
        { progress: 6 },
        `Total ${clips.length} klip akan dirender secara berurutan.`
      );

      // 2. Save overlay PNG & hook banner PNG ONCE
      let overlayPngPath = null;
      if (overlayPngBase64 && typeof overlayPngBase64 === 'string') {
        const raw = overlayPngBase64.replace(/^data:image\/png;base64,/, '');
        overlayPngPath = path.join(workDir, 'overlay.png');
        fs.writeFileSync(overlayPngPath, Buffer.from(raw, 'base64'));
      }

      let hookPngPath = null;
      if (hookPngBase64 && typeof hookPngBase64 === 'string') {
        const rawHook = hookPngBase64.replace(/^data:image\/png;base64,/, '');
        hookPngPath = path.join(workDir, 'hook.png');
        fs.writeFileSync(hookPngPath, Buffer.from(rawHook, 'base64'));
      }

      let floatingWmPath = null;
      if (
        floatingWmPngBase64 &&
        typeof floatingWmPngBase64 === 'string' &&
        (floatingWmMotion === 'float' || floatingWmMotion === 'bounce')
      ) {
        const rawFwm = floatingWmPngBase64.replace(/^data:image\/png;base64,/, '');
        floatingWmPath = path.join(workDir, 'floating_wm.png');
        fs.writeFileSync(floatingWmPath, Buffer.from(rawFwm, 'base64'));
      }

      // 3. Download subtitles ONCE first (so Smart-Cut can snap timestamps BEFORE downloading video sections!)
      let subSource = null;
      if (!localPath && (enableSubs || enableSmartCut)) {
        this.patchJob(job, { stage: `Mengambil subtitle (${subLang})...`, progress: 10 });
        subSource = await downloadSubtitles(url, resolvedVideoId, this.cacheDir, subLang);
        this.patchJob(
          job,
          { progress: 14 },
          subSource
            ? `Subtitle siap (${subSource.format}).`
            : `Subtitle "${subLang}" tidak tersedia. Semua klip dirender tanpa subtitle.`
        );
      }

      // 4. If partialDownload is disabled (or local file), prepare single full video upfront
      const maxHeight = quality === 'fast' ? 720 : 1080;
      let sharedVideoPath = localPath;
      let sharedInfo = localPath ? await probeVideo(localPath) : null;

      if (!sharedVideoPath && !partialDownload) {
        const dlFull = await downloadVideo(url, resolvedVideoId, this.cacheDir, {
          maxHeight,
          partialDownload: false,
          onProgress: (pct, msg) => {
            this.patchJob(job, {
              stage: msg,
              progress: Math.round(14 + pct * 0.14),
            });
          },
        });
        sharedVideoPath = dlFull.videoPath;
        sharedInfo = await probeVideo(sharedVideoPath);
      }

      // 5. Render each clip sequentially (safe for Termux RAM & CPU)
      const slug =
        String(baseTitle || 'clip')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 26) || 'clip';

      const perClipSpan = 82 / clips.length; // 16% -> 98%

      for (let idx = 0; idx < clips.length; idx++) {
        if (job.cancelled) {
          throw new Error('Proses batch dibatalkan.');
        }
        const c = clips[idx];
        const num = idx + 1;
        let start = Math.max(0, c.start);
        let end = Math.max(start + 3, c.end);

        // Optional per-clip custom overlay / hook banner PNG (unique title per clip in batch!)
        let clipOverlayPath = overlayPngPath;
        if (c.overlayPngBase64 && typeof c.overlayPngBase64 === 'string') {
          const rawOv = c.overlayPngBase64.replace(/^data:image\/png;base64,/, '');
          clipOverlayPath = path.join(workDir, `overlay_${num}.png`);
          fs.writeFileSync(clipOverlayPath, Buffer.from(rawOv, 'base64'));
        }
        let clipHookPath = hookPngPath;
        if (c.hookPngBase64 && typeof c.hookPngBase64 === 'string') {
          const rawHk = c.hookPngBase64.replace(/^data:image\/png;base64,/, '');
          clipHookPath = path.join(workDir, `hook_${num}.png`);
          fs.writeFileSync(clipHookPath, Buffer.from(rawHk, 'base64'));
        }

        // Snap to sentence/topic boundary BEFORE downloading the video section!
        if (enableSmartCut && subSource && subSource.path) {
          const snap = snapClipToSentences({
            subtitleFile: subSource.path,
            format: subSource.format,
            startSec: start,
            endSec: end,
            maxDurationSec: sharedInfo ? sharedInfo.duration : null,
          });
          if (snap.snapped) {
            start = snap.startSec;
            end = snap.endSec;
          }
        }

        const duration = Number((end - start).toFixed(2));
        const basePct = 16 + idx * perClipSpan;

        this.patchJob(
          job,
          {
            stage: `Klip ${num}/${clips.length} (${Math.round(start)}s–${Math.round(end)}s): Menyiapkan...`,
            progress: Math.round(basePct),
          },
          `--- Klip ${num}/${clips.length}: ${c.label} (${start}s - ${end}s, durasi ${duration}s) ---`
        );

        // Download ONLY this clip's section (or reuse shared/cached video)
        let videoPath = sharedVideoPath;
        let clipOffsetSec = start;
        let info = sharedInfo;

        if (!videoPath) {
          const dlClip = await downloadVideo(url, resolvedVideoId, this.cacheDir, {
            maxHeight,
            sectionStart: start,
            sectionEnd: end,
            partialDownload: true,
            onProgress: (pct, msg) => {
              this.patchJob(job, {
                stage: `Klip ${num}/${clips.length}: ${msg}`,
                progress: Math.round(basePct + perClipSpan * 0.25 * (pct / 100)),
              });
            },
          });
          videoPath = dlClip.videoPath;
          clipOffsetSec = dlClip.clipOffsetSec;
          info = await probeVideo(videoPath);
        }

        const effectiveBatchSubStyle = {
          ...subStyle,
          aspectRatio,
          ...(cropMode === 'white-bar' ? { marginV: subStyle.marginV || 760 } : {}),
        };

        let assSubtitlePath = null;
        if (enableSubs && subSource && subSource.path) {
          const outAss = path.join(workDir, `subs_${num}.ass`);
          const built = generateAssSubtitle({
            subtitleFile: subSource.path,
            format: subSource.format,
            outputAssPath: outAss,
            clipStartSec: start,
            clipEndSec: end,
            fontsDir: this.fontsDir,
            style: effectiveBatchSubStyle,
          });
          if (built.path && built.count > 0) {
            assSubtitlePath = built.path;
          }
        }

        let faceTrackExpr = null;
        let splitIntervals = null;
        let groupIntervals = null;
        let clipGamingConfig = gamingConfig ? { ...gamingConfig } : {};

        if (
          cropMode === 'gaming-split' &&
          (!clipGamingConfig.camCorner || clipGamingConfig.camCorner === 'auto')
        ) {
          this.patchJob(job, {
            stage: `Klip ${num}/${clips.length}: Mendeteksi posisi Facecam...`,
            progress: Math.round(basePct + perClipSpan * 0.3),
          });
          const outW = quality === 'fast' ? 720 : 1080;
          const outH = Math.round((outW * 3) / 2);
          const topH = Math.max(2, Math.floor(outH * 0.375));
          const camBox = await detectFacecamBox({
            inputPath: videoPath,
            startSec: clipOffsetSec,
            durationSec: duration,
            srcWidth: info.width,
            srcHeight: info.height,
            targetAspect: outW / topH,
            baseSizePct: clipGamingConfig.camSize || 28,
          });
          clipGamingConfig.detectedCamX = camBox.camX;
          clipGamingConfig.detectedCamY = camBox.camY;
          clipGamingConfig.detectedCamW = camBox.camW;
          clipGamingConfig.detectedCamH = camBox.camH;
          this.patchJob(
            job,
            {},
            `Klip ${num}: Facecam di ${camBox.zoneLabel}.`
          );
        } else if (cropMode === 'face-track' || cropMode === 'auto-split' || cropMode === 'group-stage') {
          const isAutoSplit = cropMode === 'auto-split';
          const tracked = await trackFaceCropX({
            inputPath: videoPath,
            startSec: clipOffsetSec,
            durationSec: duration,
            srcWidth: info.width,
            srcHeight: info.height,
            detectSplit: isAutoSplit,
            onProgress: (pct) => {
              this.patchJob(job, {
                stage: `Klip ${num}/${clips.length}: ${isAutoSplit ? 'Multi-Person' : 'Melacak wajah'} (${pct}%)...`,
                progress: Math.round(basePct + perClipSpan * (0.25 + 0.25 * (pct / 100))),
              });
            },
          });
          faceTrackExpr = tracked.expr;
          if (isAutoSplit) {
            splitIntervals = tracked.splitIntervals || [];
            groupIntervals = tracked.groupIntervals || [];
          }
        }

        const partTag = String(num).padStart(2, '0');
        const filename = `${slug}_part${partTag}_${Math.round(start)}s-${Math.round(end)}s_${job.id}.mp4`;
        const outputPath = path.join(this.outputDir, filename);

        await renderVerticalClip({
          inputPath: videoPath,
          outputPath,
          startSec: clipOffsetSec,
          durationSec: duration,
          srcWidth: info.width,
          srcHeight: info.height,
          cropMode,
          aspectRatio,
          gamingConfig: clipGamingConfig,
          manualOffsetPct,
          faceTrackExpr,
          splitIntervals,
          groupIntervals,
          overlayPngPath: clipOverlayPath,
          hookPngPath: clipHookPath,
          hookDuration,
          floatingWmPath,
          floatingWmMotion,
          antiCopyrightGuard: Boolean(antiCopyrightGuard),
          bgmPath,
          bgmVolume,
          sfxLevel,
          assSubtitlePath,
          fontsDir: this.fontsDir,
          videoLook,
          enableAudioNorm,
          enableProgressBar,
          progressBarColor,
          quality,
          onProgress: (pct) => {
            this.patchJob(job, {
              stage: `Klip ${num}/${clips.length}: Render FFmpeg (${pct}%)...`,
              progress: Math.round(basePct + perClipSpan * (0.35 + 0.65 * (pct / 100))),
            });
          },
        });

        const fileEntry = {
          name: filename,
          url: `/outputs/${encodeURIComponent(filename)}`,
        };
        job.outputFiles.push(fileEntry);
        this.patchJob(
          job,
          { outputFile: fileEntry, progress: Math.round(basePct + perClipSpan) },
          `Klip ${num}/${clips.length} selesai: ${filename}`
        );
      }

      this.patchJob(
        job,
        {
          status: 'done',
          stage: `Selesai! ${job.outputFiles.length} klip berhasil dibuat.`,
          progress: 100,
        },
        `Batch selesai: total ${job.outputFiles.length} klip siap diunduh.`
      );
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup failure
      }
    }
  }
}

module.exports = { JobManager };
