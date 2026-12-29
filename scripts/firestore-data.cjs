'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { project, connect } = require('./deploy-rules.cjs');

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const prefix = id => 'projects/' + id + '/databases/(default)/documents';
const root = path.resolve('backups/firestore', project, 'data');

function firestore(id, token, origin = 'https://firestore.googleapis.com') {
  const base = prefix(id);
  async function request(route, body) {
    const response = await fetch(origin + '/v1/' + base + route, {
      redirect: 'error', signal: AbortSignal.timeout(90000),
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw Error('Firestore HTTP ' + response.status + '. Confira permissões e conectividade.');
    return response.json();
  }
  async function scan() {
    // A leitura de uma chave, mesmo ausente, fornece o horário do servidor.
    const [probe] = await request(':batchGet', { documents: [base + '/backupProbe/clock'] });
    const readTime = probe?.readTime;
    if (!readTime || !Number.isFinite(Date.parse(readTime))) throw Error('Sem horário de leitura.');
    const documents = [];
    const pending = [''];
    async function pages(fetchPage, key, visit) {
      let pageToken;
      do {
        const page = await fetchPage(pageToken);
        for (const entry of page[key] ?? []) visit(entry);
        pageToken = page.nextPageToken;
      } while (pageToken);
    }
    const encode = name => name.split('/').map(encodeURIComponent).join('/');
    async function worker() {
      while (pending.length) {
        const parent = pending.pop();
        const collections = [];
        await pages(pageToken => request(encode(parent) + ':listCollectionIds',
          { readTime, pageSize: 100, pageToken }), 'collectionIds', c => collections.push(c));
        for (const collection of collections) {
          const route = parent + '/' + collection;
          await pages(pageToken => {
            const params = new URLSearchParams({ readTime, pageSize: '100', showMissing: 'true' });
            // O emulador local interpreta readTime na query como época zero.
            if (origin === 'http://127.0.0.1:8189' && id.startsWith('demo-')) params.delete('readTime');
            if (pageToken) params.set('pageToken', pageToken);
            return request(encode(route) + '?' + params);
          }, 'documents', doc => {
            if (!doc.name.startsWith(base + route + '/')) throw Error('Caminho inesperado.');
            pending.push(doc.name.slice(base.length));
            // Um ancestral ausente pode ter subcoleções.
            if (doc.updateTime) documents.push({ name: doc.name, fields: doc.fields ?? {}, updateTime: doc.updateTime });
            else if (doc.fields || doc.createTime) throw Error('Documento incompleto.');
          });
        }
        if (!parent) return;
      }
    }
    await worker();
    await Promise.all(Array.from({ length: 6 }, worker));
    return { version: 1, database: base, readTime, count: documents.length, documents };
  }
  return {
    id, scan,
    async commit(writes) {
      const result = await request(':commit', { writes });
      if (result.writeResults?.length !== writes.length) throw Error('Gravação não confirmada.');
    },
  };
}

function verify(folder, id = project) {
  const bytes = fs.readFileSync(path.join(folder, 'documents.json'));
  const sha = fs.readFileSync(path.join(folder, 'sha256'), 'utf8').trim();
  if (digest(bytes) !== sha) throw Error('SHA-256 divergente.');
  const data = JSON.parse(bytes);
  const base = prefix(id);
  if (data.version !== 1 || data.database !== base || !Number.isFinite(Date.parse(data.readTime)) ||
      !Array.isArray(data.documents) || data.count !== data.documents.length) throw Error('Backup incompatível.');
  const names = new Set();
  for (const doc of data.documents) {
    const parts = doc.name.slice(base.length + 1).split('/');
    if (!doc.name.startsWith(base + '/') || parts.length % 2 || parts.some(s => !s || s === '.' || s === '..') ||
        names.has(doc.name) || !Number.isFinite(Date.parse(doc.updateTime)) ||
        !doc.fields || typeof doc.fields !== 'object' || Array.isArray(doc.fields)) throw Error('Documento inválido ou repetido.');
    names.add(doc.name);
  }
  console.log('Backup verificado:', folder, data.readTime, data.count, 'documentos. SHA-256', sha);
  return data;
}

async function backup(api, dir = root) {
  const data = await api.scan();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const folder = fs.mkdtempSync(path.join(dir, new Date().toISOString().replace(/[:.]/g, '-') + '-'));
  const bytes = JSON.stringify(data);
  const options = { flag: 'wx', mode: 0o600 };
  fs.writeFileSync(path.join(folder, 'documents.json'), bytes, options);
  fs.writeFileSync(path.join(folder, 'sha256'), digest(bytes), options);
  return { folder, data: verify(folder, api.id) };
}

function compare(source, current) {
  const live = new Map(current.documents.map(doc => [doc.name, doc]));
  const writes = [];
  let create = 0;
  for (const { name, fields } of source.documents) {
    const old = live.get(name);
    if (!old) create++;
    if (!old || !isDeepStrictEqual(fields, old.fields)) {
      writes.push({ update: { name, fields }, currentDocument: old ? { updateTime: old.updateTime } : { exists: false } });
    }
    live.delete(name);
  }
  console.log('Criar:', create, 'Substituir:', writes.length - create, 'Extras preservados:', live.size);
  return writes;
}

async function restore(api, folder, apply = false, dir = root) {
  const source = verify(folder, api.id);
  const current = apply ? (await backup(api, dir)).data : await api.scan();
  const writes = compare(source, current);
  if (!apply) return console.log('Simulação. Nenhuma gravação realizada.');
  let batch = [], size = 0, done = 0;
  async function flush() {
    if (!batch.length) return;
    await api.commit(batch);
    done += batch.length;
    console.log('Gravações confirmadas:', done, '/', writes.length);
    batch = [];
    size = 0;
  }
  for (const write of writes) {
    const length = Buffer.byteLength(JSON.stringify(write));
    if (batch.length >= 100 || size + length > 7000000) await flush();
    batch.push(write);
    size += length;
  }
  await flush();
  if (writes.length && compare(source, await api.scan()).length) throw Error('A conferência após a restauração divergiu.');
  console.log('Restauração conferida.');
}

async function main([mode, folder, confirmation, ...extra]) {
  if (mode === '--verify-backup' && folder && !confirmation) return verify(folder);
  const restoring = mode === '--restore-backup' && folder;
  if (extra.length || (confirmation !== undefined && confirmation !== project) ||
      (!restoring && (mode !== '--backup' || folder !== undefined))) throw Error('Comando ou confirmação inválida.');
  const { token } = await connect();
  const api = firestore(project, token);
  if (restoring) return restore(api, folder, confirmation === project);
  const result = await backup(api);
  if (!result.data.count) {
    // O primeiro deploy ocorre antes do cadastro do primeiro usuário.
    const prior = fs.readdirSync(root, {withFileTypes:true}).filter(f => f.isDirectory());
    for (const item of prior) {
      const folder = path.join(root, item.name);
      if (folder !== result.folder && verify(folder).count > 0)
        throw Error('Banco vazio após backup com dados. Publicação interrompida.');
    }
    console.log('Banco inicial vazio. Nenhum backup local anterior contém dados.');
  }
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error('Operação interrompida:', error.message);
  process.exitCode = 1;
});
module.exports = { firestore, backup, verify, restore, compare };
