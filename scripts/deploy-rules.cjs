'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const project = 'split-mvg-2026';
const service = 'cloud.firestore';
const release = `projects/${project}/releases/${service}`;
const toolsDir = path.resolve(__dirname, '../.cache/firebase-testing/node_modules/firebase-tools/lib');
const hash = content => crypto.createHash('sha256').update(content).digest('hex');
const normalize = content => content.replace(/\r\n/g, '\n');

function checkName(name) {
  const prefix = `projects/${project}/rulesets/`;
  if (!name?.startsWith(prefix) || !/^[a-zA-Z0-9_-]+$/.test(name.slice(prefix.length))) {
    throw new Error('Identificador de regras ausente ou de outro projeto.');
  }
}

function snapshot(root, active, files) {
  if (!Array.isArray(files) || !files.length ||
      files.some(file => typeof file.content !== 'string' || !file.content.trim())) {
    throw new Error('Não foi possível obter o conteúdo completo das regras ativas.');
  }
  const base = path.join(root, project);
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  const folder = fs.mkdtempSync(path.join(base, new Date().toISOString().replace(/[:.]/g, '-') + '-'));
  const data = { project, release: active, files, sha256: files.map(file => hash(file.content)) };
  function write(name, content) {
    const file = path.join(folder, name);
    fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 });
    if (fs.readFileSync(file, 'utf8') !== content) throw new Error('Falha ao conferir o backup.');
  }
  write('backup.json', JSON.stringify(data, null, 2));
  if (files.length === 1) write('firestore.rules', files[0].content);
  return folder;
}

// A API da CLI fica isolada aqui e usa a versão fixada no run.sh.
async function connect() {
  if (process.env.FIREBASE_RULES_URL || process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Remova as variáveis de redirecionamento do Firebase antes do deploy.');
  }
  const { getProjectDefaultAccount } = require(path.join(toolsDir, 'auth'));
  const { requireAuth } = require(path.join(toolsDir, 'requireAuth'));
  const rules = require(path.join(toolsDir, 'gcp/rules'));
  const account = process.env.GOOGLE_APPLICATION_CREDENTIALS ? {} : getProjectDefaultAccount(process.cwd());
  try {
    await requireAuth({ ...account, project, projectId: project, nonInteractive: true });
  } catch {
    throw new Error('Autenticação indisponível. Execute node .cache/firebase-testing/node_modules/firebase-tools/lib/bin/firebase.js login ou configure GOOGLE_APPLICATION_CREDENTIALS.');
  }
  return {
    token: require(path.join(toolsDir, 'apiv2')).getAccessToken,
    async active() {
      return (await rules.listAllReleases(project)).find(item => item.name === release);
    },
    files: name => rules.getRulesetContent(name),
    create: files => rules.createRuleset(project, files),
    publish: name => rules.updateRelease(project, name, service),
  };
}

async function deploy(api, content, root, mode, log = console.log) {
  if (!['--deploy', '--deploy-check'].includes(mode) || !content.trim()) throw new Error('Modo ou regras inválidas.');
  const active = await api.active();
  if (active?.name !== release) throw new Error('Publicação do Firestore padrão não encontrada.');
  checkName(active.rulesetName);
  const files = await api.files(active.rulesetName);
  const folder = snapshot(root, active, files);
  log('Backup verificado em', folder);
  const matches = list => list.length === 1 && normalize(list[0].content) === normalize(content);
  if (matches(files)) {
    log('As regras já estão atualizadas.');
    return;
  }
  if (mode === '--deploy-check') {
    log('Há diferenças. Simulação concluída sem publicar.');
    return;
  }
  const next = await api.create([{ name: 'firestore.rules', content }]);
  checkName(next);
  if (!matches(await api.files(next))) throw new Error('O conteúdo enviado diverge das regras testadas.');
  const current = await api.active();
  if (current?.rulesetName !== active.rulesetName || current.updateTime !== active.updateTime) {
    throw new Error('As regras ativas mudaram durante o deploy. Publicação interrompida.');
  }
  log('Publicando', next);
  try {
    await api.publish(next);
    const confirmed = await api.active();
    if (confirmed?.rulesetName !== next || !matches(await api.files(next))) {
      throw new Error('Versão ativa divergente.');
    }
  } catch (error) {
    throw new Error(`Publicação não confirmada. Confira o Firebase antes de tentar novamente. Backup: ${folder}. ${error.message}`);
  }
  log('Regras publicadas e verificadas em', release);
}

async function main() {
  const content = fs.readFileSync('firestore.rules', 'utf8');
  if (process.argv[2] === '--hash') return console.log(hash(content));
  if (hash(content) !== process.argv[3]) throw new Error('As regras mudaram após os testes. Execute novamente.');
  require('@next/env').loadEnvConfig(process.cwd(),false);
  const config = JSON.parse(fs.readFileSync('.firebaserc','utf8'));
  if (config.projects.default !== project || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== project || process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true') throw new Error('Projeto do app diferente do destino.');
  console.log('Firebase de produção:', project);
  await deploy(await connect(), content, 'backups/firestore', process.argv[2]);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Falha no deploy:', error.message || error.code || 'Confira autenticação e permissões.');
    process.exitCode = 1;
  });
}
module.exports = { deploy, project, release, connect };
