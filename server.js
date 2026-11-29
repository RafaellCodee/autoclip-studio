const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { checkEnvironment } = require('./src/envCheck');
const { inspectVideo, isValidUrl, downloadSubtitles } = require('./src/ytdlp');
const { extractEditableCues } = require('./src/subtitles');
const { probeVideo } = require('./src/ffmpeg');
const { generateHookAndCaption } = require('./src/aiHelper');
const { JobManager } = require('./src/jobManager');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const OUTPUT_DIR = path.join(__dirname, 'outputs');
const FONTS_DIR = path.join(__dirname, 'fonts');

const jobs = new JobManager(__dirname);

let cachedEnvHealth = null;
checkEnvironment()
  .then((env) => {
    cachedEnvHealth = env;
  })
  .catch(() => {});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload terlalu besar (maks 15MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Body JSON tidak valid.'));
      }
    });

    req.on('error', reject);
  });
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  fs.createReadStream(filePath).pipe(res);
}

function serveVideoWithRange(req, res, filePath) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Video not found');
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    if (Number.isNaN(start) || start >= fileSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }
    const chunkEnd = Math.min(end, fileSize - 1);
    const chunkSize = chunkEnd - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${chunkEnd}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4',
    });
    fs.createReadStream(filePath, { start, end: chunkEnd }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(filePath).pipe(res);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsed.pathname;

    // 1. Environment status (instant cached response so Android Launcher health poll never times out)
    if (req.method === 'GET' && pathname === '/api/health') {
      if (cachedEnvHealth) {
        return sendJson(res, 200, cachedEnvHealth);
      }
      checkEnvironment()
        .then((env) => {
          cachedEnvHealth = env;
        })
        .catch(() => {});
      return sendJson(res, 200, { ok: true, status: 'ready' });
    }

    // 2. Inspect YouTube URL
    if (req.method === 'POST' && pathname === '/api/inspect') {
      const body = await readJsonBody(req, 1024 * 100);
      if (!body.url || !isValidUrl(body.url)) {
        return sendJson(res, 400, { error: 'Masukkan URL YouTube yang valid.' });
      }
      const info = await inspectVideo(body.url, jobs.cacheDir);
      return sendJson(res, 200, info);
    }

    // 3. Start single render job (supports YouTube URL or local uploaded video)
    if (req.method === 'POST' && pathname === '/api/render') {
      const body = await readJsonBody(req);
      const hasLocal = Boolean(body.localVideoFile && jobs.resolveLocalVideo(body.localVideoFile));
      if (!hasLocal && (!body.url || !isValidUrl(body.url))) {
        return sendJson(res, 400, { error: 'Masukkan URL YouTube atau upload video lokal terlebih dahulu.' });
      }
      const job = jobs.createJob(body);
      return sendJson(res, 202, { jobId: job.id, job });
    }

    // 3b. Start batch auto-clip job (multiple clips sequentially from 1 video)
    if (req.method === 'POST' && pathname === '/api/render-batch') {
      const body = await readJsonBody(req);
      const hasLocal = Boolean(body.localVideoFile && jobs.resolveLocalVideo(body.localVideoFile));
      if (!hasLocal && (!body.url || !isValidUrl(body.url))) {
        return sendJson(res, 400, { error: 'Masukkan URL YouTube atau upload video lokal terlebih dahulu.' });
      }
      const job = jobs.createBatchJob(body);
      return sendJson(res, 202, { jobId: job.id, job });
    }

    // 3c. Upload local video (streamed directly to disk -> minimal RAM on Termux)
    if (req.method === 'POST' && pathname === '/api/upload-video') {
      const rawName = decodeURIComponent(req.headers['x-file-name'] || 'video.mp4');
      const ext = path.extname(rawName).toLowerCase() || '.mp4';
      const safeBase = path
        .basename(rawName, ext)
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .slice(0, 32) || 'upload';
      const savedName = `${crypto.randomBytes(4).toString('hex')}_${safeBase}${ext}`;
      const destPath = path.join(jobs.uploadDir, savedName);

      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(destPath);
        req.pipe(ws);
        ws.on('finish', resolve);
        ws.on('error', reject);
        req.on('error', reject);
      });

      const meta = await probeVideo(destPath);
      const stat = fs.statSync(destPath);
      return sendJson(res, 200, {
        localVideoFile: savedName,
        title: safeBase,
        duration: Math.floor(meta.duration || 0),
        width: meta.width,
        height: meta.height,
        sizeBytes: stat.size,
      });
    }

    // 3d. BGM management (list / upload / delete)
    if (req.method === 'GET' && pathname === '/api/bgm') {
      return sendJson(res, 200, { items: jobs.listBgm() });
    }

    if (req.method === 'POST' && pathname === '/api/bgm/upload') {
      const rawName = decodeURIComponent(req.headers['x-file-name'] || 'music.mp3');
      const ext = path.extname(rawName).toLowerCase() || '.mp3';
      if (!/\.(mp3|m4a|wav|ogg|aac)$/i.test(ext)) {
        return sendJson(res, 400, { error: 'Format BGM harus .mp3, .m4a, .wav, atau .ogg' });
      }
      const safeBase = path
        .basename(rawName, ext)
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .slice(0, 40) || 'bgm';
      const savedName = `${safeBase}${ext}`;
      const destPath = path.join(jobs.bgmDir, savedName);

      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(destPath);
        req.pipe(ws);
        ws.on('finish', resolve);
        ws.on('error', reject);
        req.on('error', reject);
      });

      return sendJson(res, 200, { uploaded: savedName, items: jobs.listBgm() });
    }

    const delBgmMatch = pathname.match(/^\/api\/bgm\/(.+)$/);
    if (req.method === 'DELETE' && delBgmMatch) {
      const ok = jobs.deleteBgm(decodeURIComponent(delBgmMatch[1]));
      return sendJson(res, ok ? 200 : 404, { deleted: ok, items: jobs.listBgm() });
    }

    // 3e. Subtitle preview/editor endpoint
    if (req.method === 'POST' && pathname === '/api/subtitles/preview') {
      const body = await readJsonBody(req, 1024 * 100);
      if (!body.url || !isValidUrl(body.url)) {
        return sendJson(res, 400, { error: 'URL YouTube wajib diisi untuk memuat subtitle.' });
      }
      const sub = await downloadSubtitles(body.url, body.videoId, jobs.cacheDir, body.subLang || 'id');
      if (!sub || !sub.path) {
        return sendJson(res, 404, { error: 'Subtitle tidak ditemukan untuk bahasa tersebut.' });
      }
      const extracted = extractEditableCues({
        subtitleFile: sub.path,
        format: sub.format,
        clipStartSec: Number(body.startSec) || 0,
        clipEndSec: Number(body.endSec) || 35,
        wordsPerLine: Number(body.wordsPerLine) || 3,
        timeOffsetMs: Number(body.timeOffsetMs) || 0,
      });
      return sendJson(res, 200, extracted);
    }

    // 3f. AI Hook, Caption & Hashtag generator
    if (req.method === 'POST' && pathname === '/api/ai/generate-hook') {
      const body = await readJsonBody(req, 1024 * 200);
      let transcript = String(body.transcript || '').trim();
      if (!transcript && body.url && isValidUrl(body.url)) {
        const sub = await downloadSubtitles(body.url, body.videoId, jobs.cacheDir, body.subLang || 'id');
        if (sub && sub.path) {
          const extracted = extractEditableCues({
            subtitleFile: sub.path,
            format: sub.format,
            clipStartSec: Number(body.startSec) || 0,
            clipEndSec: Number(body.endSec) || 35,
          });
          transcript = extracted.transcript;
        }
      }
      const result = await generateHookAndCaption({
        provider: body.provider || 'gemini',
        apiKey: body.apiKey || '',
        ollamaUrl: body.ollamaUrl || 'http://127.0.0.1:11434',
        model: body.model || '',
        transcript,
        videoTitle: body.videoTitle || '',
      });
      return sendJson(res, 200, result);
    }

    // 3g. Storage / Cache management & Save to Android Gallery
    if (req.method === 'GET' && pathname === '/api/storage') {
      return sendJson(res, 200, jobs.getStorageStats());
    }

    if (req.method === 'POST' && pathname === '/api/cache/clear') {
      return sendJson(res, 200, jobs.clearCache());
    }

    const galleryMatch = pathname.match(/^\/api\/outputs\/(.+)\/save-gallery$/);
    if (req.method === 'POST' && galleryMatch) {
      const name = decodeURIComponent(galleryMatch[1]);
      const result = jobs.saveOutputToGallery(name);
      return sendJson(res, 200, result);
    }

    // 4. SSE stream for job progress
    const sseMatch = pathname.match(/^\/api\/jobs\/([a-zA-Z0-9_-]+)\/events$/);
    if (req.method === 'GET' && sseMatch) {
      const jobId = sseMatch[1];
      if (!jobs.getJob(jobId)) {
        return sendJson(res, 404, { error: 'Job tidak ditemukan.' });
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      const unsubscribe = jobs.subscribe(jobId, res);
      req.on('close', unsubscribe);
      return;
    }

    // 5. Get single job status
    const jobMatch = pathname.match(/^\/api\/jobs\/([a-zA-Z0-9_-]+)$/);
    if (req.method === 'GET' && jobMatch) {
      const job = jobs.getJob(jobMatch[1]);
      if (!job) return sendJson(res, 404, { error: 'Job tidak ditemukan.' });
      return sendJson(res, 200, job);
    }

    // 5b. Cancel running job
    const cancelMatch = pathname.match(/^\/api\/jobs\/([a-zA-Z0-9_-]+)\/cancel$/);
    if (req.method === 'POST' && cancelMatch) {
      const ok = jobs.cancelJob(cancelMatch[1]);
      return sendJson(res, ok ? 200 : 404, { cancelled: ok });
    }

    // 6. List rendered outputs
    if (req.method === 'GET' && pathname === '/api/outputs') {
      return sendJson(res, 200, { items: jobs.listOutputs() });
    }

    // 7. Delete rendered output
    const delMatch = pathname.match(/^\/api\/outputs\/(.+)$/);
    if (req.method === 'DELETE' && delMatch) {
      const name = decodeURIComponent(delMatch[1]);
      const ok = jobs.deleteOutput(name);
      return sendJson(res, ok ? 200 : 404, { deleted: ok });
    }

    // 8. Stream rendered MP4 files
    if (req.method === 'GET' && pathname.startsWith('/outputs/')) {
      const safeName = path.basename(decodeURIComponent(pathname.slice('/outputs/'.length)));
      const fullPath = path.join(OUTPUT_DIR, safeName);
      return serveVideoWithRange(req, res, fullPath);
    }

    // 8b. Serve bundled TTF fonts for browser @font-face live preview & canvas export
    if (req.method === 'GET' && pathname.startsWith('/fonts/')) {
      const safeFont = path.basename(decodeURIComponent(pathname.slice('/fonts/'.length)));
      const fontPath = path.join(FONTS_DIR, safeFont);
      return serveStaticFile(res, fontPath);
    }

    // 9. Static Web UI files
    if (req.method === 'GET') {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const resolved = path.resolve(PUBLIC_DIR, rel);
      if (!resolved.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      return serveStaticFile(res, resolved);
    }

    sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n========================================`);
  console.log(`  AutoClip Local Studio berjalan!`);
  console.log(`  Buka di browser: http://localhost:${PORT}`);
  console.log(`========================================\n`);
});
