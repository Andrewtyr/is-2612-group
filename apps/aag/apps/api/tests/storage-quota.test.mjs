import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../src/store.mjs';
import { createMaterialStore } from '../src/material-store.mjs';
import { createImportStore } from '../src/import-store.mjs';
import { createStorageQuota } from '../src/storage-quota.mjs';
import { createApiServer } from '../src/server.mjs';

const mib = 1024 * 1024;
const sample = { title: 'Образец', slides: [{ type: 'content', title: 'Начало', bullets: [] }] };
const png = (bytes) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(bytes - 8)]);
const request = (buffer) => Object.assign(Readable.from([buffer]), { headers: { 'content-type': 'image/png', 'content-length': String(buffer.length) } });

test('existing user databases gain a quota field without changing accounts', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-quota-migrate-'));
  const path = join(directory, 'aag.sqlite');
  const legacy = new DatabaseSync(path);
  legacy.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, role TEXT NOT NULL, password_hash BLOB NOT NULL, salt BLOB NOT NULL, created_at TEXT NOT NULL, deleted_at TEXT)');
  legacy.prepare('INSERT INTO users(login,display_name,role,password_hash,salt,created_at) VALUES(?,?,?,?,?,?)').run('legacy', 'Старый ведущий', 'host', Buffer.alloc(64), Buffer.alloc(32), new Date().toISOString());
  legacy.close();
  const store = createStore(path);
  try { assert.equal(store.getUser(1).storageLimitBytes, null); assert.equal(store.getUser(1).displayName, 'Старый ведущий'); }
  finally { store.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('user storage quotas count presentations and uploaded files, and reject excess', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-quota-'));
  const path = join(directory, 'aag.sqlite');
  const uploads = join(directory, 'uploads');
  const store = createStore(path);
  const materials = createMaterialStore(path, sample);
  const quota = createStorageQuota(path, uploads);
  materials.setQuota(quota);
  const imports = createImportStore(path, uploads, undefined, quota);
  try {
    const user = store.createUser({ login: 'teacher', displayName: 'Ведущий', role: 'host', password: 'a strong password', storageLimitBytes: mib });
    assert.equal(user.storageLimitBytes, mib);
    const material = materials.create({ title: 'Моя презентация', slides: [{ type: 'content', title: 'Слайд', bullets: [] }] }, user.id);
    assert.ok(quota.get(user.id).materialBytes > 0);
    const first = await imports.uploadAsset(request(png(600_000)), user.id);
    assert.ok(first.id);
    assert.equal(quota.get(user.id).assetBytes, 600_000);
    await assert.rejects(imports.uploadAsset(request(png(500_000)), user.id), { status: 413 });
    const understated = request(png(500_000)); understated.headers['content-length'] = '1';
    await assert.rejects(imports.uploadAsset(understated, user.id), { status: 413 });
    assert.equal(quota.get(user.id).assetBytes, 600_000);
    assert.equal(materials.get(material.id, user.id).title, 'Моя презентация');
    store.setStorageLimit(user.id, 2 * mib, user.id);
    await imports.uploadAsset(request(png(500_000)), user.id);
    assert.equal(quota.get(user.id).assetBytes, 1_100_000);
    assert.throws(() => store.setStorageLimit(user.id, 0, user.id), { status: 400 });
  } finally { imports.close(); quota.close(); materials.close(); store.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('an unfinished upload reserves space for the owner', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-quota-reserve-'));
  const path = join(directory, 'aag.sqlite');
  const store = createStore(path);
  const materials = createMaterialStore(path, sample);
  const imports = createImportStore(path, join(directory, 'uploads'));
  const quota = createStorageQuota(path, join(directory, 'uploads'));
  try {
    const user = store.createUser({ login: 'teacher', displayName: 'Ведущий', role: 'host', password: 'a strong password', storageLimitBytes: mib });
    const held = quota.reserve(user.id, 700_000);
    assert.throws(() => quota.reserve(user.id, 400_000), { status: 413 });
    held.release();
    quota.reserve(user.id, 400_000).release();
  } finally { quota.close(); imports.close(); materials.close(); store.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('imported pages and temporary conversion files count toward the quota', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-quota-import-'));
  const path = join(directory, 'aag.sqlite');
  const uploads = join(directory, 'uploads');
  const store = createStore(path);
  const materials = createMaterialStore(path, sample);
  const quota = createStorageQuota(path, uploads);
  const renderer = async ({ outputDir }) => { writeFileSync(join(outputDir, 'slide-1.png'), png(400_000)); writeFileSync(join(outputDir, 'converted.pdf'), Buffer.alloc(300_000)); return 1; };
  const imports = createImportStore(path, uploads, renderer, quota);
  try {
    const user = store.createUser({ login: 'teacher', displayName: 'Ведущий', role: 'host', password: 'a strong password', storageLimitBytes: mib });
    const source = Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(500_000)]);
    const req = Object.assign(Readable.from([source]), { headers: { 'content-length': String(source.length) } });
    await assert.rejects(imports.importDocument(req, user.id, 'deck.pdf', 'application/pdf'), { status: 413 });
    assert.equal(imports.list(user.id).length, 0);
    assert.equal(quota.get(user.id).importBytes, 0);
  } finally { imports.close(); quota.close(); materials.close(); store.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('only an administrator can change a user quota and users can view their own usage', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-quota-api-'));
  const path = join(directory, 'aag.sqlite');
  const uploads = join(directory, 'uploads');
  const store = createStore(path);
  const materials = createMaterialStore(path, sample);
  const imports = createImportStore(path, uploads);
  const quota = createStorageQuota(path, uploads);
  const admin = store.createUser({ login: 'admin', displayName: 'Администратор', role: 'admin', password: 'a strong password' });
  const host = store.createUser({ login: 'host', displayName: 'Ведущий', role: 'host', password: 'another strong password' });
  const adminSession = store.createSession(admin.id);
  const hostSession = store.createSession(host.id);
  const server = createApiServer({ store, materialStore: materials, importStore: imports, storageQuota: quota, webRoot: directory });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = (session) => ({ cookie: `aag_session=${session.token}`, 'x-csrf-token': session.csrf, 'content-type': 'application/json' });
  try {
    const own = await fetch(`${base}/api/storage`, { headers: headers(hostSession) });
    assert.equal(own.status, 200);
    assert.equal((await own.json()).storage.limitBytes, 512 * mib);
    const path = `${base}/api/admin/users/${host.id}/storage-limit`;
    const body = JSON.stringify({ storageLimitBytes: 2 * mib });
    assert.equal((await fetch(path, { method: 'PUT', headers: headers(hostSession), body })).status, 403);
    assert.equal((await fetch(path, { method: 'PUT', headers: { ...headers(adminSession), 'x-csrf-token': 'wrong' }, body })).status, 403);
    assert.equal((await fetch(path, { method: 'PUT', headers: headers(adminSession), body })).status, 200);
    assert.equal(store.getUser(host.id).storageLimitBytes, 2 * mib);
    assert.equal((await fetch(`${base}/api/admin/users`, { headers: headers(adminSession) })).status, 200);
  } finally { await new Promise((resolve) => server.close(resolve)); quota.close(); imports.close(); materials.close(); store.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
