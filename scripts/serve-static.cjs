'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json', '.map': 'application/json',
};

function createStaticServer(directory) {
  const root = fs.realpathSync(directory);
  const isInside = filename => filename === root || filename.startsWith(root + path.sep);
  return http.createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    const reply = (status, message) => {
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(request.method === 'HEAD' ? undefined : message);
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      reply(405, 'Método não permitido.');
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent((request.url || '/').split('?')[0]);
      if (pathname.includes('\0')) throw new Error('Invalid path');
    } catch {
      reply(400, 'Caminho inválido.');
      return;
    }
    const filename = path.resolve(root, '.' + pathname);
    if (!isInside(filename)) { reply(403, 'Acesso negado.'); return; }
    const candidates = [filename, path.join(filename, 'index.html')];
    if (!path.extname(filename)) candidates.push(filename + '.html');
    for (const candidate of candidates) {
      try {
        const realPath = await fs.promises.realpath(candidate);
        if (!isInside(realPath)) continue;
        const stat = await fs.promises.stat(realPath);
        if (!stat.isFile()) continue;
        response.writeHead(200, {
          'Content-Type': mimeTypes[path.extname(realPath).toLowerCase()] || 'application/octet-stream',
          'Content-Length': stat.size,
        });
        if (request.method === 'HEAD') response.end();
        else pipeline(fs.createReadStream(realPath), response, error => {
          if (error) response.destroy(error);
        });
        return;
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR'].includes(error.code)) {
          console.error('Erro ao ler arquivo:', error.message);
          reply(500, 'Erro ao carregar arquivo.');
          return;
        }
      }
    }
    reply(404, 'Arquivo não encontrado.');
  });
}

function openBrowser(url) {
  let child;
  if (process.platform === 'win32') {
    child = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', '', url], { windowsHide: true, stdio: 'ignore' });
  } else if (process.platform === 'darwin') {
    child = spawn('open', [url], { stdio: 'ignore' });
  } else {
    child = spawn('xdg-open', [url], { stdio: 'ignore' });
  }
  child.on('error', () => console.warn(`Abra o navegador manualmente em ${url}`));
  child.on('exit', code => { if (code) console.warn(`Abra o navegador manualmente em ${url}`); });
}

if (require.main === module) {
  const port = Number(process.argv[2] || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Porta inválida. Use um número entre 1 e 65535.');
    process.exit(1);
  }
  const directory = path.resolve(__dirname, '../out');
  if (!fs.existsSync(path.join(directory, 'index.html'))) {
    console.error('Exportação ausente. Execute ./run.sh para compilar o projeto.');
    process.exit(1);
  }
  const server = createStaticServer(directory);
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? `Porta ${port} ocupada. Execute ./run.sh --port ${port === 65535 ? 3000 : port + 1}.`
      : `Não foi possível iniciar o servidor: ${error.message}`);
    process.exitCode = 1;
  });
  // Loopback apenas: acesso pelo próprio computador.
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}`;
    console.log(`\nVersão compilada disponível em ${url}`);
    console.log('Encerre com Ctrl+C.\n');
    if (!process.argv.includes('--no-open')) openBrowser(url);
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createStaticServer };
