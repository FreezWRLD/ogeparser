const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, '..');
const WATCH_DIRS = [
  path.join(ROOT, 'dist', 'max', 'chrome'),
  path.join(ROOT, 'test'),
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.map': 'application/json; charset=utf-8',
};

const clients = new Set();

function notifyReload() {
  for (const res of clients) {
    res.write('data: reload\n\n');
  }
}

let reloadTimer = null;
function scheduleReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(notifyReload, 150);
}

for (const dir of WATCH_DIRS) {
  if (fs.existsSync(dir)) {
    fs.watch(dir, { recursive: true }, () => scheduleReload());
  }
}

const LIVE_RELOAD_SNIPPET = `
<script>
  (function () {
    const es = new EventSource('/__livereload');
    es.onmessage = (e) => { if (e.data === 'reload') location.reload(); };
  })();
</script>
</body>`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/__livereload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
      Connection: 'keep-alive',
    });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  const targetPath = urlPath === '/' ? '/test/mock-oge.html' : urlPath;
  const filePath = path.normalize(path.join(ROOT, targetPath));

  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });

  if (ext === '.html') {
    const html = fs.readFileSync(filePath, 'utf8').replace('</body>', LIVE_RELOAD_SNIPPET);
    res.end(html);
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
});

const webpackCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const webpack = spawn(webpackCmd, ['webpack', '--watch', '--env', 'version=max', '--env', 'target=chrome'], {
  cwd: ROOT,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

server.listen(PORT, () => {
  console.log(`OGE Parser dev server (hot-reload) listening at http://localhost:${PORT}/test/mock-oge.html`);
});

function shutdown() {
  webpack.kill();
  server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
