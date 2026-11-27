const { spawn } = require('child_process');

function checkBinary(cmd, args = ['--version']) {
  return new Promise((resolve) => {
    let output = '';
    const proc = spawn(cmd, args, { shell: false, windowsHide: true });

    proc.stdout.on('data', (d) => {
      output += d.toString();
    });
    proc.stderr.on('data', (d) => {
      output += d.toString();
    });

    proc.on('error', () => {
      resolve({ ok: false, version: null });
    });

    proc.on('close', (code) => {
      const firstLine = (output.split(/\r?\n/).find((l) => l.trim()) || '').trim();
      resolve({
        ok: code === 0,
        version: firstLine || null,
      });
    });
  });
}

async function checkEnvironment() {
  const [ffmpeg, ffprobe, ytdlp, whisper] = await Promise.all([
    checkBinary('ffmpeg', ['-version']),
    checkBinary('ffprobe', ['-version']),
    checkBinary('yt-dlp', ['--version']),
    checkBinary('whisper-cli', ['--help']),
  ]);

  return {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    isTermux: Boolean(process.env.TERMUX_VERSION || (process.env.PREFIX || '').includes('com.termux')),
    tools: {
      ffmpeg,
      ffprobe,
      ytdlp,
      whisper,
    },
  };
}

module.exports = { checkEnvironment, checkBinary };
