'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function createReleaseZip({ projectRoot, generatedAt = new Date() }) {
  const exportPath = path.join(projectRoot, 'out');
  if (!fs.existsSync(path.join(exportPath, 'index.html'))) {
    throw new Error('Exportação ausente: compile o projeto antes de gerar o ZIP.');
  }
  const { name, version, releaseName } = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  const safeName = String(releaseName || name || 'site').replace(/[^a-zA-Z0-9._-]/g, '-');
  const safeVersion = String(version).replace(/[^a-zA-Z0-9._-]/g, '-');
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.TZ || 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(generatedAt);
  const value = type => parts.find(part => part.type === type).value;
  const timestamp = `${value('year')}-${value('month')}-${value('day')}_${value('hour')}${value('minute')}${value('second')}`;
  const releasePath = path.join(projectRoot, 'releases');
  fs.mkdirSync(releasePath, { recursive: true });
  const archivePath = path.join(releasePath, `${safeName}-v${safeVersion}-${timestamp}.zip`);
  if (fs.existsSync(archivePath)) throw new Error(`O arquivo já existe: ${archivePath}`);

  let result;
  if (process.platform === 'win32') {
    const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command',
      "$ErrorActionPreference = 'Stop'; [AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash', $false); Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory($env:VIAJAJUNTO_EXPORT_PATH, $env:VIAJAJUNTO_ZIP_PATH, [System.IO.Compression.CompressionLevel]::Optimal, $false)"], {
      env: { ...process.env, VIAJAJUNTO_EXPORT_PATH: exportPath, VIAJAJUNTO_ZIP_PATH: archivePath },
      windowsHide: true, encoding: 'utf8',
    });
  } else {
    result = spawnSync('zip', ['-q', '-r', archivePath, '.'], { cwd: exportPath, encoding: 'utf8' });
  }
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.code === 'ENOENT'
      ? 'Ferramenta ZIP não encontrada. No Linux/macOS, instale o comando zip.'
      : `Não foi possível gerar o ZIP: ${result.error?.message || result.stderr || result.stdout}`);
  }
  require('./verify-zip.cjs').verifyZip(archivePath, exportPath);
  return archivePath;
}

if (require.main === module) {
  try {
    require('./check-release.cjs').checkRelease(path.resolve(__dirname,'..'));
    const archive = createReleaseZip({ projectRoot: path.resolve(__dirname, '..') });
    console.log(`\nZIP para upload na HostGator: ${archive}`);
    console.log('O index.html está na raiz do ZIP. Extraia na pasta do site.\n');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { createReleaseZip };
