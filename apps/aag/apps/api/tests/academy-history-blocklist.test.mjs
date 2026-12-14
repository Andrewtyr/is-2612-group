import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { academyHistoryMaterial, ensureAcademyHistoryMaterial } from '../src/academy-history-material.mjs';
import { createMaterialStore, validateMaterial } from '../src/material-store.mjs';
import { createLiveStore } from '../src/live-store.mjs';
import { createApiServer } from '../src/server.mjs';

test('academy history has 15 valid slides, sourced facts, questions and final ranking; seeding is idempotent', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-history-'));
  const path = join(directory, 'data.sqlite');
  const materials = createMaterialStore(path, academyHistoryMaterial);
  const users = { listUsers: () => [{ id: 11, role: 'admin', deletedAt: null }] };
  try {
    const validated = validateMaterial(academyHistoryMaterial);
    assert.equal(validated.slides.length, 15);
    assert.equal(validated.slides.filter((slide) => ['quiz', 'multi-quiz'].includes(slide.type)).length, 5);
    assert.equal(validated.slides.at(-1).type, 'leaderboard');
    assert.ok(validated.slides.every((slide) => slide.note.includes('https://altag.ru/')));
    const created = ensureAcademyHistoryMaterial(users, materials);
    assert.equal(created.slides.length, 15);
    assert.equal(ensureAcademyHistoryMaterial(users, materials), null);
    assert.equal(materials.listForOwner(11).length, 1);
    materials.adminRemove(created.id, 11);
    assert.equal(ensureAcademyHistoryMaterial(users, materials), null);
  } finally { materials.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('only an admin with CSRF can save the moderation list, which persists and blocks new responses', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-blocklist-'));
  const path = join(directory, 'data.sqlite');
  const customPath = join(directory, 'words.txt');
  const sample = validateMaterial({ title: 'Проба', slides: [{ type: 'word-cloud', title: 'Слово' }] });
  const live = createLiveStore(path, sample, () => Date.now(), { bannedWordsPath: customPath });
  const admin = { id: 1, role: 'admin', displayName: 'Администратор' };
  const host = { id: 2, role: 'host', displayName: 'Ведущий' };
  const audits = [];
  const store = { getSession: (token) => ({ admin, host }[token] ? { user: { admin, host }[token], csrf: 'secret' } : null), audit: (...args) => audits.push(args) };
  const server = createApiServer({ store, liveStore: live, webRoot: new URL('../../web/', import.meta.url).pathname });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/admin/blocklist`;
  const put = (cookie, csrf, entries) => fetch(base, { method: 'PUT', headers: { cookie: `aag_session=${cookie}`, 'x-csrf-token': csrf, 'content-type': 'application/json' }, body: JSON.stringify({ entries }) });
  try {
    assert.equal((await put('host', 'secret', ['проверка'])).status, 403);
    assert.equal((await put('admin', 'wrong', ['проверка'])).status, 403);
    const saved = await put('admin', 'secret', ['Проверочное выражение', 'проверочное выражение']);
    assert.equal(saved.status, 200);
    assert.deepEqual((await saved.json()).custom, ['проверочное выражение']);
    assert.equal(readFileSync(customPath, 'utf8'), 'проверочное выражение\n');
    assert.equal(audits.length, 1);
    assert.equal((await fetch(base, { headers: { cookie: 'aag_session=admin' } })).status, 200);
    const event = live.start(2, sample);
    assert.throws(() => live.join(event.code, 'проверочное выражение'), /другое имя/);
  } finally { await new Promise((resolve) => server.close(resolve)); live.close(); rmSync(directory, { recursive: true, force: true }); }
});
